import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

export interface LogLine {
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  line: string;
  labels: Record<string, string>;
}

interface LokiRangeResponse {
  status: string;
  data: {
    resultType: string;
    result: { stream: Record<string, string>; values: [string, string][] }[];
  };
}

@Injectable()
export class LokiService {
  private readonly logger = new Logger(LokiService.name);

  constructor(private readonly config: AppConfigService) {}

  private get baseUrl(): string {
    return this.config.lokiUrl;
  }

  /** Fetches the most recent log lines matching a LogQL stream selector. */
  async queryRecent(selector: string, rangeSec: number, limit: number): Promise<LogLine[]> {
    const nowNs = BigInt(Date.now()) * 1_000_000n;
    const startNs = nowNs - BigInt(rangeSec) * 1_000_000_000n;
    const params = new URLSearchParams({
      query: selector,
      start: startNs.toString(),
      end: nowNs.toString(),
      limit: String(limit),
      direction: 'backward',
    });

    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}/loki/api/v1/query_range?${params}`);
    } catch (error) {
      this.logger.warn(`Loki unreachable: ${String(error)}`);
      throw new BadGatewayException('Loki is unreachable');
    }

    if (!response.ok) {
      throw new BadGatewayException(`Loki query failed (${response.status})`);
    }

    const body = (await response.json()) as LokiRangeResponse;

    if (body.status !== 'success') {
      throw new BadGatewayException('Loki query failed');
    }

    const lines: LogLine[] = [];

    for (const stream of body.data.result) {
      for (const [tsNs, line] of stream.values) {
        lines.push({
          timestamp: Number(BigInt(tsNs) / 1_000_000n),
          line,
          labels: stream.stream,
        });
      }
    }

    return lines.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
  }
}
