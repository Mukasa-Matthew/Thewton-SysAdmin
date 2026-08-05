'use client'

import { memo, useCallback, useMemo, useState, type MouseEvent } from 'react'
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Cable, Focus, Layers, Network, Radio, Server } from 'lucide-react'

import {
  CommunicationEdge,
  styleTopologyEdge,
} from '@/components/topology/communication-edge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { hierarchicalLayoutNodes, localNeighborhood } from '@/lib/hierarchical-layout'
import {
  PROTOCOL_COLORS,
  communicationTopologyEdges,
  communicationTopologyNodes,
  edgeLabel,
  inferCommunicationEdges,
  isCommunicationRelation,
  type CommProtocol,
  type TopologyCommEdgeData,
} from '@/lib/topology-demo'
import { nodeStatusFromMetadata, useTopologyGraph } from '@/lib/topology'
import { cn } from '@/lib/utils'

const STATUS_COLORS: Record<string, string> = {
  REACHABLE: '#16A34A',
  UNREACHABLE: '#DC2626',
  UNKNOWN: '#94A3B8',
  HEALTHY: '#16A34A',
}

type ViewMode = 'communication' | 'hierarchy' | 'all'

type InfraNodeData = {
  label: string
  nodeType: string
  status: string
  dimmed?: boolean
  layer?: string
  stack?: string
}

function TopologyNode({ data, selected }: NodeProps<Node<InfraNodeData>>) {
  const label = data.label
  const nodeType = data.nodeType
  const status = data.status
  const dimmed = Boolean(data.dimmed)

  return (
    <div
      className={cn(
        'min-w-[168px] max-w-[188px] rounded-xl border bg-surface px-3 py-2.5 shadow-sm transition-all duration-200',
        selected ? 'border-primary ring-2 ring-primary/25 shadow-md' : 'border-border',
        dimmed && 'opacity-15 grayscale',
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-border !opacity-0" />
      <div className="flex items-center gap-2.5">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: STATUS_COLORS[status] ?? STATUS_COLORS.UNKNOWN }}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{label}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{nodeType}</p>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-border !opacity-0" />
    </div>
  )
}

function LayerLabelNode({ data }: NodeProps) {
  return (
    <div className="w-[120px] select-none">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        {String(data.label ?? '')}
      </p>
      <p className="text-[10px] text-muted-foreground">{String(data.hint ?? '')}</p>
    </div>
  )
}

function StackLabelNode({ data }: NodeProps) {
  return (
    <div className="w-[120px] select-none text-center">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {String(data.label ?? '')}
      </p>
    </div>
  )
}

const nodeTypes = {
  infrastructure: memo(TopologyNode),
  layerLabel: memo(LayerLabelNode),
  stackLabel: memo(StackLabelNode),
}
const edgeTypes = { communication: CommunicationEdge }

function toInfraNodes(
  nodes: { id: string; name: string; type: string; metadata?: unknown }[],
): Node<InfraNodeData>[] {
  return nodes.map((node) => ({
    id: node.id,
    type: 'infrastructure',
    position: { x: 0, y: 0 },
    data: {
      label: node.name,
      nodeType: node.type,
      status: nodeStatusFromMetadata(node.metadata),
    },
  }))
}

function nodeLabel(node: Node): string {
  const data = node.data as InfraNodeData
  return data.label ?? node.id
}

function nodeTypeOf(node: Node): string {
  const data = node.data as InfraNodeData
  return data.nodeType ?? 'NODE'
}

function isAnnotationNode(id: string): boolean {
  return id.startsWith('__layer-') || id.startsWith('__stack-')
}

