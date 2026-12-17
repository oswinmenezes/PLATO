import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  CircleAlert,
  Glasses,
  Lightbulb,
  Loader2,
  RotateCcw,
  ScanFace,
  User
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CameraView } from '@/components/camera-view'
import { FooterStatus, StepShell } from '@/components/step-shell'
import { useMonitorState, useProctor } from '@/proctor/context'
import { enrollFace, EnrollmentError, euclidean } from '@/proctor/face'
import type { Candidate } from './login'
import type { Exam } from '@/data/exams'
import type { LockedFace } from '@shared/types'

/** Stricter than the live threshold: blocking someone from re-entry must be a confident match. */
const REENTRY_THRESHOLD = 0.45
/** Seconds between a successful registration and moving on to the assessment. */
const AUTO_ADVANCE_SEC = 3

/** True once `condition` has held continuously for `ms`. */
function useSteady(condition: boolean, ms: number) {
  const [steady, setSteady] = useState(false)
  useEffect(() => {
    if (!condition) {
      setSteady(false)
      return
    }
    const t = setTimeout(() => setSteady(true), ms)
    return () => clearTimeout(t)
  }, [condition, ms])
  return steady
}

const TIPS = [
  [Lightbulb, 'Face a light source', 'Avoid bright windows or lamps behind you.'],
  [Glasses, 'Uncover your face', 'Remove hats, masks and sunglasses.'],
  [User, 'Be alone in view', 'Nobody else may appear in the camera.'],
  [Camera, 'Hold still', 'Look straight at the camera for about two seconds.']
] as const

