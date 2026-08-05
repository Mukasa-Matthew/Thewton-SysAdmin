'use client'

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
  MarkerType,
} from '@xyflow/react'

import {
  PROTOCOL_COLORS,
  edgeLabel,
  isCommunicationRelation,
  type TopologyCommEdgeData,
} from '@/lib/topology-demo'

export function CommunicationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
  style,
}: EdgeProps<Edge<TopologyCommEdgeData>>) {
  const relation = data?.relation ?? 'CONNECTED_TO'
  const isComm = isCommunicationRelation(relation)
  const protocol = data?.protocol
  const dimmed = Boolean(data?.dimmed)
  const color =
    (protocol && PROTOCOL_COLORS[protocol]) ||
    (isComm ? '#0F5D6B' : relation === 'MANAGES' ? '#94A3B8' : '#CBD5E1')
  const intensity = data?.intensity ?? 0.5
  const strokeWidth = isComm ? 1.75 + intensity * 1.5 : 1.25

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
    offset: 28,
  })

  const label = data ? edgeLabel(data) : relation

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={dimmed ? undefined : markerEnd}
        style={{
          ...style,
          stroke: selected ? '#0F5D6B' : color,
          strokeWidth: selected ? strokeWidth + 0.75 : strokeWidth,
          strokeDasharray: isComm ? undefined : '5 4',
          opacity: dimmed ? 0.06 : isComm ? 0.9 : 0.45,
        }}
      />
      {!dimmed ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute origin-center rounded-full border border-border bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide shadow-sm"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              color: isComm ? color : '#64748B',
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}

export function styleTopologyEdge(
  edge: Edge<TopologyCommEdgeData>,
): Edge<TopologyCommEdgeData> {
  const relation = edge.data?.relation ?? String(edge.label ?? 'CONNECTED_TO')
  const data: TopologyCommEdgeData = {
    relation: relation as TopologyCommEdgeData['relation'],
    protocol: edge.data?.protocol,
    port: edge.data?.port,
    summary: edge.data?.summary,
    intensity: edge.data?.intensity,
  }
  const isComm = isCommunicationRelation(data.relation)
  const color =
    (data.protocol && PROTOCOL_COLORS[data.protocol]) || (isComm ? '#0F5D6B' : '#94A3B8')

  return {
    ...edge,
    type: 'communication',
    data,
    animated: isComm && (data.intensity ?? 0.5) >= 0.45,
    label: undefined,
    markerEnd: isComm
      ? { type: MarkerType.ArrowClosed, width: 16, height: 16, color }
      : undefined,
    style: {
      stroke: color,
      strokeWidth: isComm ? 2 : 1.25,
    },
  }
}
