'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { EstateResourcePoint } from '@/lib/mock-data'

interface EstateResourceChartProps {
  data: Array<EstateResourcePoint | { time: string; cpu: number; ram: number; disk: number; network?: number }>
  className?: string
  height?: number
}

export function EstateResourceChart({
  data,
  className,
  height = 320,
}: EstateResourceChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="estateCpuFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0F5D6B" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#0F5D6B" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="estateRamFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#456B84" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#456B84" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="estateDiskFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9EF" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fill: '#64748B', fontSize: 11 }}
            axisLine={{ stroke: '#E4E9EF' }}
            tickLine={false}
            minTickGap={28}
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
            labelFormatter={(label) => `Time ${label}`}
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
            dataKey="cpu"
            name="CPU avg"
            stroke="#0F5D6B"
            fill="url(#estateCpuFill)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="ram"
            name="Memory avg"
            stroke="#456B84"
            fill="url(#estateRamFill)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="disk"
            name="Disk avg"
            stroke="#F59E0B"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="network"
            name="Network util"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
