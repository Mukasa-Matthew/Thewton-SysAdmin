import type { Edge, Node } from '@xyflow/react'

/** How two infrastructure nodes relate on the topology. */
export type TopologyRelation =
  | 'MANAGES'
  | 'RUNS_ON'
  | 'CONNECTED_TO'
  | 'TALKS_TO'

/** Protocol / channel shown on communication edges. */
export type CommProtocol =
  | 'HTTPS'
  | 'HTTP'
  | 'POSTGRES'
  | 'REDIS'
  | 'SSH'
  | 'AMQP'
  | 'DNS'
  | 'L2'

export interface TopologyCommEdgeData extends Record<string, unknown> {
  relation: TopologyRelation
  protocol?: CommProtocol
  port?: number
  /** Short human label, e.g. "API → DB". */
  summary?: string
  /** Relative traffic intensity 0–1 for stroke weight / animation speed. */
  intensity?: number
  /** When true, edge is visually de-emphasized (local focus). */
  dimmed?: boolean
}

export const PROTOCOL_COLORS: Record<CommProtocol, string> = {
  HTTPS: '#0F5D6B',
  HTTP: '#456B84',
  POSTGRES: '#7C3AED',
  REDIS: '#DC2626',
  SSH: '#64748B',
  AMQP: '#D97706',
  DNS: '#0891B2',
  L2: '#94A3B8',
}

export function isCommunicationRelation(relation: string | undefined): boolean {
  return relation === 'CONNECTED_TO' || relation === 'TALKS_TO'
}

export function edgeLabel(data: TopologyCommEdgeData): string {
  if (data.protocol && data.port) return `${data.protocol} :${data.port}`
  if (data.protocol) return data.protocol
  if (data.summary) return data.summary
  return data.relation.replaceAll('_', ' ')
}

/** Layered estate map: edge → apps → data plane, with explicit talk paths. */
export const communicationTopologyNodes: Node[] = [
  {
    id: 'node-internet',
    type: 'infrastructure',
    position: { x: 380, y: 0 },
    data: { label: 'Internet / Clients', nodeType: 'NETWORK_DEVICE', status: 'REACHABLE' },
  },
  {
    id: 'node-switch',
    type: 'infrastructure',
    position: { x: 380, y: 110 },
    data: { label: 'core-sw-01', nodeType: 'NETWORK_DEVICE', status: 'REACHABLE' },
  },
  {
    id: 'node-hv-1',
    type: 'infrastructure',
    position: { x: 700, y: 110 },
    data: { label: 'pve-01', nodeType: 'HYPERVISOR', status: 'REACHABLE' },
  },
  {
    id: 'node-web-01',
    type: 'infrastructure',
    position: { x: 80, y: 260 },
    data: { label: 'web-01', nodeType: 'SERVER', status: 'REACHABLE', role: 'edge' },
  },
  {
    id: 'node-web-02',
    type: 'infrastructure',
    position: { x: 280, y: 260 },
    data: { label: 'web-02', nodeType: 'SERVER', status: 'REACHABLE', role: 'edge' },
  },
  {
    id: 'node-api-01',
    type: 'infrastructure',
    position: { x: 480, y: 260 },
    data: { label: 'api-01', nodeType: 'SERVER', status: 'REACHABLE', role: 'app' },
  },
  {
    id: 'node-worker-03',
    type: 'infrastructure',
    position: { x: 680, y: 260 },
    data: { label: 'worker-03', nodeType: 'SERVER', status: 'REACHABLE', role: 'app' },
  },
  {
    id: 'node-db-01',
    type: 'infrastructure',
    position: { x: 880, y: 260 },
    data: { label: 'db-01', nodeType: 'SERVER', status: 'UNREACHABLE', role: 'data' },
  },
  {
    id: 'node-nginx',
    type: 'infrastructure',
    position: { x: 80, y: 420 },
    data: { label: 'nginx-proxy', nodeType: 'CONTAINER', status: 'REACHABLE' },
  },
  {
    id: 'node-redis',
    type: 'infrastructure',
    position: { x: 480, y: 420 },
    data: { label: 'redis', nodeType: 'CONTAINER', status: 'REACHABLE' },
  },
  {
    id: 'node-postgres',
    type: 'infrastructure',
    position: { x: 880, y: 420 },
    data: { label: 'postgres-15', nodeType: 'CONTAINER', status: 'UNREACHABLE' },
  },
]

