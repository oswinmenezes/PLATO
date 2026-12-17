import { cn } from '@/lib/utils'

export function PlatoLogo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <span
        aria-hidden="true"
        className={cn('plato-mark size-11 shrink-0', inverted && 'plato-mark-inverted')}
      />
      <span className="text-lg font-semibold tracking-tight">Plato</span>
    </div>
  )
}
