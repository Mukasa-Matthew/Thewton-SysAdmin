import type { Edge, Node } from '@xyflow/react'

export type ServerStatus = 'REACHABLE' | 'UNREACHABLE'
export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
export type AlertStatus = 'FIRING' | 'RESOLVED'
export type AutomationActionStatus =
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'APPROVED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'ROLLED_BACK'

export interface MockServer {
  id: string
  name: string
  hostname: string
  status: ServerStatus
  os: string
  env: 'production' | 'staging' | 'development'
  cpuPercent: number
  ramPercent: number
  diskPercent: number
  lastCheckedAt: string
}

export interface EstateHealthPoint {
  hour: string
  reachable: number
  unreachable: number
}

export interface EstateResourcePoint {
  time: string
  cpu: number
  ram: number
  disk: number
  network: number
}

export interface AlertTimelineBucket {
  hour: string
  critical: number
  high: number
  medium: number
  low: number
}

export interface AlertSeveritySlice {
  severity: AlertSeverity
  count: number
  fill: string
}

export interface TopAlertingServer {
  serverId: string
  serverName: string
  alertCount: number
  highestSeverity: AlertSeverity
}

export interface ActivityItem {
  id: string
  timestamp: string
  actor: string
  action: string
  target: string
  detail?: string
}

export interface SampleAlert {
  id: string
  name: string
  severity: AlertSeverity
  status: AlertStatus
  serverName: string
  summary: string
  startsAt: string
}

export interface SampleIncident {
  id: string
  alertType: string
  severity: AlertSeverity
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED'
  serverName: string
  openedAt: string
  summary: string
}

export interface SampleAutomationAction {
  id: string
  title: string
  type: string
  status: AutomationActionStatus
  serverName: string
  proposedBy: string
  createdAt: string
}

export interface ResourceTrendPoint {
  t: string
  value: number
}

export interface ResourceTrendSeries {
  cpu: ResourceTrendPoint[]
  ram: ResourceTrendPoint[]
  disk: ResourceTrendPoint[]
}

export const servers: MockServer[] = [
  {
    id: 'srv-web-01',
    name: 'web-01',
    hostname: 'web-01.thewton.internal',
    status: 'REACHABLE',
    os: 'Ubuntu 22.04 LTS',
    env: 'production',
    cpuPercent: 34,
    ramPercent: 61,
    diskPercent: 48,
    lastCheckedAt: '2026-08-04T15:42:00Z',
  },
  {
    id: 'srv-web-02',
    name: 'web-02',
    hostname: 'web-02.thewton.internal',
    status: 'REACHABLE',
    os: 'Ubuntu 22.04 LTS',
    env: 'production',
    cpuPercent: 28,
    ramPercent: 55,
    diskPercent: 52,
    lastCheckedAt: '2026-08-04T15:42:00Z',
  },
  {
    id: 'srv-api-01',
    name: 'api-01',
    hostname: 'api-01.thewton.internal',
    status: 'REACHABLE',
    os: 'Debian 12',
    env: 'production',
    cpuPercent: 72,
    ramPercent: 78,
    diskPercent: 63,
    lastCheckedAt: '2026-08-04T15:41:00Z',
  },
  {
    id: 'srv-db-01',
    name: 'db-01',
    hostname: 'db-01.thewton.internal',
    status: 'UNREACHABLE',
    os: 'RHEL 9.4',
    env: 'production',
    cpuPercent: 0,
    ramPercent: 0,
    diskPercent: 81,
    lastCheckedAt: '2026-08-04T14:58:00Z',
  },
  {
    id: 'srv-worker-03',
    name: 'worker-03',
    hostname: 'worker-03.thewton.internal',
    status: 'REACHABLE',
    os: 'Ubuntu 24.04 LTS',
    env: 'staging',
    cpuPercent: 91,
    ramPercent: 84,
    diskPercent: 37,
    lastCheckedAt: '2026-08-04T15:42:00Z',
  },
]

const HOURS = [
  '00:00', '01:00', '02:00', '03:00', '04:00', '05:00',
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00', '23:00',
]

const REACHABLE_SERIES = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]
const UNREACHABLE_SERIES = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1]

