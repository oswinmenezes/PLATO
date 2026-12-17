import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Camera,
  CircleAlert,
  CircleCheck,
  Cpu,
  Expand,
  Loader2,
  Mic,
  Monitor,
  RotateCcw,
  ScanFace,
  Smartphone,
  Usb,
  Users,
  Volume2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CameraView } from '@/components/camera-view'
import { AudioMeter } from '@/components/audio-meter'
import { StatusRow, type RowState } from '@/components/status-row'
import { FooterStatus, StepShell } from '@/components/step-shell'
import { useMonitorState, useProctor } from '@/proctor/context'
import { soundLimitDb } from '@/proctor/audio'
import type { ProctoringConfig } from '@/data/exams'
import type { EnvironmentInfo } from '@shared/types'

/** The room must be comfortably quieter than the sound limit to start. */
const QUIET_MARGIN_DB = 6
/** Seconds between every check passing and moving on automatically. */
const AUTO_ADVANCE_SEC = 3

export function SystemCheckScreen({
  env,
  config,
  onContinue
}: {
  env: EnvironmentInfo
  config: ProctoringConfig
  onContinue: () => void
}) {
  const p = useProctor()
  const state = useMonitorState()
  const [calibrating, setCalibrating] = useState(false)
  const [calibError, setCalibError] = useState<string | null>(null)
  const [displays, setDisplays] = useState(env.displays)
  const [fullScreen, setFullScreen] = useState<boolean | null>(env.windowed ? true : null)

  useEffect(() => {
    void p.requestDevices()
    void p.loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => window.plato.onDisplaysChanged(setDisplays), [])

  useEffect(() => {
    if (env.windowed) return
    void window.plato.isFullScreen().then(setFullScreen)
    return window.plato.onFullScreenChanged(setFullScreen)
  }, [env.windowed])

  const r = state?.readings
  const live = !!state
  const multiDisplayStrict = env.packaged
  const limitDb = soundLimitDb(config)
  const maxFloor = limitDb - QUIET_MARGIN_DB

  const runCalibration = async () => {
    setCalibError(null)
    setCalibrating(true)
    try {
      const floor = await p.calibrate()
      if (floor > maxFloor) {
        setCalibError(
          `Your room measures ${Math.round(floor)} dB; it must be below ${maxFloor} dB. Move somewhere quieter and recheck.`
        )
      }
    } finally {
      setCalibrating(false)
    }
  }

  // Measure the room automatically once the microphone is live.
  useEffect(() => {
    if (p.microphone === 'ready' && p.noiseFloor === null && !calibrating) void runCalibration()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.microphone])

  const device = (s: typeof p.camera): RowState => (s === 'ready' ? 'ok' : s === 'error' ? 'issue' : 'pending')
  const deviceText = (s: typeof p.camera) =>
    s === 'ready' ? 'Connected' : s === 'error' ? 'Unavailable' : 'Requesting access'
  const alone = !!r && r.faces <= 1 && r.persons <= 1
  const blocked = r?.blockedDevices ?? []
  const allowedDevices = (r?.devices.length ?? 0) - blocked.length

  const checks: { icon: typeof Camera; label: string; value: string; state: RowState }[] = [
    { icon: Camera, label: 'Camera', value: deviceText(p.camera), state: device(p.camera) },
    { icon: Mic, label: 'Microphone', value: deviceText(p.microphone), state: device(p.microphone) },
    {
      icon: Cpu,
      label: 'Proctoring engine',
      value:
        p.models === 'ready'
          ? `Ready · ${p.backend === 'webgl' ? 'GPU' : 'CPU'}`
          : p.models === 'error'
            ? 'Failed to load'
            : p.modelProgress.label,
      state: device(p.models)
    },
    {
      icon: Monitor,
      label: 'Single display',
      value: displays === 1 ? '1 display' : `${displays} displays`,
      state: displays === 1 ? 'ok' : multiDisplayStrict ? 'issue' : 'warn'
    },
    {
      icon: Expand,
      label: 'Full-screen mode',
      value: env.windowed ? 'Windowed (development)' : fullScreen === null ? 'Checking…' : fullScreen ? 'Active' : 'Not full screen',
      state: env.windowed ? 'warn' : fullScreen === null ? 'pending' : fullScreen ? 'ok' : 'issue'
    },
    {
      icon: Usb,
      label: 'External devices',
      value: !live
        ? 'Waiting'
        : !r!.devicesSupported
          ? 'Not checked on this system'
          : blocked.length
            ? `${blocked.length} to disconnect`
            : allowedDevices
              ? `None · ${allowedDevices} allowed`
              : 'None',
      state: !live ? 'idle' : !r!.devicesSupported ? 'warn' : blocked.length ? 'issue' : 'ok'
    },
    {
      icon: ScanFace,
      label: 'Face visible',
      value: !live ? 'Waiting' : r!.faces === 1 ? 'Detected' : r!.faces === 0 ? 'Not in frame' : `${r!.faces} faces`,
      state: !live ? 'idle' : r!.faces === 1 ? 'ok' : 'issue'
    },
    {
      icon: Users,
      label: 'Alone in the room',
      value: !live ? 'Waiting' : alone ? 'Only you' : 'Someone else visible',
      state: !live ? 'idle' : alone ? 'ok' : 'issue'
    },
    {
      icon: Smartphone,
      label: 'No phone in view',
      value: !live ? 'Waiting' : r!.phones.length ? 'Phone detected' : 'Clear',
      state: !live ? 'idle' : r!.phones.length ? 'issue' : 'ok'
    },
    {
      icon: Volume2,
      label: 'Quiet room',
      value: calibrating ? 'Measuring…' : p.noiseFloor === null ? 'Not measured' : `${Math.round(p.noiseFloor)} dB ambient`,
      state: calibrating ? 'pending' : p.noiseFloor === null ? 'idle' : calibError ? 'issue' : 'ok'
    }
  ]

  const passed = checks.filter((c) => c.state === 'ok' || c.state === 'warn').length
  const allOk = passed === checks.length
  const error = p.deviceError || p.modelError || calibError

  // Once everything is green, move on by itself after a short countdown. Any check failing
  // in the meantime cancels it.
  const ready = allOk && !calibrating
  const [countdown, setCountdown] = useState<number | null>(null)
  const continueRef = useRef(onContinue)
  continueRef.current = onContinue
  useEffect(() => {
    if (!ready) {
      setCountdown(null)
      return
    }
    let left = AUTO_ADVANCE_SEC
    setCountdown(left)
    const timer = setInterval(() => {
      left -= 1
      if (left > 0) return setCountdown(left)
      clearInterval(timer)
      continueRef.current()
    }, 1000)
    return () => clearInterval(timer)
  }, [ready])

  return (
    <StepShell
      step={1}
      title="System check"
      description="We verify your equipment and surroundings before you begin."
      footer={
        <>
          <FooterStatus icon={allOk ? CircleCheck : error ? CircleAlert : Loader2}>
            {allOk
              ? countdown !== null
                ? `All checks passed. Continuing in ${countdown} s…`
                : 'All checks passed. You can continue.'
              : error
                ? 'Resolve the highlighted issues, then recheck.'
                : `${passed} of ${checks.length} checks passed…`}
          </FooterStatus>
          <Button
            variant="outline"
            onClick={() => {
              if (p.camera === 'error' || p.microphone === 'error') void p.requestDevices()
              if (p.models === 'error') void p.loadAll()
              if (p.microphone === 'ready') void runCalibration()
              if (!env.windowed) void window.plato.isFullScreen().then(setFullScreen)
            }}
            disabled={calibrating}
          >
            <RotateCcw />
            Recheck
          </Button>
          <Button disabled={!ready} onClick={onContinue}>
            {countdown !== null ? 'Continue now' : 'Continue'}
            <ArrowRight />
          </Button>
        </>
      }
    >
      <div className="grid h-full min-h-[460px] grid-cols-[minmax(0,1fr)_400px] gap-6">
        {/* Camera + microphone */}
        <Card className="min-h-0 gap-0 overflow-hidden py-0">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium">Camera preview</p>
              <p className="text-xs text-muted-foreground">Sit centred, face the screen, keep your hands visible.</p>
            </div>
            {r && (
              <Badge variant="outline">
                <ScanFace />
                {r.faces === 1 ? 'Face detected' : r.faces === 0 ? 'No face' : `${r.faces} faces`}
              </Badge>
            )}
          </div>
          <div className="min-h-0 flex-1 bg-muted/40 p-4">
            <CameraView
              stream={p.stream}
              faces={r?.faceBoxes}
              phones={r?.phones}
              people={r && r.persons >= 2 ? r.people : []}
              fit
            />
          </div>
          <div className="space-y-2.5 border-t px-6 py-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <Mic className="size-3.5" />
                Microphone level
              </span>
              <span className="font-mono text-muted-foreground tabular">
                {r ? `${Math.round(r.audio.db)} dB` : '—'} · limit {limitDb} dB
              </span>
            </div>
            <AudioMeter level={r?.audio.level ?? 0} thresholdDb={limitDb} />
          </div>
        </Card>

        {/* Checklist */}
        <Card className="min-h-0 gap-0 py-0">
          <CardHeader className="gap-1 border-b px-6 py-4 [.border-b]:pb-4">
            <div className="flex items-center justify-between">
              <CardTitle>Readiness</CardTitle>
              <span className="font-mono text-xs text-muted-foreground tabular">
                {passed}/{checks.length}
              </span>
            </div>
            <CardDescription>All checks must pass to continue.</CardDescription>
            <Progress value={(passed / checks.length) * 100} className="mt-2 h-1" />
          </CardHeader>
          <div className="min-h-0 flex-1 divide-y overflow-y-auto px-6">
            {checks.map((c) => (
              <StatusRow key={c.label} icon={c.icon} label={c.label} value={c.value} state={c.state} className="py-2.5" />
            ))}
          </div>
          {(error || p.models === 'pending' || displays > 1 || blocked.length > 0 || fullScreen === false) && (
            <div className="space-y-3 border-t px-6 py-4">
              {p.models === 'pending' && (
                <div className="space-y-1.5">
                  <Progress value={p.modelProgress.pct} className="h-1" />
                  <p className="text-xs text-muted-foreground">Loading on-device AI models · {p.modelProgress.pct}%</p>
                </div>
              )}
              {error && (
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertTitle>Action needed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {blocked.length > 0 && (
                <Alert variant="destructive">
                  <Usb />
                  <AlertTitle>Disconnect these devices</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 space-y-0.5">
                      {blocked.map((d) => (
                        <li key={d.id}>
                          {d.name} <span className="opacity-70">· {d.via}</span>
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              {fullScreen === false && (
                <Alert variant="destructive">
                  <Expand />
                  <AlertTitle>Plato is not in full screen</AlertTitle>
                  <AlertDescription>
                    Your desktop did not allow full-screen mode. Close other full-screen apps, then press Recheck.
                  </AlertDescription>
                </Alert>
              )}
              {displays > 1 && (
                <Alert>
                  <Monitor />
                  <AlertTitle>Multiple displays detected</AlertTitle>
                  <AlertDescription>
                    {multiDisplayStrict
                      ? 'Disconnect all external displays before starting.'
                      : 'Allowed in this development build. Installed builds require a single display.'}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </Card>
      </div>
    </StepShell>
  )
}
