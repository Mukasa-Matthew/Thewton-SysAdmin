'use client'

import { Area, AreaChart, ResponsiveContainer } from 'recharts'

import type { ResourceTrendPoint } from '@/lib/mock-data'

interface SparklineProps {
  data: ResourceTrendPoint[]
  color?: string
  className?: string
  height?: number
}

export function Sparkline({
  data,
  color = '#0F5D6B',
  className,
  height = 48,
}: SparklineProps) {
  const gradientId = `sparkline-${color.replace('#', '')}`

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            fill={`url(#${gradientId})`}
            strokeWidth={1.5}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
