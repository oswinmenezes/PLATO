import { CircleCheck, CircleAlert, Loader2, CircleDashed } from 'lucide-react'
import { cn } from '@/lib/utils'

export type RowState = 'ok' | 'issue' | 'pending' | 'idle' | 'warn'

export function StateIcon({ state, className }: { state: RowState; className?: string }) {
  if (state === 'ok') return <CircleCheck className={cn('size-4 text-foreground', className)} />
  if (state === 'issue') return <CircleAlert className={cn('size-4 text-red-600', className)} />
  if (state === 'warn') return <CircleAlert className={cn('size-4 text-foreground', className)} />
  if (state === 'pending') return <Loader2 className={cn('size-4 animate-spin text-muted-foreground', className)} />
  return <CircleDashed className={cn('size-4 text-muted-foreground', className)} />
}

export function StatusRow({
  icon: Icon,
  label,
  value,
  state,
  className
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
  state: RowState
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3 py-2', className)}>
      <div className="grid size-7 shrink-0 place-items-center rounded-md border bg-background">
        <Icon className="size-3.5" />
      </div>
      <span className="text-sm">{label}</span>
      <span
        className={cn(
          'ml-auto truncate text-xs',
          state === 'issue' ? 'font-medium text-red-600' : 'text-muted-foreground'
        )}
      >
        {value}
      </span>
      <StateIcon state={state} />
    </div>
  )
}
