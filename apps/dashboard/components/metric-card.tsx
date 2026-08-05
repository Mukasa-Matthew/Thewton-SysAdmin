import type { LucideIcon } from 'lucide-react'
import { TrendingDown, TrendingUp } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface MetricCardProps {
  title: string
  value: string | number
  hint?: string
  trend?: {
    value: number
    label?: string
  }
  icon?: LucideIcon
  accentClassName?: string
  className?: string
}

export function MetricCard({
  title,
  value,
  hint,
  trend,
  icon: Icon,
  accentClassName,
  className,
}: MetricCardProps) {
  const trendPositive = trend !== undefined && trend.value >= 0
  const TrendIcon = trendPositive ? TrendingUp : TrendingDown

  return (
    <Card className={cn('relative overflow-hidden', className)}>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {Icon && (
          <div
            className={cn(
              'rounded-lg bg-primary/10 p-2 text-primary',
              accentClassName,
            )}
          >
            <Icon className="size-4" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className={cn('text-3xl font-semibold tracking-tight', accentClassName)}>
          {value}
        </div>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
        {trend && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            <TrendIcon
              className={cn(
                'size-3.5',
                trendPositive ? 'text-success' : 'text-danger',
              )}
            />
            <span className={cn(trendPositive ? 'text-success' : 'text-danger')}>
              {trendPositive ? '+' : ''}
              {trend.value}%
            </span>
            {trend.label && (
              <span className="text-muted-foreground">{trend.label}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
