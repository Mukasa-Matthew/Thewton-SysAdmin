import { BadRequestException } from '@nestjs/common';

/** Shell metacharacters that enable chaining, substitution, or redirection. */
const FORBIDDEN = /[;|&$`<>(){}\[\]!#\\]/;

const ALLOWED_PREFIXES = [
  'systemctl',
  'docker',
  'journalctl',
  'uname',
  'uptime',
  'df',
  'free',
  'ps',
  'cat',
  'ls',
  'qm',
  'pct',
] as const;

export interface SandboxOptions {
  maxChars: number;
}

/**
 * Validates a single-line RUN_SCRIPT command: length, no metacharacters,
 * and an allowlisted binary prefix.
 */
export function validateSandboxedScript(script: string, options: SandboxOptions): string {
  const trimmed = script.trim();

  if (!trimmed) {
    throw new BadRequestException('Script command must not be empty');
  }

  if (trimmed.includes('\n') || trimmed.includes('\r')) {
    throw new BadRequestException('Multi-line scripts are not allowed');
  }

  if (trimmed.length > options.maxChars) {
    throw new BadRequestException(`Script exceeds maximum length of ${options.maxChars} characters`);
  }

  if (FORBIDDEN.test(trimmed)) {
    throw new BadRequestException(
      'Script contains forbidden shell metacharacters (;|&$`<>()[]{}!#\\)',
    );
  }

  const firstToken = trimmed.split(/\s+/)[0]?.toLowerCase();

  if (!firstToken || !(ALLOWED_PREFIXES as readonly string[]).includes(firstToken)) {
    throw new BadRequestException(
      `Script must start with an allowlisted command (${ALLOWED_PREFIXES.join(', ')})`,
    );
  }

  return trimmed;
}

export const SCRIPT_ALLOWED_PREFIXES = ALLOWED_PREFIXES;
