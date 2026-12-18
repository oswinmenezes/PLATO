import { useEffect, useState } from 'react'
import { AppWindow, Eye, Loader2, Mic, Monitor, ScanFace, Smartphone, Usb, UserX, Users, Volume2, Keyboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatClock } from '@/lib/format'
import { VIOLATION_COPY, type Incident } from '@/proctor/monitor'
import type { ExternalDevice, ViolationType } from '@shared/types'

export const VIOLATION_ICON: Record<ViolationType, React.ComponentType<{ className?: string }>> = {
  no_face: ScanFace,
  multiple_people: Users,
  phone: Smartphone,
  identity_mismatch: UserX,
  voice: Mic,
  noise: Volume2,
  looking_away: Eye,
  focus_lost: AppWindow,
  multiple_displays: Monitor,
  external_device: Usb,
  blocked_shortcut: Keyboard
}

export function PauseOverlay({
  incidents,
  warningCount,
  devices = [],
  onAcknowledge
}: {
  incidents: Incident[]
  warningCount: number
  /** Devices that must be unplugged, listed while an external-device incident is open. */
  devices?: ExternalDevice[]
  onAcknowledge: (type: ViolationType) => void
}) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])

  const primary = incidents[0]
  const others = incidents.slice(1)
  const copy = VIOLATION_COPY[primary.type]
  const Icon = VIOLATION_ICON[primary.type]
  const pausedSince = Math.min(...incidents.map((i) => i.since))
  // Ack-type incidents (voice, noise, focus) can only be dismissed when every
  // self-resolving condition has also cleared.
  const ackable = incidents.every((i) => i.requiresAck)
  const needsFocus = incidents.some(i => i.type === 'focus_lost')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!needsFocus) return
    let live = true
    const update = async () => {
      const restored = await window.plato.examWindowReady().catch(() => false)
      if (live) setReady(restored)
    }
    void update()
    const timer = setInterval(update, 400)
    return () => { live = false; clearInterval(timer) }
  }, [needsFocus])
  const canResume = incidents.every(i => i.canResume) && (!needsFocus || ready)
  async function resume() {
    if (!canResume || !await window.plato.examWindowReady().catch(() => false)) return
    incidents.forEach(i => onAcknowledge(i.type))
  }

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-background/90 p-8 backdrop-blur-2xl animate-in fade-in-0">
      <div className="w-full max-w-lg rounded-2xl bg-neutral-950 p-8 text-white shadow-2xl ring-1 ring-black/5">
        <div className="flex items-center justify-between text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
          <span className="flex items-center gap-2">
            <span className="size-1.5 animate-pulse rounded-full bg-red-500" />
            Assessment paused
          </span>
          <span className="font-mono tabular">{formatClock(now - pausedSince)}</span>
        </div>

        <div className="mt-7 grid size-14 place-items-center rounded-xl bg-white text-black">
          <Icon className="size-7" />
        </div>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">{copy.title}</h2>
        <p className="mt-2 text-[15px] text-neutral-300">{copy.message}</p>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">{copy.action}</p>

        {devices.length > 0 && incidents.some((i) => i.type === 'external_device') && (
          <ul className="mt-4 space-y-1.5">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center gap-2.5 rounded-lg bg-white/[0.06] px-3 py-2 text-sm">
                <Usb className="size-4 shrink-0 text-neutral-400" />
                <span className="min-w-0 flex-1 truncate text-neutral-100">{d.name}</span>
                <span className="shrink-0 text-xs text-neutral-500">{d.via}</span>
              </li>
            ))}
          </ul>
        )}

        {others.length > 0 && (
          <div className="mt-5 space-y-2">
            <p className="text-[11px] font-medium tracking-wider text-neutral-500 uppercase">Also unresolved</p>
            <div className="flex flex-wrap gap-2">
              {others.map((i) => {
                const I = VIOLATION_ICON[i.type]
                return (
                  <span
                    key={i.type}
                    className="flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-xs text-neutral-200"
                  >
                    <I className="size-3" />
                    {VIOLATION_COPY[i.type].title}
                  </span>
                )
              })}
            </div>
          </div>
        )}

        <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-3 text-xs leading-relaxed text-neutral-400">
          Recorded as warning <span className="font-medium text-white">#{warningCount}</span>. The timer keeps running
          while the assessment is paused.
        </div>

        {ackable ? (
          <Button
            variant="secondary"
            size="lg"
            className="mt-6 w-full"
            disabled={!canResume}
            onClick={() => void resume()}
          >
            {canResume ? (
              'I understand — resume assessment'
            ) : (
              <>
                <Loader2 className="animate-spin" />
                {needsFocus && !ready ? 'Waiting for fullscreen and focus…' : 'Waiting for silence…'}
              </>
            )}
          </Button>
        ) : (
          <div className="mt-6 flex items-center gap-2.5 text-sm text-neutral-300">
            <Loader2 className="size-4 animate-spin" />
            Resumes automatically once resolved
          </div>
        )}
      </div>
    </div>
  )
}
