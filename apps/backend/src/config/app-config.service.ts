import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Injectable } from '@nestjs/common';

/**
 * Development defaults shared with docker-compose.yml so a fresh clone boots
 * with no .env file. Rejected when NODE_ENV=production so a real deployment
 * can never start with a publicly known secret.
 */
const DEV_JWT_SECRET = 'dev-only-jwt-secret-change-in-production';
const DEV_ENCRYPTION_KEY =
  '0000000000000000000000000000000000000000000000000000000000000000';
/** Local Postgres published by docker compose on the host. */
const DEV_DATABASE_URL = 'postgresql://aina:aina@localhost:5432/aina';

const INSECURE_DEFAULTS = new Set([
  DEV_JWT_SECRET,
  'insecure-dev-secret',
  'test-only-jwt-secret',
  DEV_ENCRYPTION_KEY,
]);

const MIN_PRODUCTION_SECRET_LENGTH = 32;

/** Resolves the shipped version from package.json rather than duplicating it. */
function readPackageVersion(): string {
  // Same relative depth from src/config and dist/config.
  const packageJsonPath = resolve(__dirname, '../../package.json');
  const { version } = JSON.parse(readFileSync(packageJsonPath, 'utf8')) as { version?: string };

  if (!version) {
    throw new Error(`No version field in ${packageJsonPath}.`);
  }

  return version;
}

function readString(key: string, fallback?: string): string {
  const value = process.env[key]?.trim();

  if (value) {
    return value;
  }

  if (fallback === undefined) {
    throw new Error(`Missing required environment variable ${key}. See .env.example.`);
  }

  return fallback;
}

const DURATION_UNITS_IN_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

/** Parses a duration such as "30s", "15m", "4h", "7d" into seconds. */
function readDurationSeconds(key: string, fallback: string): number {
  const raw = (process.env[key]?.trim() || fallback).toLowerCase();
  const match = /^(\d+)([smhd])?$/.exec(raw);

  if (!match) {
    throw new Error(
      `Environment variable ${key} must be a duration like "30s", "15m", "4h", or "7d", got "${raw}".`,
    );
  }

  return Number.parseInt(match[1], 10) * DURATION_UNITS_IN_SECONDS[match[2] ?? 's'];
}

function readInt(key: string, fallback: number): number {
  const raw = process.env[key]?.trim();

  if (!raw) {
    return fallback;
  }

  const value = Number.parseInt(raw, 10);

  if (!Number.isFinite(value)) {
    throw new Error(`Environment variable ${key} must be an integer, got "${raw}".`);
  }

  return value;
}

/**
 * Single source of truth for runtime configuration. Every tunable value the
 * platform depends on is read here, so nothing operational is hardcoded in
 * business logic. Validation runs once at boot: a misconfigured instance
 * fails immediately instead of erroring on the first request.
 */
@Injectable()
export class AppConfigService {
  readonly appVersion = readPackageVersion();

  constructor() {
    this.validate();
  }

