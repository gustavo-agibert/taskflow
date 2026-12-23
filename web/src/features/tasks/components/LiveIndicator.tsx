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
      title={live ? 'Live' : 'Connecting…'}
      className="text-muted-foreground inline-flex items-center gap-1.5 text-xs"
    >
      <span
        aria-hidden
        className={cn(
          'size-2 rounded-full',
          live ? 'bg-emerald-500' : 'animate-pulse bg-amber-500',
        )}
      />
      {/* Just the dot on narrow screens; screen readers always get the word. */}
      <span className="sr-only sm:not-sr-only">{live ? 'Live' : 'Connecting…'}</span>
    </span>
  )
}
