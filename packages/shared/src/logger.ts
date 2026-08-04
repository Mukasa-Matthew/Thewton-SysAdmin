/**
 * Shared structured-logging contract for Thewton SysAdmin services.
 *
 * Every log line emitted by a Thewton service must be a single JSON object
 * containing at minimum: timestamp, level, message, and (for request-scoped
 * logs) a requestId propagated via the x-request-id header.
 */

export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

export const DEFAULT_LOG_LEVEL: LogLevel = 'info';

/** Header used to propagate a request ID across Thewton services. */
export const REQUEST_ID_HEADER = 'x-request-id';

/** Arbitrary structured fields attached to a log line. */
export interface LogContext {
  requestId?: string;
  [key: string]: unknown;
}

/** Minimal logger contract Thewton packages can depend on without pulling in a concrete implementation. */
export interface AinaLogger {
  trace(message: string, context?: LogContext): void;
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  fatal(message: string, context?: LogContext): void;
}
