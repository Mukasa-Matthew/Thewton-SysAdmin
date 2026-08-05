import type { Edge, Node } from '@xyflow/react'

export type TopologyLayerId =
  | 'frontend'
  | 'app'
  | 'data'
  | 'observability'
  | 'hosts'
  | 'other'

export const TOPOLOGY_LAYERS: {
  id: TopologyLayerId
  label: string
  hint: string
}[] = [
  { id: 'frontend', label: 'Frontend', hint: 'UI / edge' },
  { id: 'app', label: 'Application', hint: 'APIs & workers' },
  { id: 'data', label: 'Data', hint: 'Databases & cache' },
  { id: 'observability', label: 'Observability', hint: 'Metrics & logs' },
  { id: 'hosts', label: 'Hosts', hint: 'Servers & SSH' },
  { id: 'other', label: 'Other', hint: 'Unclassified' },
]

const LAYER_MATCHERS: { id: TopologyLayerId; match: RegExp }[] = [
  {
    id: 'frontend',
    match: /dashboard|frontend|ui(?![a-z])|nginx|proxy|caddy|traefik|ingress/,
  },
  {
    id: 'app',
    match: /backend|api(?!r)|app-server|worker|queue|job|batch|svc/,
  },
  {
    id: 'data',
    match: /postgres|mysql|mariadb|mongo|redis|cache|memcache|valkey|rabbit|kafka/,
  },
  {
    id: 'observability',
    match:
      /prometheus|alertmanager|loki|promtail|cadvisor|node-exporter|node_exporter|grafana|tempo|jaeger/,
  },
  {
    id: 'hosts',
    match: /ssh|docker-host|demo-ssh|hypervisor|pve-|host$|vm-/,
  },
]

const STACK_ORDER = ['ainaproject', 'semumgtsystem', 'other', 'hosts'] as const

export function classifyLayer(
  name: string,
  nodeType?: string,
): TopologyLayerId {
  const n = name.toLowerCase()
  for (const layer of LAYER_MATCHERS) {
    if (layer.match.test(n)) return layer.id
  }
  if (nodeType === 'SERVER' || nodeType === 'HYPERVISOR' || nodeType === 'NETWORK_DEVICE') {
    return 'hosts'
  }
  if (nodeType === 'CONTAINER' || nodeType === 'VM') return 'other'
  return 'other'
}

export function classifyStack(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('ainaproject') || n.startsWith('aina-')) return 'ainaproject'
  if (n.includes('semumgt')) return 'semumgtsystem'
  if (/ssh|docker-host|demo-ssh|hypervisor|pve-/.test(n)) return 'hosts'
  return 'other'
}

function stackRank(stack: string): number {
  const idx = STACK_ORDER.indexOf(stack as (typeof STACK_ORDER)[number])
  return idx === -1 ? STACK_ORDER.length : idx
}

/**
 * Top-down stack map: rows = role layers, columns = project / host group.
 * Easy to read left→right (stacks) and top→bottom (who depends on what).
 */
export function hierarchicalLayoutNodes(
  nodes: Node[],
  _edges?: Edge[],
  options?: {
    nodeWidth?: number
    nodeHeight?: number
    columnGap?: number
    layerGap?: number
    nodeGap?: number
    labelGutter?: number
  },
): Node[] {
  if (nodes.length === 0) return nodes

  const nodeWidth = options?.nodeWidth ?? 188
  const nodeHeight = options?.nodeHeight ?? 64
  const columnGap = options?.columnGap ?? 72
  const layerGap = options?.layerGap ?? 168
  const nodeGap = options?.nodeGap ?? 36
  const labelGutter = options?.labelGutter ?? 150
  const padX = 24
  const padY = 36

  type Meta = {
    node: Node
    layer: TopologyLayerId
    stack: string
    label: string
  }

  const metas: Meta[] = nodes.map((node) => {
    const data = node.data as { label?: string; nodeType?: string }
    const label = String(data.label ?? node.id)
    return {
      node,
      layer: classifyLayer(label, data.nodeType),
      stack: classifyStack(label),
      label,
    }
  })

  const activeLayers = TOPOLOGY_LAYERS.filter((layer) =>
    metas.some((m) => m.layer === layer.id),
  )

  // Column widths = max nodes in any layer for that stack (side-by-side packing).
  const stacks = [...new Set(metas.map((m) => m.stack))].sort(
    (a, b) => stackRank(a) - stackRank(b) || a.localeCompare(b),
  )

  const stackWidths = new Map<string, number>()
  for (const stack of stacks) {
    let maxInLayer = 1
    for (const layer of activeLayers) {
      const count = metas.filter((m) => m.stack === stack && m.layer === layer.id).length
      maxInLayer = Math.max(maxInLayer, count)
    }
    stackWidths.set(stack, maxInLayer * nodeWidth + Math.max(0, maxInLayer - 1) * nodeGap)
  }

  const stackOriginX = new Map<string, number>()
  let cursorX = padX + labelGutter
  for (const stack of stacks) {
    stackOriginX.set(stack, cursorX)
    cursorX += (stackWidths.get(stack) ?? nodeWidth) + columnGap
  }

  const positioned: Node[] = []

  // Layer title markers (left gutter)
  activeLayers.forEach((layer, layerIndex) => {
    const y = padY + layerIndex * layerGap + nodeHeight / 2 - 10
    positioned.push({
      id: `__layer-${layer.id}`,
      type: 'layerLabel',
      position: { x: padX, y },
      data: { label: layer.label, hint: layer.hint },
      draggable: false,
      selectable: false,
      connectable: false,
      focusable: false,
    })
  })

  // Stack column titles (top)
  for (const stack of stacks) {
    const width = stackWidths.get(stack) ?? nodeWidth
    const x = (stackOriginX.get(stack) ?? padX) + width / 2 - 60
    positioned.push({
      id: `__stack-${stack}`,
      type: 'stackLabel',
      position: { x, y: 4 },
      data: { label: stack === 'other' ? 'other' : stack },
      draggable: false,
      selectable: false,
      connectable: false,
      focusable: false,
    })
  }

  activeLayers.forEach((layer, layerIndex) => {
    const y = padY + 28 + layerIndex * layerGap
    for (const stack of stacks) {
      const cell = metas
        .filter((m) => m.layer === layer.id && m.stack === stack)
        .sort((a, b) => a.label.localeCompare(b.label))
      const origin = stackOriginX.get(stack) ?? padX
      const cellWidth = stackWidths.get(stack) ?? nodeWidth
      const rowWidth =
        cell.length * nodeWidth + Math.max(0, cell.length - 1) * nodeGap
      const startX = origin + Math.max(0, (cellWidth - rowWidth) / 2)

      cell.forEach((meta, index) => {
        positioned.push({
          ...meta.node,
          position: {
            x: startX + index * (nodeWidth + nodeGap),
            y,
          },
          data: {
            ...meta.node.data,
            layer: layer.id,
            stack: meta.stack,
          },
        })
      })
    }
  })

  return positioned
}

/** Neighborhood helper kept here so the page can import one layout module. */
export function localNeighborhood(
  focusId: string,
  edges: Edge[],
): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set<string>([focusId])
  const edgeIds = new Set<string>()
  for (const edge of edges) {
    if (edge.source === focusId || edge.target === focusId) {
      nodes.add(edge.source)
      nodes.add(edge.target)
      edgeIds.add(edge.id)
    }
  }
  return { nodes, edges: edgeIds }
}
