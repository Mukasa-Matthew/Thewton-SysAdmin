import { Injectable, NotFoundException } from '@nestjs/common';
import type { AlertPromptInput, MetricSnapshot, TopologyNeighbor } from '@aina/ai-core';

import { AppConfigService } from '../config/app-config.service';
import { AlertsService } from '../monitoring/alerts.service';
import { LokiService } from '../monitoring/loki.service';
import { PrometheusService } from '../monitoring/prometheus.service';
import { TopologyService } from '../topology/topology.service';

const CONTEXT_RANGE_SEC = 60 * 60;

@Injectable()
export class ContextAssemblerService {
  constructor(
    private readonly alerts: AlertsService,
    private readonly prometheus: PrometheusService,
    private readonly loki: LokiService,
    private readonly topology: TopologyService,
    private readonly config: AppConfigService,
  ) {}

  async forAlert(orgId: string, alertId: string): Promise<AlertPromptInput> {
    const alert = await this.alerts.findById(orgId, alertId);

    if (!alert) {
      throw new NotFoundException('Alert not found');
    }

    const labels =
      alert.labels && typeof alert.labels === 'object' && !Array.isArray(alert.labels)
        ? (alert.labels as Record<string, string>)
        : {};

    const input: AlertPromptInput = {
      alert: {
        id: alert.id,
        name: alert.name,
        severity: alert.severity,
        status: alert.status,
        summary: alert.summary,
        description: alert.description,
        startsAt: alert.startsAt.toISOString(),
        labels,
      },
    };

    if (alert.server) {
      input.server = {
        id: alert.server.id,
        name: alert.server.name,
        hostname: alert.server.hostname,
        status: alert.server.status,
        osName: alert.server.osName,
        osVersion: alert.server.osVersion,
      };

      const [metrics, logs, topology] = await Promise.all([
        this.collectMetrics(alert.server.hostname, alert.server.nodeExporterPort),
        this.collectLogs(alert.server.hostname),
        this.collectTopology(orgId, alert.server.id),
      ]);

      input.metrics = metrics;
      input.logs = logs;
      input.topology = topology;
    }

    return input;
  }

  private async collectMetrics(hostname: string, port: number): Promise<MetricSnapshot[]> {
    const end = Math.floor(Date.now() / 1000);
    const start = end - CONTEXT_RANGE_SEC;
    const stepSec = Math.max(
      this.config.metricsMinStepSeconds,
      Math.round(CONTEXT_RANGE_SEC / this.config.metricsResolutionPoints),
    );
    const instance = `${hostname}:${port}`;
    const excluded = this.config.metricsExcludedFstypes;

    const queries: { name: string; unit: string; promql: string }[] = [
      {
        name: 'cpu',
        unit: '%',
        promql: `100 * (1 - avg(rate(node_cpu_seconds_total{mode="idle",instance="${instance}"}[2m])))`,
      },
      {
        name: 'memory',
        unit: '%',
        promql: `100 * (1 - node_memory_MemAvailable_bytes{instance="${instance}"} / node_memory_MemTotal_bytes{instance="${instance}"})`,
      },
      {
        name: 'disk',
        unit: '%',
        promql: `max(100 * (1 - node_filesystem_avail_bytes{instance="${instance}",fstype!~"${excluded}"} / node_filesystem_size_bytes{instance="${instance}",fstype!~"${excluded}"}))`,
      },
    ];

    const snapshots: MetricSnapshot[] = [];

    for (const query of queries) {
      try {
        const points = await this.prometheus.queryRange(query.promql, start, end, stepSec);
        snapshots.push({ name: query.name, unit: query.unit, points });
      } catch {
        // Context assembly is best-effort: a down Prometheus must not block AI.
        snapshots.push({ name: query.name, unit: query.unit, points: [] });
      }
    }

    return snapshots;
  }

  private async collectLogs(hostname: string) {
    try {
      const lines = await this.loki.queryRecent(`{instance="${hostname}"}`, CONTEXT_RANGE_SEC, 40);
      return lines.map((line) => ({
        timestamp: new Date(line.timestamp).toISOString(),
        line: line.line,
      }));
    } catch {
      return [];
    }
  }

  private async collectTopology(orgId: string, serverId: string): Promise<TopologyNeighbor[]> {
    try {
      const graph = await this.topology.getGraph(orgId);
      const serverNode = graph.nodes.find((node) => node.serverId === serverId);

      if (!serverNode) {
        return [];
      }

      const neighbors: TopologyNeighbor[] = [];
      const byId = new Map(graph.nodes.map((node) => [node.id, node]));

      for (const edge of graph.edges) {
        if (edge.fromId === serverNode.id) {
          const other = byId.get(edge.toId);
          if (other) {
            neighbors.push({ name: other.name, type: other.type, relation: edge.type });
          }
        } else if (edge.toId === serverNode.id) {
          const other = byId.get(edge.fromId);
          if (other) {
            neighbors.push({ name: other.name, type: other.type, relation: edge.type });
          }
        }
      }

      return neighbors.slice(0, 30);
    } catch {
      return [];
    }
  }
}
