'use client'

import { cn } from '@/lib/utils'

interface ResourceGaugeProps {
  label: string
  value: number
  unit?: string
  size?: number
  className?: string
  color?: string
}

function ringColor(value: number, override?: string): string {
  if (override) return override
  if (value >= 90) return '#DC2626'
  if (value >= 75) return '#F59E0B'
  return '#0F5D6B'
}

/** Netdata-style circular resource gauge (CPU / RAM / Disk). */
export function ResourceGaugeCard({
  label,
  value,
  unit = '%',
  size = 112,
  className,
  color,
}: ResourceGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value))
  const stroke = 9
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference
  const fill = ringColor(clamped, color)

  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-lg border border-border bg-surface p-4 shadow-sm',
        className,
      )}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E4E9EF"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={fill}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums text-foreground">
            {Math.round(clamped)}
            <span className="text-xs font-medium text-muted-foreground">{unit}</span>
          </span>
        </div>
      </div>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
    </div>
  )
}

export function ResourceGauge(props: ResourceGaugeProps) {
  return <ResourceGaugeCard {...props} />
}