  get nodeEnv(): string {
    return readString('NODE_ENV', 'development');
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get port(): number {
    return readInt('PORT', 8080);
  }

  get databaseUrl(): string {
    // Production must point at a real database; local / compose runs use the
    // published Postgres from docker-compose without requiring a .env file.
    return this.isProduction
      ? readString('DATABASE_URL')
      : readString('DATABASE_URL', DEV_DATABASE_URL);
  }

  // -- Authentication ---------------------------------------------------

  get jwtSecret(): string {
    return readString('JWT_SECRET', DEV_JWT_SECRET);
  }

  get accessTokenTtlSeconds(): number {
    return readDurationSeconds('ACCESS_TOKEN_TTL', '15m');
  }

  get refreshTokenTtlMs(): number {
    return readDurationSeconds('REFRESH_TOKEN_TTL', '7d') * 1000;
  }

  /** AES-256-GCM master key for secrets at rest (64 hex chars = 32 bytes). */
  get encryptionKey(): Buffer {
    return Buffer.from(this.encryptionKeyHex, 'hex');
  }

  private get encryptionKeyHex(): string {
    return readString('ENCRYPTION_KEY', DEV_ENCRYPTION_KEY);
  }

  // -- Monitoring -------------------------------------------------------

  get prometheusUrl(): string {
    return readString('PROMETHEUS_URL', 'http://prometheus:9090');
  }

  get lokiUrl(): string {
    return readString('LOKI_URL', 'http://loki:3100');
  }

  /** Seconds between scheduled SSH health checks; 0 disables the scheduler. */
  get healthCheckIntervalSeconds(): number {
    return readInt('HEALTH_CHECK_INTERVAL_SECONDS', 300);
  }

  /** Filesystem types excluded from disk usage metrics (PromQL regex). */
  get metricsExcludedFstypes(): string {
    return readString('METRICS_EXCLUDED_FSTYPES', 'tmpfs|overlay|squashfs');
  }

  /** Number of points a metrics range query is downsampled to. */
  get metricsResolutionPoints(): number {
    return readInt('METRICS_RESOLUTION_POINTS', 120);
  }

  get metricsMinStepSeconds(): number {
    return readInt('METRICS_MIN_STEP_SECONDS', 15);
  }

  get logsDefaultLimit(): number {
    return readInt('LOGS_DEFAULT_LIMIT', 100);
  }

  get logsMaxLimit(): number {
    return readInt('LOGS_MAX_LIMIT', 500);
  }

  /** Shared secret Alertmanager must present on the webhook, when set. */
  get alertmanagerWebhookToken(): string | undefined {
    return process.env.ALERTMANAGER_WEBHOOK_TOKEN?.trim() || undefined;
  }

  // -- Inventory and discovery ------------------------------------------

  get sshConnectTimeoutMs(): number {
    return readInt('SSH_CONNECT_TIMEOUT_MS', 8000);
  }

  get defaultSshPort(): number {
    return readInt('DEFAULT_SSH_PORT', 22);
  }

  get defaultNodeExporterPort(): number {
    return readInt('DEFAULT_NODE_EXPORTER_PORT', 9100);
  }

  // -- Automation -------------------------------------------------------

  get automationSshTimeoutMs(): number {
    return readInt('AUTOMATION_SSH_TIMEOUT_MS', 60_000);
  }

  get automationScriptMaxChars(): number {
    return readInt('AUTOMATION_SCRIPT_MAX_CHARS', 500);
  }

  private validate(): void {
    const encryptionKeyHex = this.encryptionKeyHex;

    if (!/^[0-9a-fA-F]{64}$/.test(encryptionKeyHex)) {
      throw new Error(
        'ENCRYPTION_KEY must be a 64-character hex string (32 bytes). Generate one with: openssl rand -hex 32',
      );
    }

    // Touch every required or parsed value so misconfiguration surfaces at boot.
    const checked = [
      this.databaseUrl,
      this.jwtSecret,
      this.prometheusUrl,
      this.lokiUrl,
      this.metricsExcludedFstypes,
      String(this.port),
      String(this.accessTokenTtlSeconds),
      String(this.refreshTokenTtlMs),
      String(this.healthCheckIntervalSeconds),
      String(this.metricsResolutionPoints),
      String(this.metricsMinStepSeconds),
      String(this.logsDefaultLimit),
      String(this.logsMaxLimit),
      String(this.sshConnectTimeoutMs),
      String(this.defaultSshPort),
      String(this.defaultNodeExporterPort),
      String(this.automationSshTimeoutMs),
      String(this.automationScriptMaxChars),
    ];

    if (checked.some((value) => value.length === 0)) {
      throw new Error('Invalid empty configuration value.');
    }

    if (!this.isProduction) {
      return;
    }

    if (INSECURE_DEFAULTS.has(this.jwtSecret) || this.jwtSecret.length < MIN_PRODUCTION_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET must be a unique value of at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production. Generate one with: openssl rand -hex 32`,
      );
    }

    if (INSECURE_DEFAULTS.has(encryptionKeyHex)) {
      throw new Error(
        'ENCRYPTION_KEY is still set to the development placeholder. Generate a real key with: openssl rand -hex 32',
      );
    }
  }
}
