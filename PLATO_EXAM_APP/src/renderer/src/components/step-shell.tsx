import { Steps } from '@/components/steps'

/**
 * Shared layout for the pre-exam steps: header, body and action bar all sit in
 * the same centred container so their edges line up, and the primary action is
 * always in the bottom-right corner.
 */
const CONTAINER = 'mx-auto w-full max-w-[1360px] px-10'

export function StepShell({
  step,
  title,
  description,
  children,
  footer
}: {
  step: number
  title: string
  description: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b">
        <div className={`${CONTAINER} flex items-center justify-between gap-8 py-5`}>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          </div>
          <Steps current={step} />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={`${CONTAINER} h-full py-8`}>{children}</div>
      </div>
      <div className="shrink-0 border-t bg-background">
        <div className={`${CONTAINER} flex h-[72px] items-center gap-3`}>{footer}</div>
      </div>
    </div>
  )
}

/** Left-aligned status text for the action bar. */
export function FooterStatus({ icon: Icon, children }: { icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="mr-auto flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      {Icon && <Icon className="size-4 shrink-0" />}
      <span className="truncate">{children}</span>
    </div>
  )
}