export const communicationTopologyEdges: Edge<TopologyCommEdgeData>[] = [
  // Hierarchy / placement
  {
    id: 'e-hv-web1',
    source: 'node-hv-1',
    target: 'node-web-01',
    data: { relation: 'MANAGES' },
  },
  {
    id: 'e-hv-web2',
    source: 'node-hv-1',
    target: 'node-web-02',
    data: { relation: 'MANAGES' },
  },
  {
    id: 'e-hv-api',
    source: 'node-hv-1',
    target: 'node-api-01',
    data: { relation: 'MANAGES' },
  },
  {
    id: 'e-hv-worker',
    source: 'node-hv-1',
    target: 'node-worker-03',
    data: { relation: 'MANAGES' },
  },
  {
    id: 'e-hv-db',
    source: 'node-hv-1',
    target: 'node-db-01',
    data: { relation: 'MANAGES' },
  },
  {
    id: 'e-web1-nginx',
    source: 'node-nginx',
    target: 'node-web-01',
    data: { relation: 'RUNS_ON' },
  },
  {
    id: 'e-api-redis',
    source: 'node-redis',
    target: 'node-api-01',
    data: { relation: 'RUNS_ON' },
  },
  {
    id: 'e-db-pg',
    source: 'node-postgres',
    target: 'node-db-01',
    data: { relation: 'RUNS_ON' },
  },

  // L2 / fabric
  {
    id: 'e-inet-sw',
    source: 'node-internet',
    target: 'node-switch',
    data: {
      relation: 'CONNECTED_TO',
      protocol: 'L2',
      summary: 'WAN uplink',
      intensity: 0.9,
    },
  },
  {
    id: 'e-sw-web1',
    source: 'node-switch',
    target: 'node-web-01',
    data: { relation: 'CONNECTED_TO', protocol: 'L2', intensity: 0.7 },
  },
  {
    id: 'e-sw-web2',
    source: 'node-switch',
    target: 'node-web-02',
    data: { relation: 'CONNECTED_TO', protocol: 'L2', intensity: 0.6 },
  },
  {
    id: 'e-sw-api',
    source: 'node-switch',
    target: 'node-api-01',
    data: { relation: 'CONNECTED_TO', protocol: 'L2', intensity: 0.8 },
  },
  {
    id: 'e-sw-worker',
    source: 'node-switch',
    target: 'node-worker-03',
    data: { relation: 'CONNECTED_TO', protocol: 'L2', intensity: 0.5 },
  },
  {
    id: 'e-sw-db',
    source: 'node-switch',
    target: 'node-db-01',
    data: { relation: 'CONNECTED_TO', protocol: 'L2', intensity: 0.4 },
  },

  // Application communication (the main story)
  {
    id: 'e-talk-inet-nginx',
    source: 'node-internet',
    target: 'node-nginx',
    data: {
      relation: 'TALKS_TO',
      protocol: 'HTTPS',
      port: 443,
      summary: 'Client traffic',
      intensity: 1,
    },
  },
  {
    id: 'e-talk-nginx-api',
    source: 'node-nginx',
    target: 'node-api-01',
    data: {
      relation: 'TALKS_TO',
      protocol: 'HTTPS',
      port: 8443,
      summary: 'Reverse proxy → API',
      intensity: 0.95,
    },
  },
  {
    id: 'e-talk-web2-api',
    source: 'node-web-02',
    target: 'node-api-01',
    data: {
      relation: 'TALKS_TO',
      protocol: 'HTTPS',
      port: 443,
      summary: 'Static → API',
      intensity: 0.55,
    },
  },
  {
    id: 'e-talk-api-redis',
    source: 'node-api-01',
    target: 'node-redis',
    data: {
      relation: 'TALKS_TO',
      protocol: 'REDIS',
      port: 6379,
      summary: 'Session / cache',
      intensity: 0.85,
    },
  },
  {
    id: 'e-talk-api-pg',
    source: 'node-api-01',
    target: 'node-postgres',
    data: {
      relation: 'TALKS_TO',
      protocol: 'POSTGRES',
      port: 5432,
      summary: 'Primary writes',
      intensity: 0.9,
    },
  },
  {
    id: 'e-talk-worker-redis',
    source: 'node-worker-03',
    target: 'node-redis',
    data: {
      relation: 'TALKS_TO',
      protocol: 'REDIS',
      port: 6379,
      summary: 'Job queue',
      intensity: 0.75,
    },
  },
  {
    id: 'e-talk-worker-pg',
    source: 'node-worker-03',
    target: 'node-postgres',
    data: {
      relation: 'TALKS_TO',
      protocol: 'POSTGRES',
      port: 5432,
      summary: 'Batch reads',
      intensity: 0.5,
    },
  },
  {
    id: 'e-talk-api-worker',
    source: 'node-api-01',
    target: 'node-worker-03',
    data: {
      relation: 'TALKS_TO',
      protocol: 'AMQP',
      port: 5672,
      summary: 'Enqueue jobs',
      intensity: 0.65,
    },
  },
  {
    id: 'e-talk-ssh-api',
    source: 'node-web-01',
    target: 'node-api-01',
    data: {
      relation: 'TALKS_TO',
      protocol: 'SSH',
      port: 22,
      summary: 'Ops jump',
      intensity: 0.2,
    },
  },
]

