import { LockKeyhole, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { PlatoLogo } from '@/components/brand'

export function TopBar({
  title,
  subtitle,
  children,
  onExit,
  exitLock
}: {
  title?: string
  subtitle?: string
  children?: React.ReactNode
  onExit: () => void
  exitLock?: string
}) {
  return (
    <header className="relative z-40 grid min-h-[72px] shrink-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b bg-background px-5 py-3 xl:px-8">
      <div className="flex min-w-0 items-center gap-4">
        <PlatoLogo className="shrink-0" />
        {title && (
          <>
            <Separator orientation="vertical" className="h-7!" />
            <div className="min-w-0">
              <p title={title} className="truncate text-sm font-semibold">
                {title}
              </p>
              {subtitle && (
                <p title={subtitle} className="truncate text-xs text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-2.5">{children}</div>
      <span title={exitLock} className="flex items-center">
        <Button
          type="button"
          disabled={!!exitLock}
          aria-label={exitLock ? `Exit locked. ${exitLock}` : 'Exit'}
          onClick={onExit}
          className="h-10 min-w-24 rounded-lg bg-red-700 font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:ring-red-400 disabled:bg-slate-200 disabled:text-slate-700 disabled:opacity-100"
        >
          {exitLock ? <LockKeyhole /> : <LogOut />}
          {exitLock ? 'Exit locked' : 'Exit'}
        </Button>
      </span>
    </header>
  )
}