export const estateHealthSeries: EstateHealthPoint[] = HOURS.map((hour, i) => ({
  hour,
  reachable: REACHABLE_SERIES[i] ?? 4,
  unreachable: UNREACHABLE_SERIES[i] ?? 1,
}))

function wave(i: number, base: number, amp: number, phase = 0): number {
  return Math.round(
    Math.min(98, Math.max(4, base + Math.sin(i * 0.55 + phase) * amp + Math.cos(i * 0.21) * (amp * 0.35))),
  )
}

/** 48 half-hour samples for a detailed 24h estate utilization chart. */
export const estateResourceSeries: EstateResourcePoint[] = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2)
  const m = i % 2 === 0 ? '00' : '30'
  return {
    time: `${String(h).padStart(2, '0')}:${m}`,
    cpu: wave(i, 48, 22, 0.2),
    ram: wave(i, 62, 12, 1.1),
    disk: wave(i, 55, 6, 2.4),
    network: wave(i, 35, 18, 0.7),
  }
})

export const alertsTimelineSeries: AlertTimelineBucket[] = HOURS.map((hour, i) => ({
  hour,
  critical: i === 14 || i === 15 ? 2 : i === 10 ? 1 : 0,
  high: [8, 9, 14, 15, 16].includes(i) ? 1 + (i % 2) : i % 7 === 0 ? 1 : 0,
  medium: i >= 11 && i <= 18 ? 1 : i % 5 === 0 ? 1 : 0,
  low: i % 4 === 0 ? 1 : 0,
}))

export const alertsBySeverity: AlertSeveritySlice[] = [
  { severity: 'CRITICAL', count: 4, fill: '#DC2626' },
  { severity: 'HIGH', count: 7, fill: '#D97706' },
  { severity: 'MEDIUM', count: 6, fill: '#F59E0B' },
  { severity: 'LOW', count: 3, fill: '#456B84' },
]

export const topAlertingServers: TopAlertingServer[] = [
  { serverId: 'srv-db-01', serverName: 'db-01', alertCount: 6, highestSeverity: 'CRITICAL' },
  { serverId: 'srv-worker-03', serverName: 'worker-03', alertCount: 4, highestSeverity: 'HIGH' },
  { serverId: 'srv-api-01', serverName: 'api-01', alertCount: 3, highestSeverity: 'MEDIUM' },
  { serverId: 'srv-web-01', serverName: 'web-01', alertCount: 1, highestSeverity: 'LOW' },
]

export const recentActivity: ActivityItem[] = [
  {
    id: 'act-1',
    timestamp: '2026-08-04T15:38:00Z',
    actor: 'matthew',
    action: 'Proposed automation',
    target: 'worker-03',
    detail: 'Restart container nginx-proxy',
  },
  {
    id: 'act-2',
    timestamp: '2026-08-04T15:12:00Z',
    actor: 'system',
    action: 'Alert fired',
    target: 'db-01',
    detail: 'SSH connectivity check failed',
  },
  {
    id: 'act-3',
    timestamp: '2026-08-04T14:55:00Z',
    actor: 'sarah',
    action: 'Approved action',
    target: 'api-01',
    detail: 'Restart service redis-server',
  },
  {
    id: 'act-4',
    timestamp: '2026-08-04T14:30:00Z',
    actor: 'system',
    action: 'Discovery completed',
    target: 'Proxmox cluster',
    detail: '12 nodes, 38 VMs discovered',
  },
  {
    id: 'act-5',
    timestamp: '2026-08-04T13:45:00Z',
    actor: 'matthew',
    action: 'Updated SSH key',
    target: 'deploy-key-prod',
  },
]