/** Infer talk paths among live inventory / discovered containers by role heuristics. */
export function inferCommunicationEdges(
  nodes: { id: string; name: string; type: string }[],
): Edge<TopologyCommEdgeData>[] {
  const servers = nodes.filter((n) => n.type === 'SERVER' || n.type === 'CONTAINER')
  if (servers.length < 2) return []

  const byRole = (re: RegExp) =>
    servers.find((s) => re.test(s.name.toLowerCase()))

  const allByRole = (re: RegExp) =>
    servers.filter((s) => re.test(s.name.toLowerCase()))

  const dashboard = byRole(/dashboard|frontend|ui|nginx|proxy|caddy|traefik/)
  const api = byRole(/backend|api(?!r)|app-server|svc/)
  const db = byRole(/postgres|mysql|mariadb|mongo|sql(?!ite)/)
  const cache = byRole(/redis|cache|memcache|valkey/)
  const prometheus = byRole(/prometheus/)
  const loki = byRole(/loki/)
  const promtail = byRole(/promtail|fluent|vector|alloy/)
  const alertmanager = byRole(/alertmanager/)
  const cadvisor = byRole(/cadvisor/)
  const nodeExporter = byRole(/node-exporter|node_exporter/)
  const sshTargets = allByRole(/ssh|demo-ssh/)
  const worker = byRole(/worker|queue|job|batch/)

  const edges: Edge<TopologyCommEdgeData>[] = []
  const seen = new Set<string>()

  const push = (
    source: { id: string; name: string } | undefined,
    target: { id: string; name: string } | undefined,
    data: TopologyCommEdgeData,
  ) => {
    if (!source || !target || source.id === target.id) return
    const key = `${source.id}->${target.id}:${data.protocol ?? data.relation}`
    if (seen.has(key)) return
    seen.add(key)
    edges.push({
      id: `inferred-${source.id}-${target.id}-${data.protocol ?? data.relation}`,
      source: source.id,
      target: target.id,
      data,
    })
  }

  // App plane
  push(dashboard, api, {
    relation: 'TALKS_TO',
    protocol: 'HTTPS',
    port: 8080,
    summary: 'UI → API (/api proxy)',
    intensity: 0.9,
  })
  push(api, db, {
    relation: 'TALKS_TO',
    protocol: 'POSTGRES',
    port: 5432,
    summary: 'API → database',
    intensity: 0.95,
  })
  push(api, cache, {
    relation: 'TALKS_TO',
    protocol: 'REDIS',
    port: 6379,
    summary: 'API → Redis (sessions / queue)',
    intensity: 0.8,
  })
  push(worker, cache, {
    relation: 'TALKS_TO',
    protocol: 'REDIS',
    port: 6379,
    summary: 'Worker → queue',
    intensity: 0.6,
  })
  push(worker, db, {
    relation: 'TALKS_TO',
    protocol: 'POSTGRES',
    port: 5432,
    summary: 'Worker → database',
    intensity: 0.55,
  })

  // Observability plane — these DO communicate; we just map the usual paths
  push(prometheus, cadvisor, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 8080,
    summary: 'Prometheus scrapes cAdvisor',
    intensity: 0.7,
  })
  push(prometheus, nodeExporter, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 9100,
    summary: 'Prometheus scrapes node-exporter',
    intensity: 0.7,
  })
  push(prometheus, api, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 8080,
    summary: 'Prometheus service-discovery / scrape API',
    intensity: 0.55,
  })
  push(prometheus, alertmanager, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 9093,
    summary: 'Prometheus → Alertmanager',
    intensity: 0.75,
  })
  push(alertmanager, api, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 8080,
    summary: 'Alertmanager webhook → API',
    intensity: 0.65,
  })
  push(promtail, loki, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 3100,
    summary: 'Promtail ships logs → Loki',
    intensity: 0.85,
  })
  push(api, loki, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 3100,
    summary: 'API queries Loki for server logs',
    intensity: 0.5,
  })
  push(api, prometheus, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 9090,
    summary: 'API queries Prometheus metrics',
    intensity: 0.55,
  })
  push(dashboard, prometheus, {
    relation: 'TALKS_TO',
    protocol: 'HTTP',
    port: 9090,
    summary: 'Optional direct metrics (via API preferred)',
    intensity: 0.25,
  })

  // Ops / SSH targets discovered on the host
  for (const ssh of sshTargets) {
    push(api, ssh, {
      relation: 'TALKS_TO',
      protocol: 'SSH',
      port: 22,
      summary: 'API manages host over SSH',
      intensity: 0.45,
    })
  }

  // Intentionally no L2 fabric fan-out — those edges create spaghetti and
  // hide real service communication (Obsidian-style: only meaningful links).

  return edges
}

