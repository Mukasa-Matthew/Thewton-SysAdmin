import { cn } from '@/lib/utils'

interface ThewtonMarkProps {
  className?: string
  size?: number
}

/** Hexagonal shield with a stylised T — brand mark for Thewton. */
export function ThewtonMark({ className, size = 32 }: ThewtonMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0 text-primary', className)}
      aria-hidden
    >
      <path
        d="M20 2.5L35.5 11.25V28.75L20 37.5L4.5 28.75V11.25L20 2.5Z"
        fill="currentColor"
      />
      <path d="M13 14h14v3.2h-5.2V28h-3.6V17.2H13V14Z" fill="#FFFFFF" />
    </svg>
  )
}
