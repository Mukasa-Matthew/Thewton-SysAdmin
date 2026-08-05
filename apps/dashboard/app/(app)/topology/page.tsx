'use client'

import { memo, useMemo } from 'react'
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { servers as mockServers, topologyEdges, topologyNodes } from '@/lib/mock-data'
import { useTopologyGraph } from '@/lib/topology'
import { cn } from '@/lib/utils'

const STATUS_COLORS: Record<string, string> = {
  REACHABLE: '#16A34A',
  UNREACHABLE: '#DC2626',
  UNKNOWN: '#94A3B8',
  HEALTHY: '#16A34A',
}

function getNodeStatus(label: string): string {
  const server = mockServers.find((s) => s.name === label)
  return server?.status ?? 'REACHABLE'
}

function TopologyNode({ data }: NodeProps) {
  const label = String(data.label ?? '')
  const nodeType = String(data.nodeType ?? 'SERVER')
  const status = String(data.status ?? getNodeStatus(label))

  return (
    <div className="min-w-[120px] rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
      <Handle type="target" position={Position.Top} className="!bg-border" />
      <div className="flex items-center gap-2">
        <span
          className="size-2.5 rounded-full ring-2 ring-offset-1"
          style={{
            backgroundColor: STATUS_COLORS[status] ?? STATUS_COLORS.UNKNOWN,
            // @ts-expect-error CSS custom property
            ['--tw-ring-color']: STATUS_COLORS[status] ?? STATUS_COLORS.UNKNOWN,
          }}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{label}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{nodeType}</p>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-border" />
    </div>
  )
}

const nodeTypes = { infrastructure: memo(TopologyNode) }

export default function TopologyPage() {
  const { data: apiGraph } = useTopologyGraph()

  const { nodes, edges } = useMemo(() => {
    if (apiGraph && apiGraph.nodes.length > 0) {
      const laidOut: Node[] = apiGraph.nodes.map((node, index) => ({
        id: node.id,
        type: 'infrastructure',
        position: {
          x: 80 + (index % 4) * 220,
          y: 60 + Math.floor(index / 4) * 140,
        },
        data: {
          label: node.name,
          nodeType: node.type,
          status: 'REACHABLE',
        },
      }))

      return {
        nodes: laidOut,
        edges: apiGraph.edges.map((edge) => ({
          id: edge.id,
          source: edge.sourceId,
          target: edge.targetId,
          animated: true,
          style: { stroke: '#0F5D6B', strokeWidth: 1.5 },
        })),
      }
    }

    return {
      nodes: topologyNodes.map((node) => ({
        ...node,
        type: 'infrastructure',
        data: {
          ...node.data,
          status: getNodeStatus(String(node.data.label ?? '')),
        },
      })),
      edges: topologyEdges.map((edge) => ({
        ...edge,
        animated: true,
        style: { stroke: '#0F5D6B', strokeWidth: 1.5 },
      })),
    }
  }, [apiGraph])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Topology</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hypervisors, VMs, containers, and services across the estate
        </p>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border py-3">
          <CardTitle className="text-base">Infrastructure graph</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className={cn('h-[560px] w-full bg-background')}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} color="#E4E9EF" />
              <Controls />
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
    </div>
  )
}