/** Group live nodes into readable layers for the communication map. */
export function layoutCommunicationNodes(
  nodes: { id: string; name: string; type: string; metadata?: unknown }[],
  statusOf: (metadata: unknown) => string,
): Node[] {
  const layers: { match: RegExp; y: number }[] = [
    { match: /dashboard|frontend|ui|nginx|proxy/, y: 40 },
    { match: /backend|api(?!r)|app-server/, y: 180 },
    { match: /postgres|mysql|redis|mongo|cache/, y: 320 },
    { match: /prometheus|alertmanager|loki|promtail|cadvisor|node-exporter|grafana/, y: 460 },
    { match: /ssh|server|vm|host/, y: 600 },
  ]

  const buckets = new Map<number, typeof nodes>()
  for (const node of nodes) {
    const name = node.name.toLowerCase()
    const layer = layers.find((l) => l.match.test(name))?.y ?? 700
    const list = buckets.get(layer) ?? []
    list.push(node)
    buckets.set(layer, list)
  }

  const result: Node[] = []
  for (const [y, list] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    list.forEach((node, index) => {
      const total = list.length
      const startX = Math.max(40, 520 - ((total - 1) * 200) / 2)
      result.push({
        id: node.id,
        type: 'infrastructure',
        position: { x: startX + index * 200, y },
        data: {
          label: node.name,
          nodeType: node.type,
          status: statusOf(node.metadata),
        },
      })
    })
  }
  return result
}
