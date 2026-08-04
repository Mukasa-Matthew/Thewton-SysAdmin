import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { GraphChart } from 'echarts/charts'
import { LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

import type { TopologyGraph } from '@/lib/topology'

echarts.use([GraphChart, LegendComponent, TooltipComponent, CanvasRenderer])

const CATEGORY_STYLES: { name: string; color: string; symbolSize: number }[] = [
  { name: 'Server', color: '#6366f1', symbolSize: 42 },
  { name: 'Container', color: '#0ea5e9', symbolSize: 26 },
  { name: 'VM', color: '#10b981', symbolSize: 32 },
  { name: 'Hypervisor', color: '#8b5cf6', symbolSize: 46 },
  { name: 'Network device', color: '#f59e0b', symbolSize: 36 },
]

const TYPE_TO_CATEGORY: Record<string, number> = {
  SERVER: 0,
  CONTAINER: 1,
  VM: 2,
  HYPERVISOR: 3,
  NETWORK_DEVICE: 4,
}

export function TopologyGraphChart({ graph }: { graph: TopologyGraph | undefined }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const chart = echarts.init(containerRef.current)
    chartRef.current = chart

    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!graph) return

    chartRef.current?.setOption({
      tooltip: {
        formatter: (params: { dataType: string; data: { name?: string; meta?: string } }) => {
          if (params.dataType !== 'node') return ''
          return `<strong>${params.data.name}</strong>${params.data.meta ? `<br/>${params.data.meta}` : ''}`
        },
      },
      legend: {
        bottom: 0,
        data: CATEGORY_STYLES.map((c) => c.name),
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          label: { show: true, position: 'bottom', fontSize: 11 },
          force: { repulsion: 320, edgeLength: [60, 140], gravity: 0.08 },
          categories: CATEGORY_STYLES.map((c) => ({
            name: c.name,
            itemStyle: { color: c.color },
          })),
          lineStyle: { color: '#94a3b8', width: 1.5, curveness: 0.1 },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: 7,
          data: graph.nodes.map((node) => {
            const metadata = node.metadata ?? {}
            const meta = Object.entries(metadata)
              .filter(([, value]) => value !== null && value !== undefined && value !== '')
              .map(([key, value]) => `${key}: ${String(value)}`)
              .join('<br/>')

            return {
              id: node.id,
              name: node.name,
              category: TYPE_TO_CATEGORY[node.type] ?? 0,
              symbolSize: CATEGORY_STYLES[TYPE_TO_CATEGORY[node.type] ?? 0].symbolSize,
              meta,
            }
          }),
          links: graph.edges.map((edge) => ({ source: edge.fromId, target: edge.toId })),
        },
      ],
    })
  }, [graph])

  return <div ref={containerRef} className="h-[520px] w-full" />
}
