import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

/** A single time series: [unix seconds, value] pairs. */
export type SeriesPoint = [number, number];

interface PromRangeResponse {
  status: string;
  data: {
    resultType: string;
    result: { metric: Record<string, string>; values: [number, string][] }[];
  };
}

@Injectable()
export class PrometheusService {
  private readonly logger = new Logger(PrometheusService.name);

  private get baseUrl(): string {
    return process.env.PROMETHEUS_URL ?? 'http://prometheus:9090';
  }

  /**
   * Runs a range query and returns the first matching series
   * (queries are expected to aggregate down to a single series).
   */
  async queryRange(
    promql: string,
    startSec: number,
    endSec: number,
    stepSec: number,
  ): Promise<SeriesPoint[]> {
    const params = new URLSearchParams({
      query: promql,
      start: String(startSec),
      end: String(endSec),
      step: String(stepSec),
    });

    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}/api/v1/query_range?${params}`);
    } catch (error) {
      this.logger.warn(`Prometheus unreachable: ${String(error)}`);
      throw new BadGatewayException('Prometheus is unreachable');
    }

    if (!response.ok) {
      throw new BadGatewayException(`Prometheus query failed (${response.status})`);
    }

    const body = (await response.json()) as PromRangeResponse;

    if (body.status !== 'success') {
      throw new BadGatewayException('Prometheus query failed');
    }

    const series = body.data.result[0];

    return (series?.values ?? []).map(([ts, value]): SeriesPoint => [ts, Number(value)]);
  }
}
