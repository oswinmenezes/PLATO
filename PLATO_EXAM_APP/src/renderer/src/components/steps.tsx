import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export const FLOW_STEPS = ['Select', 'System check', 'Identity', 'Rules', 'Assessment'] as const

export function Steps({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 text-xs">
      {FLOW_STEPS.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                'grid size-5 place-items-center rounded-full border text-[10px] font-medium',
                done && 'border-foreground bg-foreground text-background',
                active && 'border-foreground text-foreground',
                !done && !active && 'text-muted-foreground'
              )}
            >
              {done ? <Check className="size-3" /> : i + 1}
            </span>
            <span className={cn(active ? 'font-medium text-foreground' : 'text-muted-foreground')}>{label}</span>
            {i < FLOW_STEPS.length - 1 && <span className="h-px w-6 bg-border" />}
          </li>
        )
      })}
    </ol>
  )
}
