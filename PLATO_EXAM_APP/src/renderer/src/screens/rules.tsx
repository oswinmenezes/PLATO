import { useState } from 'react'
import {
  AppWindow,
  ArrowRight,
  Clock,
  FileText,
  Loader2,
  Lock,
  Mic,
  ScanFace,
  Smartphone,
  Target,
  UserCheck,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { FooterStatus, StepShell } from '@/components/step-shell'
import type { Exam } from '@/data/exams'

const MONITORED = [
  [ScanFace, 'Face presence', 'Stay in frame at all times'],
  [UserCheck, 'Identity', 'Compared to your check-in photo'],
  [Users, 'Other people', 'Anyone else in view pauses the exam'],
  [Smartphone, 'Phones & devices', 'Visible devices pause the exam'],
  [Mic, 'Voice & noise', 'Sound above the limit pauses the exam'],
  [AppWindow, 'Window focus', 'Leaving the window is recorded']
] as const

export function RulesScreen({ exam, onStart }: { exam: Exam; onStart: () => Promise<string | null> }) {
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const points = exam.questions.reduce((s, q) => s + q.points, 0)

  const start = async () => {
    setBusy(true)
    setError(null)
    const err = await onStart()
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <StepShell
      step={1}
      title="Before you begin"
      description="Read the rules carefully. They are enforced automatically."
      footer={
        <>
          <FooterStatus icon={Clock}>
            {exam.remote
              ? `Closes ${new Date(exam.closesAt).toLocaleString()} even if paused.`
              : `The ${exam.durationMin}-minute timer starts after verification.`}
          </FooterStatus>
          <Button size="lg" disabled={!agreed || busy} onClick={start}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            Check my system
            {!busy && <ArrowRight />}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-6">
        <div className="space-y-6">
          <Card className="gap-5">
            <CardHeader>
              <CardDescription>{exam.subject}</CardDescription>
              {exam.remote && (
                <p className="text-sm">
                  {new Date(exam.opensAt).toLocaleString()} – {new Date(exam.closesAt).toLocaleString()}
                </p>
              )}
              <CardTitle className="text-2xl tracking-tight">{exam.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {[
                [Clock, `${exam.durationMin} min`, exam.remote ? 'Test window' : 'Duration'],
                [FileText, `${exam.remote?.count ?? exam.questions.length}`, 'Questions'],
                [Target, `${exam.remote?.count ?? points}`, 'Total points']
              ].map(([Icon, value, label]) => {
                const I = Icon as typeof Clock
                return (
                  <div key={label as string} className="flex items-center gap-3 rounded-lg border p-4">
                    <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted">
                      <I className="size-4" />
                    </div>
                    <div>
                      <p className="text-lg leading-tight font-semibold tabular">{value as string}</p>
                      <p className="text-xs text-muted-foreground">{label as string}</p>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-6">
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>Assessment rules</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  {exam.instructions.map((rule, i) => (
                    <li key={i} className="flex gap-3 whitespace-pre-line wrap-anywhere text-sm">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[10px]">
                        {i + 1}
                      </span>
                      <span className="text-muted-foreground">{rule}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card className="gap-4">
              <CardHeader>
                <CardTitle>What Plato monitors</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {MONITORED.map(([Icon, title, desc]) => (
                    <li key={title} className="flex items-center gap-3">
                      <div className="grid size-8 shrink-0 place-items-center rounded-md bg-foreground text-background">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{title}</p>
                        <p className="truncate text-xs text-muted-foreground">{desc}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="sticky top-0 gap-5">
          <CardHeader>
            <CardTitle>Monitoring consent</CardTitle>
            <CardDescription>After system checks, successful face verification starts your attempt.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <Lock />
              <AlertTitle>One attempt only</AlertTitle>
              <AlertDescription>
                Once started, exiting Plato ends your attempt. You will not be able to rejoin.
              </AlertDescription>
            </Alert>
            <Label
              htmlFor="agree"
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm leading-snug font-normal has-data-[state=checked]:border-foreground"
            >
              <Checkbox id="agree" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
              I have read the rules and agree to be monitored by camera and microphone during this assessment.
            </Label>
            {error && (
              <Alert variant="destructive">
                <AlertTitle>Unable to start</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button size="lg" className="w-full" disabled={!agreed || busy} onClick={start}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              Continue to system check
              {!busy && <ArrowRight />}
            </Button>
          </CardContent>
        </Card>
      </div>
    </StepShell>
  )
}
