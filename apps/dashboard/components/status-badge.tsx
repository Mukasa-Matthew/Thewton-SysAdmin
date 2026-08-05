import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type StatusBadgeStatus =
  | 'REACHABLE'
  | 'UNREACHABLE'
  | 'FIRING'
  | 'RESOLVED'
  | 'PENDING_APPROVAL'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CRITICAL'
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'HEALTHY'
  | 'RUNNING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ROLLED_BACK'
  | 'OPEN'
  | 'INVESTIGATING'

const STATUS_CONFIG: Record<
  StatusBadgeStatus,
  { label: string; variant: 'success' | 'danger' | 'warning' | 'pending' | 'info' | 'secondary' | 'muted' | 'default' }
> = {
  REACHABLE: { label: 'Reachable', variant: 'success' },
  UNREACHABLE: { label: 'Unreachable', variant: 'danger' },
  FIRING: { label: 'Firing', variant: 'danger' },
  RESOLVED: { label: 'Resolved', variant: 'success' },
  PENDING_APPROVAL: { label: 'Pending approval', variant: 'pending' },
  SUCCEEDED: { label: 'Succeeded', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'danger' },
  CRITICAL: { label: 'Critical', variant: 'danger' },
  HIGH: { label: 'High', variant: 'warning' },
  MEDIUM: { label: 'Medium', variant: 'pending' },
  LOW: { label: 'Low', variant: 'secondary' },
  HEALTHY: { label: 'Healthy', variant: 'success' },
  RUNNING: { label: 'Running', variant: 'info' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  ROLLED_BACK: { label: 'Rolled back', variant: 'muted' },
  OPEN: { label: 'Open', variant: 'warning' },
  INVESTIGATING: { label: 'Investigating', variant: 'info' },
}

interface StatusBadgeProps {
  status: StatusBadgeStatus
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status]

  return (
    <Badge variant={config.variant} className={cn('font-medium', className)}>
      {config.label}
    </Badge>
  )
}
