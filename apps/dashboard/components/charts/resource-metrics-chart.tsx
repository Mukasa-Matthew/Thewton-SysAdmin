'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export interface MetricSeriesPoint {
  time: string
  cpu?: number
  ram?: number
  disk?: number
  load?: number
}

interface ResourceMetricsChartProps {
  data: MetricSeriesPoint[]
  className?: string
  height?: number
  showLoad?: boolean
}

export function ResourceMetricsChart({
  data,
  className,
  height = 300,
  showLoad = true,
}: ResourceMetricsChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            minTickGap={32}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip
            formatter={(value, name) => [`${Number(value).toFixed(1)}%`, String(name)]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E4E9EF',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend
            verticalAlign="top"
            height={36}
            iconType="circle"
            formatter={(value: string) => (
              <span style={{ color: '#64748B', fontSize: 12 }}>{value}</span>
            )}
          />
          <Line
            type="monotone"
            dataKey="cpu"
            name="CPU"
            stroke="#0F5D6B"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="ram"
            name="Memory"
            stroke="#456B84"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="disk"
            name="Disk"
            stroke="#F59E0B"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {showLoad ? (
            <Line
              type="monotone"
              dataKey="load"
              name="Load (norm.)"
              stroke="#DC2626"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

interface SingleMetricAreaChartProps {
  data: { time: string; value: number }[]
  label: string
  color?: string
  className?: string
  height?: number
  unit?: string
}

export function SingleMetricAreaChart({
  data,
  label,
  color = '#0F5D6B',
  className,
  height = 220,
  unit = '%',
}: SingleMetricAreaChartProps) {
  const gradientId = `metric-area-${label.replace(/\s+/g, '-').toLowerCase()}`

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fill: '#64748B', fontSize: 10 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}${unit === '%' ? '%' : ''}`}
            tick={{ fill: '#64748B', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            formatter={(value) => [`${Number(value).toFixed(1)}${unit}`, label]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E4E9EF',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            name={label}
            stroke={color}
            fill={`url(#${gradientId})`}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
