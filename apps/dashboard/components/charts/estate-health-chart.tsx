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

import type { EstateHealthPoint } from '@/lib/mock-data'

interface EstateHealthChartProps {
  data?: EstateHealthPoint[]
  className?: string
}

export function EstateHealthChart({ data = [], className }: EstateHealthChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="reachableGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="unreachableGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#DC2626" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="hour"
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            interval={3}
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
          <Legend
            verticalAlign="top"
            height={36}
            iconType="circle"
            formatter={(value: string) => (
              <span style={{ color: '#64748B', fontSize: 12 }}>{value}</span>
            )}
          />
          <Area
            type="monotone"
            dataKey="reachable"
            name="Reachable"
            stroke="#16A34A"
            fill="url(#reachableGradient)"
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="unreachable"
            name="Unreachable"
            stroke="#DC2626"
            strokeWidth={2}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function EstateHealthLineChart({ data = [], className }: EstateHealthChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="hour"
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            interval={3}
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
          <Legend verticalAlign="top" height={36} iconType="circle" />
          <Line
            type="monotone"
            dataKey="reachable"
            name="Reachable"
            stroke="#16A34A"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="unreachable"
            name="Unreachable"
            stroke="#DC2626"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
