import { CheckIcon } from 'lucide-react'

import type { AutomationActionStatus } from '@/lib/automation'
import { cn } from '@/lib/utils'

const WORKFLOW_STEPS = [
  { key: 'proposed', label: 'Proposed' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'execute', label: 'Execute' },
  { key: 'succeeded', label: 'Succeeded' },
] as const

function resolveStepIndex(status: AutomationActionStatus): number {
  switch (status) {
    case 'PENDING_APPROVAL':
      return 1
    case 'REJECTED':
      return 1
    case 'APPROVED':
      return 2
    case 'RUNNING':
      return 3
    case 'SUCCEEDED':
      return 4
    case 'FAILED':
      return 3
    case 'ROLLED_BACK':
      return 4
    default:
      return 0
  }
}

interface ApprovalTimelineProps {
  status: AutomationActionStatus
  className?: string
}

export function ApprovalTimeline({ status, className }: ApprovalTimelineProps) {
  const activeIndex = resolveStepIndex(status)
  const isRejected = status === 'REJECTED'
  const isFailed = status === 'FAILED'
  const isRolledBack = status === 'ROLLED_BACK'

  return (
    <div className={cn('space-y-3', className)}>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Approval workflow
      </p>
      <ol className="relative space-y-0">
        {WORKFLOW_STEPS.map((step, index) => {
          const isComplete = index < activeIndex
          const isCurrent = index === activeIndex
          const isLast = index === WORKFLOW_STEPS.length - 1

          let stateLabel: string | null = null
          if (isCurrent) {
            if (isRejected) stateLabel = 'Rejected'
            else if (isFailed) stateLabel = 'Failed'
            else if (isRolledBack) stateLabel = 'Rolled back'
            else if (status === 'RUNNING') stateLabel = 'Running'
            else if (status === 'PENDING_APPROVAL') stateLabel = 'Awaiting approval'
            else if (status === 'APPROVED') stateLabel = 'Ready to execute'
            else if (status === 'SUCCEEDED') stateLabel = 'Completed'
          }

          return (
            <li key={step.key} className="relative flex gap-3 pb-6 last:pb-0">
              {!isLast ? (
                <span
                  className={cn(
                    'absolute top-8 left-[15px] h-[calc(100%-1rem)] w-px',
                    isComplete ? 'bg-primary' : 'bg-border',
                  )}
                />
              ) : null}

              <span
                className={cn(
                  'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold',
                  isComplete && 'border-primary bg-primary text-primary-foreground',
                  isCurrent &&
                    !isRejected &&
                    !isFailed &&
                    'border-primary bg-primary/10 text-primary',
                  isCurrent &&
                    (isRejected || isFailed) &&
                    'border-destructive bg-destructive/10 text-destructive',
                  !isComplete && !isCurrent && 'border-border bg-background text-muted-foreground',
                )}
              >
                {isComplete ? <CheckIcon className="size-4" /> : index + 1}
              </span>

              <div className="min-w-0 pt-0.5">
                <p
                  className={cn(
                    'text-sm font-medium',
                    isCurrent ? 'text-foreground' : isComplete ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </p>
                {stateLabel ? (
                  <p
                    className={cn(
                      'text-xs',
                      isRejected || isFailed ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {stateLabel}
                  </p>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
