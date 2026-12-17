import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Lock,
  LogOut,
  PlayCircle,
  Target
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { EXAMS, examWindow, type Exam, type ExamWindow } from '@/data/exams'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Candidate } from './login'
import type { EligibilityResult } from '@shared/types'

/** Re-evaluate which assessments are open this often. */
const TICK_MS = 15_000

function relative(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000))
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h`
  return `${Math.round(h / 24)} days`
}

const time = (ts: number) => new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

type Row = { exam: Exam; window: ExamWindow; eligibility?: EligibilityResult }

export function DashboardScreen({
  candidate,
  onStart,
  onLocked,
  onSignOut
}: {
  candidate: Candidate
  onStart: (exam: Exam) => void
  onLocked: (exam: Exam, eligibility: EligibilityResult) => void
  onSignOut: () => void
}) {
  const [now, setNow] = useState(Date.now())
  const [eligibility, setEligibility] = useState<Record<string, EligibilityResult>>({})
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState<string | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    let alive = true
    void Promise.all(EXAMS.map((e) => window.plato.checkEligibility(e.id, candidate.id).then((r) => [e.id, r] as const)))
      .then((entries) => alive && setEligibility(Object.fromEntries(entries)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [candidate.id])

  const rows: Row[] = EXAMS.map((exam) => ({ exam, window: examWindow(exam, now), eligibility: eligibility[exam.id] }))
  const attempted = (r: Row) => r.eligibility && !r.eligibility.allowed
  const ongoing = rows.filter((r) => r.window === 'ongoing' && !attempted(r)).sort((a, b) => a.exam.closesAt - b.exam.closesAt)
  const upcoming = rows.filter((r) => r.window === 'upcoming' && !attempted(r)).sort((a, b) => a.exam.opensAt - b.exam.opensAt)
  const past = rows.filter((r) => attempted(r) || r.window === 'closed')
  const tampered = Object.values(eligibility).some((e) => e.tampered)

  const start = async (exam: Exam) => {
    setStarting(exam.id)
    try {
      // Check again at the moment of starting: the window or the record may have changed.
      if (examWindow(exam) !== 'ongoing') {
        setNow(Date.now())
        return
      }
      const result = await window.plato.checkEligibility(exam.id, candidate.id)
      if (!result.allowed) onLocked(exam, result)
      else onStart(exam)
    } finally {
      setStarting(null)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-[1200px] space-y-10 px-10 py-10">
        <div className="flex items-end justify-between gap-6">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Welcome back</p>
            <h1 className="text-3xl font-semibold tracking-tight">{candidate.name}</h1>
            <p className="font-mono text-sm text-muted-foreground">{candidate.id}</p>
          </div>
          <Button variant="ghost" onClick={onSignOut}>
            <LogOut />
            Not you? Sign out
          </Button>
        </div>

        {tampered && (
          <Alert variant="destructive">
            <Lock />
            <AlertTitle>Attempt records were modified</AlertTitle>
            <AlertDescription>Assessments cannot be started on this computer. Contact your examiner.</AlertDescription>
          </Alert>
        )}

        <Section
          title="Ongoing"
          hint="Open now. Press Start to run the system and identity checks, then the quiz begins."
          count={ongoing.length}
          empty="No assessment is open right now."
        >
          {ongoing.map((r) => (
            <ExamCard key={r.exam.id} row={r} now={now}>
              <Button
                size="lg"
                className="w-full"
                disabled={loading || tampered || starting !== null}
                onClick={() => void start(r.exam)}
              >
                {starting === r.exam.id || loading ? <Loader2 className="animate-spin" /> : <PlayCircle />}
                Start assessment
                <ArrowRight className="ml-auto" />
              </Button>
            </ExamCard>
          ))}
        </Section>

        <Section title="Upcoming" hint="These open automatically at their scheduled time." count={upcoming.length} empty="Nothing scheduled.">
          {upcoming.map((r) => (
            <ExamCard key={r.exam.id} row={r} now={now}>
              <Button size="lg" variant="outline" className="w-full" disabled>
                <CalendarClock />
                Opens in {relative(r.exam.opensAt - now)}
              </Button>
            </ExamCard>
          ))}
        </Section>

        {past.length > 0 && (
          <Section title="Completed & closed" count={past.length}>
            {past.map((r) => (
              <ExamCard key={r.exam.id} row={r} now={now} muted>
                <Button size="lg" variant="outline" className="w-full" disabled>
                  {attempted(r) ? <CheckCircle2 /> : <Lock />}
                  {attempted(r) ? 'Attempted' : 'Closed'}
                </Button>
              </ExamCard>
            ))}
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({
  title,
  hint,
  count,
  empty,
  children
}: {
  title: string
  hint?: string
  count: number
  empty?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <span className="font-mono text-xs text-muted-foreground">{count}</span>
        {hint && <p className="ml-auto text-sm text-muted-foreground">{hint}</p>}
      </div>
      {count === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{empty}</div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-5">{children}</div>
      )}
    </section>
  )
}

function ExamCard({ row, now, muted, children }: { row: Row; now: number; muted?: boolean; children: React.ReactNode }) {
  const { exam, window: w } = row
  const points = exam.questions.reduce((s, q) => s + q.points, 0)
  const schedule =
    w === 'ongoing'
      ? `Open until ${time(exam.closesAt)} · closes in ${relative(exam.closesAt - now)}`
      : w === 'upcoming'
        ? `Opens ${formatDateTime(exam.opensAt)}`
        : `Closed ${formatDateTime(exam.closesAt)}`
  return (
    <Card className={cn('gap-5', muted && 'opacity-70')}>
      <CardHeader className="gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono">
            {exam.code}
          </Badge>
          {w === 'ongoing' && !muted && (
            <Badge>
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Live
            </Badge>
          )}
        </div>
        <CardTitle className="text-lg tracking-tight">{exam.title}</CardTitle>
        <CardDescription>{exam.subject}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {[
            [Clock, `${exam.durationMin} min`],
            [FileText, `${exam.questions.length} questions`],
            [Target, `${points} pts`]
          ].map(([Icon, label]) => {
            const I = Icon as typeof Clock
            return (
              <div key={label as string} className="flex items-center gap-1.5 text-muted-foreground">
                <I className="size-3.5 shrink-0" />
                <span className="whitespace-nowrap">{label as string}</span>
              </div>
            )
          })}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" />
          {schedule}
        </p>
      </CardContent>
      <CardFooter className="mt-auto">{children}</CardFooter>
    </Card>
  )
}
