import { cn } from '@/lib/utils'

export function PlatoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="currentColor" />
      {/* pediment, columns and base of a classical portico */}
      <path d="M16 6.5 25 11H7l9-4.5Z" fill="var(--background)" />
      <rect x="9" y="12.5" width="2.2" height="9" rx="0.6" fill="var(--background)" />
      <rect x="13.2" y="12.5" width="2.2" height="9" rx="0.6" fill="var(--background)" />
      <rect x="16.6" y="12.5" width="2.2" height="9" rx="0.6" fill="var(--background)" />
      <rect x="20.8" y="12.5" width="2.2" height="9" rx="0.6" fill="var(--background)" />
      <rect x="7" y="23" width="18" height="2.5" rx="0.8" fill="var(--background)" />
    </svg>
  )
}

export function PlatoLogo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <PlatoMark className={inverted ? 'text-white [--background:#000]' : 'text-foreground'} />
      <span className="text-lg font-semibold tracking-tight">Plato</span>
    </div>
  )
}