export function IdentityScreen({
  candidate,
  exam,
  onVerified,
  onDuplicate
}: {
  candidate: Candidate
  exam: Exam
  onVerified: () => void
  onDuplicate: (match: LockedFace) => void
}) {
  const p = useProctor()
  const state = useMonitorState()
  const [phase, setPhase] = useState<'idle' | 'capturing' | 'done'>(p.enrollment ? 'done' : 'idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const capture = async () => {
    if (!p.video) return
    setError(null)
    setProgress(0)
    setPhase('capturing')
    p.setEnrollment(null)
    try {
      const enrollment = await enrollFace(p.video, setProgress)

      // Facial re-entry check: has this face already used up an attempt (under any ID)?
      const locked = await window.plato.getLockedFaces(exam.id)
      const match = locked
        .map((f) => ({ f, d: euclidean(enrollment.descriptor, f.descriptor) }))
        .sort((a, b) => a.d - b.d)[0]
      if (match && match.d <= REENTRY_THRESHOLD) {
        onDuplicate(match.f)
        return
      }

      p.setEnrollment(enrollment)
      setPhase('done')
    } catch (err) {
      setError(err instanceof EnrollmentError ? err.message : 'Face capture failed. Please try again.')
      setPhase('idle')
    }
  }

  const r = state?.readings
  const oneFace = r?.faces === 1
  const faceHint = !r ? 'Starting camera…' : r.faces === 0 ? 'No face detected' : r.faces > 1 ? 'Multiple faces' : 'Face detected'

  // Capture starts by itself once exactly one face has been steady for a moment
  // (a little longer after a failed attempt, so the message can be read).
  const steady = useSteady(phase === 'idle' && oneFace && !!p.video, error ? 4000 : 1500)
  useEffect(() => {
    if (steady) void capture()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steady])

  // After registration, continue to the assessment automatically. Retake cancels it.
  const [countdown, setCountdown] = useState<number | null>(null)
  const verifiedRef = useRef(onVerified)
  verifiedRef.current = onVerified
  useEffect(() => {
    if (phase !== 'done') {
      setCountdown(null)
      return
    }
    let left = AUTO_ADVANCE_SEC
    setCountdown(left)
    const timer = setInterval(() => {
      left -= 1
      if (left > 0) return setCountdown(left)
      clearInterval(timer)
      verifiedRef.current()
    }, 1000)
    return () => clearInterval(timer)
  }, [phase])

  return (
    <StepShell
      step={3}
      title="Identity verification"
      description="Your face is registered now and checked continuously throughout the assessment."
      footer={
        <>
          <FooterStatus icon={phase === 'done' ? CheckCircle2 : error ? CircleAlert : ScanFace}>
            {phase === 'done'
              ? countdown !== null
                ? `Identity registered. Continuing to the assessment in ${countdown} s…`
                : 'Identity registered.'
              : phase === 'capturing'
                ? 'Capturing reference samples. Hold still.'
                : oneFace
                  ? 'Hold still inside the oval. Capture starts automatically.'
                  : 'Make sure exactly one face is visible. Capture starts automatically.'}
          </FooterStatus>
          {phase === 'done' ? (
            <>
              <Button variant="outline" onClick={capture}>
                <RotateCcw />
                Retake
              </Button>
              <Button onClick={onVerified}>
                Continue now
                <ArrowRight />
              </Button>
            </>
          ) : (
            <Button onClick={capture} disabled={phase === 'capturing' || !p.video || !oneFace}>
              {phase === 'capturing' ? <Loader2 className="animate-spin" /> : <ScanFace />}
              {phase === 'capturing' ? 'Capturing…' : 'Capture now'}
            </Button>
          )}
        </>
      }
    >
      <div className="grid h-full min-h-[460px] grid-cols-[minmax(0,1fr)_400px] gap-6">
        <Card className="min-h-0 gap-0 overflow-hidden py-0">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium">Face capture</p>
              <p className="text-xs text-muted-foreground">Keep your whole face inside the oval.</p>
            </div>
            <Badge variant={oneFace ? 'default' : 'outline'}>
              <ScanFace />
              {phase === 'capturing' ? 'Hold still…' : faceHint}
            </Badge>
          </div>
          <div className="min-h-0 flex-1 bg-muted/40 p-4">
            <CameraView stream={p.stream} guide={phase !== 'done'} faces={phase === 'done' ? r?.faceBoxes : []} fit />
          </div>
          <div className="space-y-2 border-t px-6 py-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Capture progress</span>
              <span className="font-mono text-muted-foreground tabular">
                {phase === 'done' ? '100' : Math.round(progress * 100)}%
              </span>
            </div>
            <Progress value={phase === 'done' ? 100 : progress * 100} className="h-1" />
          </div>
        </Card>

        <Card className="min-h-0 gap-0 py-0">
          <CardHeader className="gap-1 border-b px-6 py-4 [.border-b]:pb-4">
            <CardTitle>{phase === 'done' ? 'Identity registered' : 'Before you capture'}</CardTitle>
            <CardDescription>
              {phase === 'done'
                ? 'This reference is compared with the live camera every 1.5 seconds.'
                : 'Follow these steps for a reliable match.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {phase === 'done' && p.enrollment ? (
              <div className="space-y-4">
                <img
                  src={p.enrollment.photo}
                  alt="Registered reference"
                  className="aspect-[4/3] w-full rounded-lg border object-cover"
                />
                <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Candidate</dt>
                  <dd className="truncate font-medium">{candidate.name}</dd>
                  <dt className="text-muted-foreground">Candidate ID</dt>
                  <dd className="font-mono">{candidate.id}</dd>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <Badge>
                      <CheckCircle2 />
                      Verified
                    </Badge>
                  </dd>
                </dl>
                <Button size="lg" className="w-full" onClick={onVerified}>
                  Begin assessment
                  {countdown !== null && <span className="font-mono opacity-70">({countdown})</span>}
                  <ArrowRight />
                </Button>
              </div>
            ) : (
              <ol className="space-y-4">
                {TIPS.map(([Icon, title, desc], i) => (
                  <li key={title} className="flex gap-3">
                    <div className="grid size-8 shrink-0 place-items-center rounded-md border">
                      <Icon className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        <span className="mr-1.5 font-mono text-xs text-muted-foreground">{i + 1}</span>
                        {title}
                      </p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {error && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertTitle>Capture failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>
    </StepShell>
  )
}
