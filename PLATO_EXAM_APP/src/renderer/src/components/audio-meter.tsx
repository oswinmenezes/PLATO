import { cn } from '@/lib/utils'
import { meterLevel } from '@/proctor/audio'

const SEGMENTS = 32

/** Segmented level meter with a marker at the noise threshold. */
export function AudioMeter({
  level,
  thresholdDb,
  className
}: {
  level: number
  thresholdDb?: number
  className?: string
}) {
  const lit = Math.round(level * SEGMENTS)
  const threshold = thresholdDb !== undefined ? meterLevel(thresholdDb) : null
  return (
    <div className={cn('relative flex h-2 gap-[2px]', className)}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <div
          key={i}
          className={cn(
            'flex-1 rounded-[1px] transition-colors duration-75',
            i < lit ? (threshold !== null && i / SEGMENTS >= threshold ? 'bg-red-500' : 'bg-foreground') : 'bg-muted'
          )}
        />
      ))}
      {threshold !== null && (
        <div className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/50" style={{ left: `${threshold * 100}%` }} />
      )}
    </div>
  )
}