export const sampleAlerts: SampleAlert[] = [
  {
    id: 'alert-1',
    name: 'SSHUnreachable',
    severity: 'CRITICAL',
    status: 'FIRING',
    serverName: 'db-01',
    summary: 'SSH connectivity check failed for db-01',
    startsAt: '2026-08-04T14:58:00Z',
  },
  {
    id: 'alert-2',
    name: 'HighCPUUsage',
    severity: 'HIGH',
    status: 'FIRING',
    serverName: 'worker-03',
    summary: 'CPU usage above 90% for 15 minutes',
    startsAt: '2026-08-04T15:10:00Z',
  },
  {
    id: 'alert-3',
    name: 'HighMemoryUsage',
    severity: 'HIGH',
    status: 'FIRING',
    serverName: 'api-01',
    summary: 'Memory usage above 75% threshold',
    startsAt: '2026-08-04T14:22:00Z',
  },
  {
    id: 'alert-4',
    name: 'DiskSpaceLow',
    severity: 'MEDIUM',
    status: 'FIRING',
    serverName: 'db-01',
    summary: 'Root filesystem above 80% capacity',
    startsAt: '2026-08-04T12:05:00Z',
  },
  {
    id: 'alert-5',
    name: 'NodeExporterDown',
    severity: 'LOW',
    status: 'RESOLVED',
    serverName: 'web-01',
    summary: 'Node exporter scrape failed',
    startsAt: '2026-08-04T08:15:00Z',
  },
]

export const sampleIncidents: SampleIncident[] = [
  {
    id: 'inc-1',
    alertType: 'SSHUnreachable',
    severity: 'CRITICAL',
    status: 'INVESTIGATING',
    serverName: 'db-01',
    openedAt: '2026-08-04T14:58:00Z',
    summary: 'Primary database host unreachable via SSH',
  },
  {
    id: 'inc-2',
    alertType: 'HighCPUUsage',
    severity: 'HIGH',
    status: 'OPEN',
    serverName: 'worker-03',
    openedAt: '2026-08-04T15:10:00Z',
    summary: 'Background job queue worker under sustained CPU load',
  },
  {
    id: 'inc-3',
    alertType: 'HighMemoryUsage',
    severity: 'MEDIUM',
    status: 'RESOLVED',
    serverName: 'api-01',
    openedAt: '2026-08-04T11:30:00Z',
    summary: 'API memory spike after deployment rollback',
  },
]

export const sampleAutomationActions: SampleAutomationAction[] = [
  {
    id: 'auto-1',
    title: 'Restart container nginx-proxy',
    type: 'RESTART_CONTAINER',
    status: 'PENDING_APPROVAL',
    serverName: 'worker-03',
    proposedBy: 'matthew',
    createdAt: '2026-08-04T15:38:00Z',
  },
  {
    id: 'auto-2',
    title: 'Restart service redis-server',
    type: 'RESTART_SERVICE',
    status: 'SUCCEEDED',
    serverName: 'api-01',
    proposedBy: 'sarah',
    createdAt: '2026-08-04T14:40:00Z',
  },
  {
    id: 'auto-3',
    title: 'Run script clear-cache.sh',
    type: 'RUN_SCRIPT',
    status: 'FAILED',
    serverName: 'web-02',
    proposedBy: 'matthew',
    createdAt: '2026-08-04T13:20:00Z',
  },
  {
    id: 'auto-4',
    title: 'Restart VM app-staging-02',
    type: 'RESTART_VM',
    status: 'ROLLED_BACK',
    serverName: 'worker-03',
    proposedBy: 'sarah',
    createdAt: '2026-08-04T10:05:00Z',
  },
]

export const topologyNodes: Node[] = [
  {
    id: 'node-hv-1',
    type: 'default',
    position: { x: 400, y: 0 },
    data: { label: 'pve-01', nodeType: 'HYPERVISOR' },
  },
  {
    id: 'node-web-01',
    type: 'default',
    position: { x: 100, y: 160 },
    data: { label: 'web-01', nodeType: 'SERVER' },
  },
  {
    id: 'node-web-02',
    type: 'default',
    position: { x: 300, y: 160 },
    data: { label: 'web-02', nodeType: 'SERVER' },
  },
  {
    id: 'node-api-01',
    type: 'default',
    position: { x: 500, y: 160 },
    data: { label: 'api-01', nodeType: 'SERVER' },
  },
  {
    id: 'node-db-01',
    type: 'default',
    position: { x: 700, y: 160 },
    data: { label: 'db-01', nodeType: 'SERVER' },
  },
  {
    id: 'node-worker-03',
    type: 'default',
    position: { x: 200, y: 320 },
    data: { label: 'worker-03', nodeType: 'SERVER' },
  },
  {
    id: 'node-nginx',
    type: 'default',
    position: { x: 100, y: 480 },
    data: { label: 'nginx-proxy', nodeType: 'CONTAINER' },
  },
  {
    id: 'node-redis',
    type: 'default',
    position: { x: 500, y: 320 },
    data: { label: 'redis', nodeType: 'CONTAINER' },
  },
  {
    id: 'node-postgres',
    type: 'default',
    position: { x: 700, y: 320 },
    data: { label: 'postgres-15', nodeType: 'CONTAINER' },
  },
  {
    id: 'node-switch',
    type: 'default',
    position: { x: 400, y: 480 },
    data: { label: 'core-sw-01', nodeType: 'NETWORK_DEVICE' },
  },
]

