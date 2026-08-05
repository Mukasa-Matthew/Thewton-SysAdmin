'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import type { AlertSeveritySlice } from '@/lib/mock-data'

interface AlertsSeverityPieProps {
  data?: AlertSeveritySlice[]
  className?: string
}

export function AlertsSeverityPie({ data = [], className }: AlertsSeverityPieProps) {
  const total = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="severity"
            cx="50%"
            cy="50%"
            innerRadius={62}
            outerRadius={92}
            paddingAngle={2}
            stroke="#FFFFFF"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.severity} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, name) => [`${String(value)} alerts`, String(name)]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E4E9EF',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
        {data.map((item) => (
          <div key={item.severity} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: item.fill }}
            />
            <span>{item.severity}</span>
            <span className="font-medium text-foreground">{item.count}</span>
          </div>
        ))}
        <div className="w-full text-center text-xs text-muted-foreground">
          {total} total alerts
        </div>
      </div>
    </div>
  )
}
