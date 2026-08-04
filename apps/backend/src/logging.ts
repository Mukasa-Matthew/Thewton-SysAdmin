import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Params } from 'nestjs-pino';
import { stdTimeFunctions } from 'pino';

const REQUEST_ID_HEADER = 'x-request-id';

export function buildLoggerOptions(): Params {
  return {
    pinoHttp: {
      level: process.env.LOG_LEVEL ?? 'info',
      timestamp: stdTimeFunctions.isoTime,
      formatters: {
        // Emit "level":"info" instead of pino's numeric levels.
        level: (label: string) => ({ level: label }),
      },
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const headerValue = req.headers[REQUEST_ID_HEADER];
        const requestId =
          (Array.isArray(headerValue) ? headerValue[0] : headerValue) ?? randomUUID();

        res.setHeader(REQUEST_ID_HEADER, requestId);
        return requestId;
      },
      // Surface the request ID as a top-level field on every request-scoped log line.
      customProps: (req: IncomingMessage) => ({
        requestId: (req as IncomingMessage & { id?: string }).id,
      }),
    },
  };
}