export const topologyEdges: Edge[] = [
  { id: 'e-hv-web1', source: 'node-hv-1', target: 'node-web-01', label: 'MANAGES' },
  { id: 'e-hv-web2', source: 'node-hv-1', target: 'node-web-02', label: 'MANAGES' },
  { id: 'e-hv-api', source: 'node-hv-1', target: 'node-api-01', label: 'MANAGES' },
  { id: 'e-hv-db', source: 'node-hv-1', target: 'node-db-01', label: 'MANAGES' },
  { id: 'e-hv-worker', source: 'node-hv-1', target: 'node-worker-03', label: 'MANAGES' },
  { id: 'e-web1-nginx', source: 'node-web-01', target: 'node-nginx', label: 'RUNS_ON' },
  { id: 'e-api-redis', source: 'node-api-01', target: 'node-redis', label: 'RUNS_ON' },
  { id: 'e-db-pg', source: 'node-db-01', target: 'node-postgres', label: 'RUNS_ON' },
  { id: 'e-web2-switch', source: 'node-web-02', target: 'node-switch', label: 'CONNECTED_TO' },
  { id: 'e-api-switch', source: 'node-api-01', target: 'node-switch', label: 'CONNECTED_TO' },
]

function buildTrend(base: number, variance: number, points: number): ResourceTrendPoint[] {
  return Array.from({ length: points }, (_, i) => {
    const minutesAgo = (points - 1 - i) * 2
    const h = Math.floor(minutesAgo / 60)
    const m = minutesAgo % 60
    const label =
      minutesAgo === 0
        ? 'now'
        : h > 0
          ? `-${h}h${m ? m : ''}`
          : `-${m}m`
    return {
      t: label,
      value: Math.round(
        Math.min(100, Math.max(0, base + Math.sin(i * 0.35) * variance + Math.cos(i * 0.17) * (variance * 0.4))),
      ),
    }
  })
}

/** Dense 1h series (~30 points) for Netdata-style detail charts. */
export const resourceTrend: ResourceTrendSeries = {
  cpu: buildTrend(45, 18, 30),
  ram: buildTrend(62, 10, 30),
  disk: buildTrend(55, 5, 30),
}

export function buildCombinedMetricsSeries(
  cpu: ResourceTrendPoint[],
  ram: ResourceTrendPoint[],
  disk: ResourceTrendPoint[],
): { time: string; cpu: number; ram: number; disk: number; load: number }[] {
  const len = Math.max(cpu.length, ram.length, disk.length)
  return Array.from({ length: len }, (_, i) => {
    const c = cpu[i]?.value ?? cpu[cpu.length - 1]?.value ?? 0
    const r = ram[i]?.value ?? ram[ram.length - 1]?.value ?? 0
    const d = disk[i]?.value ?? disk[disk.length - 1]?.value ?? 0
    return {
      time: cpu[i]?.t ?? ram[i]?.t ?? disk[i]?.t ?? String(i),
      cpu: c,
      ram: r,
      disk: d,
      load: Math.min(100, Math.round(c * 0.85 + Math.sin(i * 0.4) * 8)),
    }
  })
}

export const firingAlertCount = sampleAlerts.filter((a) => a.status === 'FIRING').length

export const reachableCount = servers.filter((s) => s.status === 'REACHABLE').length
export const unreachableCount = servers.filter((s) => s.status === 'UNREACHABLE').length
