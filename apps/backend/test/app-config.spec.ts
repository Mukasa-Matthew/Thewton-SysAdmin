import { AppConfigService } from '../src/config/app-config.service';

const MANAGED_KEYS = [
  'NODE_ENV',
  'PORT',
  'DATABASE_URL',
  'ACCESS_TOKEN_TTL',
  'REFRESH_TOKEN_TTL',
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'HEALTH_CHECK_INTERVAL_SECONDS',
  'METRICS_EXCLUDED_FSTYPES',
  'SSH_CONNECT_TIMEOUT_MS',
  'DEFAULT_NODE_EXPORTER_PORT',
] as const;

describe('AppConfigService', () => {
  const original = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const key of MANAGED_KEYS) {
      original.set(key, process.env[key]);
    }
  });

  afterEach(() => {
    for (const [key, value] of original) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('boots with no environment variables in development', () => {
    process.env.NODE_ENV = 'development';

    for (const key of MANAGED_KEYS) {
      if (key !== 'NODE_ENV') {
        delete process.env[key];
      }
    }

    const config = new AppConfigService();

    expect(config.port).toBe(8080);
    expect(config.databaseUrl).toBe('postgresql://aina:aina@localhost:5432/aina');
    expect(config.jwtSecret).toBe('dev-only-jwt-secret-change-in-production');
    expect(config.encryptionKey).toEqual(Buffer.alloc(32));
    expect(config.accessTokenTtlSeconds).toBe(15 * 60);
    expect(config.refreshTokenTtlMs).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('reads overrides from the environment', () => {
    process.env.PORT = '9999';
    process.env.ACCESS_TOKEN_TTL = '2h';
    process.env.REFRESH_TOKEN_TTL = '30d';
    process.env.METRICS_EXCLUDED_FSTYPES = 'tmpfs|zfs';

    const config = new AppConfigService();

    expect(config.port).toBe(9999);
    expect(config.accessTokenTtlSeconds).toBe(2 * 60 * 60);
    expect(config.refreshTokenTtlMs).toBe(30 * 24 * 60 * 60 * 1000);
    expect(config.metricsExcludedFstypes).toBe('tmpfs|zfs');
  });

  it('rejects malformed durations and integers', () => {
    process.env.ACCESS_TOKEN_TTL = 'fifteen-minutes';
    expect(() => new AppConfigService()).toThrow(/must be a duration/);

    delete process.env.ACCESS_TOKEN_TTL;
    process.env.PORT = 'http';
    expect(() => new AppConfigService()).toThrow(/must be an integer/);
  });

  it('rejects a malformed encryption key', () => {
    process.env.ENCRYPTION_KEY = 'too-short';
    expect(() => new AppConfigService()).toThrow(/64-character hex/);
  });

  it('refuses to boot in production with development placeholders', () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://aina:aina@postgres:5432/aina';

    // The shared development secret from docker-compose must be rejected.
    expect(() => new AppConfigService()).toThrow(/JWT_SECRET must be a unique value/);

    process.env.JWT_SECRET = 'short';
    expect(() => new AppConfigService()).toThrow(/JWT_SECRET must be a unique value/);

    process.env.JWT_SECRET = 'b'.repeat(64);
    expect(() => new AppConfigService()).toThrow(/ENCRYPTION_KEY is still set to the development/);

    process.env.ENCRYPTION_KEY = 'a'.repeat(64);
    expect(() => new AppConfigService()).not.toThrow();
  });

  it('requires DATABASE_URL in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'b'.repeat(64);
    process.env.ENCRYPTION_KEY = 'a'.repeat(64);
    delete process.env.DATABASE_URL;

    expect(() => new AppConfigService()).toThrow(/Missing required environment variable DATABASE_URL/);
  });

  it('accepts the development placeholders outside production', () => {
    process.env.NODE_ENV = 'development';

    expect(() => new AppConfigService()).not.toThrow();
  });
});
