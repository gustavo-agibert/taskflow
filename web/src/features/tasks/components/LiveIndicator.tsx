import { useLiveStatus } from '@/lib/live-status'
import { cn } from '@/lib/utils'

export function LiveIndicator() {
  const status = useLiveStatus()
  const live = status === 'live'

  return (
    <span
      role="status"
      data-test="live-status"
      data-status={status}
      className="text-muted-foreground hidden items-center gap-1.5 text-xs sm:inline-flex"
    >
      <span
        aria-hidden
        className={cn(
          'size-2 rounded-full',
          live ? 'bg-emerald-500' : 'animate-pulse bg-amber-500',
        )}
      />
      {live ? 'Live' : 'Connecting…'}
    </span>
  )
}