export default function TopologyPage() {
  const { data: apiGraph, isLoading, isError } = useTopologyGraph()
  const [viewMode, setViewMode] = useState<ViewMode>('communication')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusMode, setFocusMode] = useState(true)

  const { rawNodes, edges, sourceLabel } = useMemo(() => {
    const apiHasNodes = Boolean(apiGraph?.nodes?.length)

    if (apiHasNodes && apiGraph) {
      const apiEdges: Edge<TopologyCommEdgeData>[] = apiGraph.edges.map((edge) =>
        styleTopologyEdge({
          id: edge.id,
          source: edge.fromId,
          target: edge.toId,
          data: {
            relation: (edge.type as TopologyCommEdgeData['relation']) || 'CONNECTED_TO',
          },
        }),
      )

      const inferred = inferCommunicationEdges(apiGraph.nodes).map((e) => styleTopologyEdge(e))
      const existingKeys = new Set(
        apiEdges.map((e) => `${e.source}->${e.target}:${e.data?.protocol ?? e.data?.relation}`),
      )
      const extra = inferred.filter(
        (e) => !existingKeys.has(`${e.source}->${e.target}:${e.data?.protocol ?? e.data?.relation}`),
      )

      return {
        rawNodes: toInfraNodes(apiGraph.nodes),
        edges: [...apiEdges, ...extra],
        sourceLabel: 'Hierarchical stack map · top = clients, bottom = hosts',
      }
    }

    return {
      rawNodes: communicationTopologyNodes,
      edges: communicationTopologyEdges.map((e) => styleTopologyEdge(e)),
      sourceLabel: isError
        ? 'Demo hierarchy (API unavailable)'
        : isLoading
          ? 'Loading topology…'
          : 'Demo hierarchical map',
    }
  }, [apiGraph, isError, isLoading])

  const filteredEdges = useMemo(() => {
    return edges.filter((edge) => {
      const relation = edge.data?.relation ?? 'CONNECTED_TO'
      const protocol = edge.data?.protocol
      if (protocol === 'L2') return viewMode === 'all'
      if (viewMode === 'all') return true
      if (viewMode === 'communication') {
        if (!isCommunicationRelation(relation)) return false
        return Boolean(protocol) || relation === 'TALKS_TO'
      }
      return relation === 'MANAGES' || relation === 'RUNS_ON'
    })
  }, [edges, viewMode])

  const laidOutNodes = useMemo(
    () =>
      hierarchicalLayoutNodes(rawNodes, filteredEdges, {
        nodeWidth: 188,
        nodeHeight: 64,
        layerGap: 170,
        nodeGap: 40,
        columnGap: 80,
      }),
    [rawNodes, filteredEdges],
  )

  const neighborhood = useMemo(() => {
    if (!selectedId || !focusMode) return null
    return localNeighborhood(selectedId, filteredEdges)
  }, [selectedId, focusMode, filteredEdges])

  const nodes = useMemo(() => {
    return laidOutNodes.map((node) => {
      // Keep row/column titles readable while focusing a service.
      if (isAnnotationNode(node.id)) return node
      return {
        ...node,
        data: {
          ...node.data,
          dimmed: Boolean(neighborhood && !neighborhood.nodes.has(node.id)),
        },
        selected: node.id === selectedId,
      }
    })
  }, [laidOutNodes, neighborhood, selectedId])

  const visibleEdges = useMemo(() => {
    return filteredEdges.map((edge) => {
      const dimmed = Boolean(neighborhood && !neighborhood.edges.has(edge.id))
      return {
        ...edge,
        data: { ...edge.data, dimmed },
        animated: !dimmed && edge.animated,
        style: {
          ...edge.style,
          opacity: dimmed ? 0.08 : 0.95,
        },
      }
    })
  }, [filteredEdges, neighborhood])

  const selectedNode = nodes.find((n) => n.id === selectedId && !isAnnotationNode(n.id)) ?? null

  const talksTo = useMemo(() => {
    if (!selectedId) return []
    return filteredEdges
      .filter(
        (e) =>
          isCommunicationRelation(e.data?.relation) &&
          e.data?.protocol !== 'L2' &&
          (e.source === selectedId || e.target === selectedId),
      )
      .map((e) => {
        const peerId = e.source === selectedId ? e.target : e.source
        const peer = laidOutNodes.find((n) => n.id === peerId)
        const outbound = e.source === selectedId
        return {
          id: e.id,
          peerName: peer ? nodeLabel(peer) : peerId,
          peerType: peer ? nodeTypeOf(peer) : 'NODE',
          direction: outbound ? 'outbound' : 'inbound',
          label: e.data ? edgeLabel(e.data) : 'link',
          summary: e.data?.summary,
          protocol: e.data?.protocol as CommProtocol | undefined,
        }
      })
  }, [filteredEdges, laidOutNodes, selectedId])

  const onNodeClick = useCallback((_event: MouseEvent, node: Node) => {
    if (isAnnotationNode(node.id)) return
    setSelectedId(node.id)
  }, [])

  const protocolLegend = (Object.keys(PROTOCOL_COLORS) as CommProtocol[]).filter(
    (p) => p !== 'DNS' && p !== 'L2',
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Topology</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Hierarchical stack view — read top to bottom to see who depends on what
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['communication', 'Communication', Radio],
              ['hierarchy', 'Placement', Server],
              ['all', 'All links', Network],
            ] as const
          ).map(([mode, label, Icon]) => (
            <Button
              key={mode}
              size="sm"
              variant={viewMode === mode ? 'default' : 'outline'}
              onClick={() => setViewMode(mode)}
            >
              <Icon className="size-3.5" />
              {label}
            </Button>
          ))}
          <Button
            size="sm"
            variant={focusMode ? 'default' : 'outline'}
            onClick={() => setFocusMode((v) => !v)}
            title="When on, selecting a node dims everything else"
          >
            <Focus className="size-3.5" />
            Local focus
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border py-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="size-4 text-primary" />
                Stack hierarchy
              </CardTitle>
              <CardDescription>{sourceLabel}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {protocolLegend.map((protocol) => (
                <Badge key={protocol} variant="outline" className="gap-1.5 font-normal">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: PROTOCOL_COLORS[protocol] }}
                  />
                  {protocol}
                </Badge>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="h-[min(78vh,820px)] w-full bg-[#F7F9FB]">
              <ReactFlow
                nodes={nodes}
                edges={visibleEdges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodeClick={onNodeClick}
                onPaneClick={() => setSelectedId(null)}
                fitView
                fitViewOptions={{ padding: 0.16, maxZoom: 0.9 }}
                minZoom={0.1}
                maxZoom={1.8}
                proOptions={{ hideAttribution: true }}
                defaultEdgeOptions={{ type: 'communication' }}
                nodesDraggable
                elevateEdgesOnSelect
              >
                <Background gap={28} size={1} color="#E4E9EF" />
                <Controls showInteractive={false} />
                <MiniMap
                  nodeStrokeWidth={2}
                  pannable
                  zoomable
                  className="!bg-surface !border-border"
                />
              </ReactFlow>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit xl:sticky xl:top-4">
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2 text-base">
              <Cable className="size-4 text-primary" />
              {selectedNode ? nodeLabel(selectedNode) : 'How to read'}
            </CardTitle>
            <CardDescription>
              {selectedNode
                ? 'Direct neighbors for this service'
                : 'Rows = role · columns = stack'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {!selectedNode ? (
              <ol className="list-decimal space-y-2 pl-4 text-sm text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">Top → bottom</span>: frontend,
                  app, data, observability, hosts
                </li>
                <li>
                  <span className="font-medium text-foreground">Left → right</span>: project
                  stacks (e.g. ainaproject, semumgtsystem)
                </li>
                <li>Arrows show protocol + port between services</li>
                <li>Click a node to highlight only its links</li>
              </ol>
            ) : talksTo.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No direct communication edges for this node in the current filter.
              </p>
            ) : (
              <ul className="space-y-3">
                {talksTo.map((link) => (
                  <li
                    key={link.id}
                    className="rounded-lg border border-border bg-accent/30 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{link.peerName}</p>
                      <Badge variant="secondary" className="text-[10px]">
                        {link.direction}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                      {link.peerType}
                    </p>
                    <div className="mt-2">
                      <Badge
                        variant="outline"
                        style={{
                          borderColor: link.protocol
                            ? PROTOCOL_COLORS[link.protocol]
                            : undefined,
                          color: link.protocol ? PROTOCOL_COLORS[link.protocol] : undefined,
                        }}
                      >
                        {link.label}
                      </Badge>
                    </div>
                    {link.summary ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">{link.summary}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
