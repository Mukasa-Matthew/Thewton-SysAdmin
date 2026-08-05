'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { AlertTimelineBucket } from '@/lib/mock-data'

interface AlertsTimelineChartProps {
  data: AlertTimelineBucket[]
  className?: string
  height?: number
}

const SEVERITY_COLORS = {
  critical: '#DC2626',
  high: '#D97706',
  medium: '#F59E0B',
  low: '#456B84',
}

export function AlertsTimelineChart({
  data,
  className,
  height = 260,
}: AlertsTimelineChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="hour"
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            interval={2}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={28}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E4E9EF',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="critical" name="Critical" stackId="a" fill={SEVERITY_COLORS.critical} />
          <Bar dataKey="high" name="High" stackId="a" fill={SEVERITY_COLORS.high} />
          <Bar dataKey="medium" name="Medium" stackId="a" fill={SEVERITY_COLORS.medium} />
          <Bar
            dataKey="low"
            name="Low"
            stackId="a"
            fill={SEVERITY_COLORS.low}
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
        {Object.entries(SEVERITY_COLORS).map(([key, color]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: color }} />
            <span className="capitalize">{key}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Compact horizontal bars for per-server resource comparison. */
export function ServerCompareBars({
  data,
}: {
  data: { name: string; cpu: number; ram: number; disk: number }[]
}) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 44)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} fontSize={11} />
        <YAxis type="category" dataKey="name" width={72} tick={{ fontSize: 11, fill: '#64748B' }} />
        <Tooltip
          formatter={(value, name) => [`${Number(value).toFixed(0)}%`, String(name)]}
          contentStyle={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E4E9EF',
            borderRadius: '8px',
            fontSize: '12px',
          }}
        />
        <Bar dataKey="cpu" name="CPU" fill="#0F5D6B" radius={[0, 3, 3, 0]} barSize={8} />
        <Bar dataKey="ram" name="RAM" fill="#456B84" radius={[0, 3, 3, 0]} barSize={8} />
        <Bar dataKey="disk" name="Disk" fill="#F59E0B" radius={[0, 3, 3, 0]} barSize={8} />
      </BarChart>
    </ResponsiveContainer>
  )
}
