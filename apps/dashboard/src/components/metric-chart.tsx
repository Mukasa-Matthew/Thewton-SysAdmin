import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

export type SeriesPoint = [number, number]

/** Percentage line chart over time (CPU / memory / disk usage). */
export function MetricChart({
  title,
  color,
  points,
}: {
  title: string
  color: string
  points: SeriesPoint[] | undefined
}) {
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
    chartRef.current?.setOption({
      animation: false,
      grid: { left: 44, right: 12, top: 12, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (value: unknown) =>
          typeof value === 'number' ? `${value.toFixed(1)}%` : '—',
      },
      xAxis: {
        type: 'time',
        axisLabel: { hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { formatter: '{value}%' },
        splitLine: { lineStyle: { opacity: 0.3 } },
      },
      series: [
        {
          name: title,
          type: 'line',
          showSymbol: false,
          lineStyle: { color, width: 2 },
          itemStyle: { color },
          areaStyle: { color, opacity: 0.08 },
          data: (points ?? []).map(([ts, value]) => [ts * 1000, value]),
        },
      ],
    })
  }, [points, title, color])

  return (
    <div className="rounded-lg border p-4">
      <h3 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h3>
      <div ref={containerRef} className="h-48 w-full" />
    </div>
  )
}
