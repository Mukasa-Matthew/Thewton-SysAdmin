'use client'

import { useSmoothNumber } from '@/hooks/use-live-metrics'
import { cn } from '@/lib/utils'

interface ResourceGaugeProps {
  label: string
  value: number
  unit?: string
  size?: number
  className?: string
  color?: string
  /** Show a pulsing live indicator (Netdata-style). */
  live?: boolean
}

function ringColor(value: number, override?: string): string {
  if (override) return override
  if (value >= 90) return '#DC2626'
  if (value >= 75) return '#F59E0B'
  return '#0F5D6B'
}

/** Netdata-style circular resource gauge with smooth real-time motion. */
export function ResourceGaugeCard({
  label,
  value,
  unit = '%',
  size = 112,
  className,
  color,
  live = true,
}: ResourceGaugeProps) {
  const smooth = useSmoothNumber(value, 0.22)
  const clamped = Math.max(0, Math.min(100, smooth))
  const stroke = 9
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference
  const fill = ringColor(clamped, color)
  const shown = Math.round(clamped * 10) / 10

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
            style={{ transition: 'stroke 400ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums text-foreground">
            {shown.toFixed(shown % 1 === 0 ? 0 : 1)}
            <span className="text-xs font-medium text-muted-foreground">{unit}</span>
          </span>
          {live ? (
            <span className="mt-0.5 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-success">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex size-1.5 rounded-full bg-success" />
              </span>
              Live
            </span>
          ) : null}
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
