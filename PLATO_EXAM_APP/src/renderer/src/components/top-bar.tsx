import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { PlatoLogo } from '@/components/brand'

export function TopBar({
  title,
  subtitle,
  children,
  onExit
}: {
  title?: string
  subtitle?: string
  children?: React.ReactNode
  onExit: () => void
}) {
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center gap-4 border-b bg-background px-6">
      <PlatoLogo />
      {title && (
        <>
          <Separator orientation="vertical" className="h-6!" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-medium">{title}</p>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </>
      )}
      <div className="ml-auto flex items-center gap-3">
        {children}
        <Button
          variant="outline"
          onClick={onExit}
          className="border-red-200 font-medium text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut />
          Exit
        </Button>
      </div>
    </header>
  )
}
