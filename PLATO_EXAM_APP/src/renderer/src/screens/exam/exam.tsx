import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronRight,
  Clock,
  DoorOpen,
  Eye,
  ListChecks,
  Send,
  ShieldAlert
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { TopBar } from '@/components/top-bar'
import { cn } from '@/lib/utils'
import { formatClock } from '@/lib/format'
import { scoreAnswer, type Exam, type Question } from '@/data/exams'
import { useMonitorState, useProctor } from '@/proctor/context'
import { VIOLATION_COPY } from '@/proctor/monitor'
import type { ExamResult, SessionStatus } from '@shared/types'
import type { Candidate } from '../login'
import { PauseOverlay } from './pause-overlay'
import { soundLimitDb } from '@/proctor/audio'
import { ProctorPanel } from './proctor-panel'

type Value = string | string[] | null
export type FinalStatus = Exclude<SessionStatus, 'in_progress'>
export type Finalize = (
  status: FinalStatus,
  reason?: string
) => Promise<{ result: ExamResult; resultPath?: string } | null>

function choices(answers: Record<string, Value>) {
  return Object.fromEntries(
    Object.entries(answers).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  )
}

const LETTERS = 'ABCDEFGHIJ'
/** Question body and its action bar share one column so their edges line up. */
const COLUMN = 'mx-auto w-full max-w-4xl px-10'
const TYPE_LABEL = { single: 'Single choice', multiple: 'Multiple choice', text: 'Short answer' } as const

const isAnswered = (v: Value | undefined) =>
  v !== null && v !== undefined && (Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0)

// ---------------------------------------------------------------------------

function Countdown({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  const left = deadline - now
  const expired = left <= 0
  useEffect(() => {
    if (expired) onExpire()
  }, [expired, onExpire])
  const low = left < 5 * 60_000
  return (
    <div
      className={cn(
        'flex h-10 items-center gap-2 rounded-md border px-3 font-mono text-sm font-medium tabular transition-colors',
        low && 'border-foreground bg-foreground text-background'
      )}
    >
      <Clock className="size-3.5" />
      {formatClock(left)}
    </div>
  )
}

type Status = 'answered' | 'review' | 'answered-review' | 'unanswered'
const statusOf = (answered: boolean, marked: boolean): Status =>
  marked ? (answered ? 'answered-review' : 'review') : answered ? 'answered' : 'unanswered'

const STATUS_LABEL: Record<Status, string> = {
  answered: 'Answered',
  review: 'Marked for review',
  'answered-review': 'Answered · marked for review',
  unanswered: 'Not answered'
}

/** Square tile used in the navigator and its legend. */
function StatusTile({
  status,
  className,
  children
}: {
  status: Status
  className?: string
  children?: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'relative grid place-items-center rounded-md border font-medium tabular',
        status === 'answered' && 'border-foreground bg-foreground text-background',
        status === 'review' && 'border-violet-500 bg-violet-50 text-violet-700',
        status === 'answered-review' && 'border-violet-600 bg-violet-600 text-white',
        className
      )}
    >
      {children}
      {status === 'answered-review' && (
        <span className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-background bg-emerald-500" />
      )}
    </span>
  )
}

const Navigator = memo(function Navigator({
  questions,
  current,
  reviewing,
  answers,
  flagged,
  onJump,
  onReview,
  onLeave
}: {
  questions: Question[]
  current: number
  reviewing: boolean
  answers: Record<string, Value>
  flagged: Record<string, boolean>
  onJump: (i: number) => void
  onReview: () => void
  onLeave?: () => void
}) {
  const statuses = questions.map((q) => statusOf(isAnswered(answers[q.id]), !!flagged[q.id]))
  const count = (...s: Status[]) => statuses.filter((x) => s.includes(x)).length
  const answered = count('answered', 'answered-review')
  return (
    <aside className="flex min-h-0 flex-col border-r">
      <div className="space-y-3 p-5">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Progress</p>
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-semibold tabular">
            {answered}
            <span className="text-base text-muted-foreground">/{questions.length}</span>
          </span>
          <span className="text-xs text-muted-foreground">answered</span>
        </div>
        <Progress value={(answered / questions.length) * 100} />
      </div>
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-5">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Questions</p>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => onJump(i)}
                aria-label={`Question ${i + 1}, ${STATUS_LABEL[statuses[i]]}`}
                className={cn(
                  'rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  !reviewing && i === current && 'ring-2 ring-foreground ring-offset-2 ring-offset-background'
                )}
              >
                <StatusTile
                  status={statuses[i]}
                  className={cn('aspect-square w-full text-xs', statuses[i] === 'unanswered' && 'hover:bg-accent')}
                >
                  {i + 1}
                </StatusTile>
              </button>
            ))}
          </div>
          <Separator />
          <ul className="space-y-2.5 text-xs text-muted-foreground">
            {(
              [
                ['answered', count('answered')],
                ['unanswered', count('unanswered')],
                ['review', count('review')],
                ['answered-review', count('answered-review')]
              ] as const
            ).map(([s, n]) => (
              <li key={s} className="flex items-center gap-2.5">
                <StatusTile status={s} className="size-3.5 shrink-0 rounded-[3px]" />
                <span className="min-w-0 flex-1 leading-snug">{STATUS_LABEL[s]}</span>
                <span className="font-mono tabular">{n}</span>
              </li>
            ))}
          </ul>
        </div>
      </ScrollArea>
      <div className="shrink-0 space-y-2 border-t p-4">
        <Button className="w-full" variant={reviewing ? 'secondary' : 'default'} onClick={onReview}>
          <ListChecks />
          Review &amp; submit
        </Button>
        {onLeave && (
          <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onLeave}>
            <DoorOpen />
            Leave exam
          </Button>
        )}
      </div>
    </aside>
  )
})

/** Summary of every question before submitting. */
const ReviewView = memo(function ReviewView({
  questions,
  answers,
  flagged,
  onOpen
}: {
  questions: Question[]
  answers: Record<string, Value>
  flagged: Record<string, boolean>
  onOpen: (i: number) => void
}) {
  const [filter, setFilter] = useState<'all' | 'unanswered' | 'review'>('all')
  const rows = questions
    .map((q, i) => ({ q, i, status: statusOf(isAnswered(answers[q.id]), !!flagged[q.id]) }))
    .filter(
      (r) =>
        filter === 'all' ||
        (filter === 'unanswered' && (r.status === 'unanswered' || r.status === 'review')) ||
        (filter === 'review' && (r.status === 'review' || r.status === 'answered-review'))
    )
  const answered = questions.filter((q) => isAnswered(answers[q.id])).length
  const marked = questions.filter((q) => flagged[q.id]).length
  const tabs = [
    ['all', 'All', questions.length],
    ['unanswered', 'Not answered', questions.length - answered],
    ['review', 'Marked for review', marked]
  ] as const

  return (
    <div className={cn(COLUMN, 'py-10')}>
      <h2 className="text-xl font-medium tracking-tight">Review your answers</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {answered} of {questions.length} answered{marked ? ` · ${marked} marked for review` : ''}. Open any question to
        change it, then submit when you are ready.
      </p>

      <div className="mt-6 inline-flex rounded-lg border p-1">
        {tabs.map(([key, label, n]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={cn(
              'flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors',
              filter === key ? 'bg-foreground text-background' : 'hover:text-foreground'
            )}
          >
            {label}
            <span className="font-mono text-xs tabular opacity-70">{n}</span>
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y rounded-lg border">
        {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing here.</li>}
        {rows.map(({ q, i, status }) => (
          <li key={q.id}>
            <button
              onClick={() => onOpen(i)}
              className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-accent/60"
            >
              <StatusTile status={status} className="size-8 shrink-0 text-xs">
                {i + 1}
              </StatusTile>
              <span className="min-w-0 flex-1 truncate text-sm">{q.prompt}</span>
              <span
                className={cn(
                  'shrink-0 text-xs',
                  status === 'unanswered' && 'text-muted-foreground',
                  (status === 'review' || status === 'answered-review') && 'font-medium text-violet-700'
                )}
              >
                {STATUS_LABEL[status]}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
})

const QuestionView = memo(function QuestionView({
  question,
  index,
  total,
  value,
  onChange,
  onToggle
}: {
  question: Question
  index: number
  total: number
  value: Value
  onChange: (id: string, v: Value) => void
  onToggle: (id: string, option: string, on: boolean) => void
}) {
  const q = question
  return (
    <div className={cn(COLUMN, 'py-10')}>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">
          Question {index + 1} <span className="text-muted-foreground">of {total}</span>
        </span>
        <Badge variant="outline">{TYPE_LABEL[q.type]}</Badge>
        <span className="ml-auto tabular">
          {q.points} {q.points === 1 ? 'point' : 'points'}
        </span>
      </div>
      <h2 className="mt-5 text-xl leading-relaxed font-medium tracking-tight">{q.prompt}</h2>
      {q.snippet && (
        <pre className="mt-5 overflow-x-auto rounded-lg border bg-muted/60 p-4 font-mono text-[13px] leading-relaxed">
          {q.snippet}
        </pre>
      )}

      <div className="mt-8">
        {q.type === 'single' && (
          <RadioGroup value={(value as string) ?? ''} onValueChange={(v) => onChange(q.id, v)} className="gap-3">
            {q.options!.map((opt, i) => (
              <Label
                key={i}
                htmlFor={`${q.id}-${i}`}
                className="flex cursor-pointer items-center gap-4 rounded-lg border p-4 font-normal transition-colors hover:bg-accent/60 has-data-[state=checked]:border-foreground has-data-[state=checked]:bg-accent/60"
              >
                <RadioGroupItem value={String(i)} id={`${q.id}-${i}`} />
                <span className="grid size-6 shrink-0 place-items-center rounded border font-mono text-xs">
                  {LETTERS[i]}
                </span>
                <span className="text-[15px]">{opt}</span>
              </Label>
            ))}
          </RadioGroup>
        )}

        {q.type === 'multiple' && (
          <div className="grid gap-3">
            {q.options!.map((opt, i) => {
              const selected = Array.isArray(value) ? value : []
              const checked = selected.includes(String(i))
              return (
                <Label
                  key={i}
                  htmlFor={`${q.id}-${i}`}
                  className="flex cursor-pointer items-center gap-4 rounded-lg border p-4 font-normal transition-colors hover:bg-accent/60 has-data-[state=checked]:border-foreground has-data-[state=checked]:bg-accent/60"
                >
                  <Checkbox
                    id={`${q.id}-${i}`}
                    checked={checked}
                    onCheckedChange={(c) => onToggle(q.id, String(i), c === true)}
                  />
                  <span className="grid size-6 shrink-0 place-items-center rounded border font-mono text-xs">
                    {LETTERS[i]}
                  </span>
                  <span className="text-[15px]">{opt}</span>
                </Label>
              )
            })}
            <p className="text-xs text-muted-foreground">Select all that apply. Partial answers score zero.</p>
          </div>
        )}

        {q.type === 'text' && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${q.id}-text`} className="text-muted-foreground">
              Your answer
            </Label>
            <Input
              id={`${q.id}-text`}
              value={(value as string) ?? ''}
              onChange={(e) => onChange(q.id, e.target.value)}
              placeholder="Type your answer here"
              className="h-12 px-4 text-[15px] leading-normal md:text-[15px]"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        )}
      </div>
    </div>
  )
})

// ---------------------------------------------------------------------------

export function ExamScreen({
  exam,
  candidate,
  startedAt,
  finalizeRef,
  onExit,
  onFinished
}: {
  exam: Exam
  candidate: Candidate
  startedAt: number
  finalizeRef: React.MutableRefObject<Finalize | null>
  onExit: () => void
  onFinished: (result: ExamResult, resultPath?: string) => void
}) {
  const p = useProctor()
  const state = useMonitorState()
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Value>>({})
  const [flagged, setFlagged] = useState<Record<string, boolean>>({})
  const [reviewing, setReviewing] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const answersRef = useRef(answers)
  const flaggedRef = useRef(flagged)
  answersRef.current = answers
  flaggedRef.current = flagged
  const doneRef = useRef(false)

  const questions = exam.questions
  const q = questions[current]
  const deadline = exam.remote?.deadline ?? startedAt + exam.durationMin * 60_000
  const unlock = exam.remote?.unlock ?? startedAt
  const [now, setNow] = useState(Date.now)
  const [sync, setSync] = useState('')
  const locked = now < unlock || now >= deadline
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!exam.remote || !Object.keys(answers).length) return
    let cancelled = false
    let retry: ReturnType<typeof setTimeout>
    async function save() {
      if (doneRef.current || Date.now() >= deadline) return
      setSync('Saving…')
      const res = await window.plato.syncTest('save', choices(answers))
      if (cancelled || doneRef.current) return
      setSync(res.error ? 'Unsaved · retrying' : 'Saved')
      if (res.error) retry = setTimeout(save, 3000)
    }
    void save()
    return () => {
      cancelled = true
      clearTimeout(retry)
    }
  }, [exam.remote, answers, deadline])
  const incidents = state?.incidents ?? []
  const paused = incidents.length > 0
  const warningCount = state?.events.length ?? 0
  const answeredCount = useMemo(() => questions.filter((x) => isAnswered(answers[x.id])).length, [answers, questions])
  const flaggedCount = Object.values(flagged).filter(Boolean).length

  const finalize: Finalize = useCallback(
    async (status, reason) => {
      if (doneRef.current) return null
      doneRef.current = true
      const a = answersRef.current
      let confirmed = false
      if (exam.remote) {
        const res = await window.plato.syncTest('submit', choices(a))
        confirmed = !!res.submitted
        if (!confirmed && status !== 'expired') {
          doneRef.current = false
          setSubmitting(false)
          setConfirmSubmit(false)
          setConfirmLeave(false)
          toast.error(res.error ?? 'Submission not confirmed. Try again.')
          return null
        }
      }
      const f = flaggedRef.current
      const events = p.monitor?.getState().events ?? []
      p.monitor?.stop()
      const result: ExamResult = {
        examId: exam.id,
        confirmed: exam.remote ? confirmed : undefined,
        examTitle: exam.title,
        candidateId: candidate.id,
        candidateName: candidate.name,
        status,
        startedAt,
        endedAt: Date.now(),
        score: questions.reduce((s, x) => s + scoreAnswer(x, a[x.id] ?? null), 0),
        maxScore: questions.reduce((s, x) => s + x.points, 0),
        answered: questions.filter((x) => isAnswered(a[x.id])).length,
        totalQuestions: questions.length,
        answers: questions.map((x) => ({ questionId: x.id, value: a[x.id] ?? null, flagged: !!f[x.id] })),
        violations: events
      }
      const res = await window.plato.endSession({ examId: exam.id, candidateId: candidate.id, status, reason, result })
      return { result, resultPath: res.resultPath }
    },
    [exam, candidate, startedAt, questions, p.monitor]
  )

  useEffect(() => {
    finalizeRef.current = finalize
    return () => {
      finalizeRef.current = null
    }
  }, [finalize, finalizeRef])

  const finish = useCallback(
    async (status: FinalStatus, reason?: string) => {
      if (doneRef.current) return
      setSubmitting(true)
      toast.dismiss()
      const out = await finalize(status, reason)
      if (out) {
        onFinished(out.result, out.resultPath)
        if (status === 'exited' && out.result.confirmed) await window.plato.quit()
      }
    },
    [finalize, onFinished]
  )

  const onExpire = useCallback(() => {
    if (!submitting) void finish('expired', 'Time limit reached')
  }, [finish, submitting])

  // Announce each new incident.
  const seen = useRef(0)
  useEffect(() => {
    const events = state?.events ?? []
    for (const e of events.slice(seen.current)) {
      const copy = VIOLATION_COPY[e.type]
      if (e.type === 'blocked_shortcut') toast(copy.title, { description: e.message })
      else toast.warning(copy.title, { description: `Warning #${events.indexOf(e) + 1} recorded · ${copy.action}` })
    }
    seen.current = events.length
  }, [state?.events])

  const onChange = useCallback((id: string, v: Value) => setAnswers((a) => ({ ...a, [id]: v })), [])
  const onToggle = useCallback(
    (id: string, option: string, on: boolean) =>
      setAnswers((a) => {
        const current = Array.isArray(a[id]) ? (a[id] as string[]) : []
        const next = on ? [...new Set([...current, option])] : current.filter((x) => x !== option)
        return { ...a, [id]: next.sort() }
      }),
    []
  )
  const onJump = useCallback((i: number) => {
    setCurrent(i)
    setReviewing(false)
  }, [])
  const onReview = useCallback(() => setReviewing(true), [])
  const onLeave = useCallback(() => setConfirmLeave(true), [])
  const exitLock = !exam.remote
    ? undefined
    : submitting
      ? 'Waiting for submission confirmation.'
      : unlock === deadline
        ? 'Stay until automatic submission at the scheduled end.'
        : locked
          ? `You can submit and exit in ${formatClock(unlock - now)}.`
          : paused
            ? 'Resolve the proctoring warning to submit and exit.'
            : undefined
  const isLast = current === questions.length - 1
  const marked = !!flagged[q.id]

  return (
    <div className="flex h-full flex-col">
      <TopBar
        title={exam.title}
        subtitle={`${candidate.name} · ${candidate.id}`}
        onExit={exam.remote ? onLeave : onExit}
        exitLock={exitLock}
      >
        {sync && <span className="text-xs">{sync}</span>}
        <Button className="h-10" disabled={locked || paused || submitting} onClick={() => setConfirmSubmit(true)}>
          <Send />
          {submitting
            ? 'Submitting…'
            : unlock === deadline
              ? 'Auto-submit at end'
              : locked
                ? `Submit in ${formatClock(unlock - now)}`
                : 'Submit'}
        </Button>
        <div
          className={cn(
            'flex h-10 items-center gap-2 rounded-md border px-3 text-xs font-medium',
            warningCount > 0 && 'border-red-200 bg-red-50 text-red-700'
          )}
        >
          <ShieldAlert className="size-3.5" />
          <span className="tabular">{warningCount}</span>
          {warningCount === 1 ? 'warning' : 'warnings'}
        </div>
        <Countdown deadline={deadline} onExpire={onExpire} />
      </TopBar>

      {/* Explicit minmax(0,1fr) rows keep every column inside the window, so the action bar is always visible. */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] grid-rows-[minmax(0,1fr)] overflow-hidden">
        <div className="relative grid min-h-0 grid-cols-[248px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
          <Navigator
            questions={questions}
            current={current}
            reviewing={reviewing}
            answers={answers}
            flagged={flagged}
            onJump={onJump}
            onReview={onReview}
            onLeave={exam.remote ? undefined : onLeave}
          />

          <main className="flex min-h-0 min-w-0 flex-col">
            {state?.notice === 'looking_away' && !paused && (
              <div className="flex shrink-0 items-center gap-2.5 border-b bg-foreground px-10 py-2.5 text-sm text-background">
                <Eye className="size-4" />
                Keep your eyes on the screen — looking away is being recorded.
              </div>
            )}
            <ScrollArea className="min-h-0 flex-1">
              {reviewing ? (
                <ReviewView questions={questions} answers={answers} flagged={flagged} onOpen={onJump} />
              ) : (
                <QuestionView
                  question={q}
                  index={current}
                  total={questions.length}
                  value={answers[q.id] ?? null}
                  onChange={onChange}
                  onToggle={onToggle}
                />
              )}
            </ScrollArea>
            <footer className="shrink-0 border-t bg-background">
              {reviewing ? (
                <div className={cn(COLUMN, 'flex h-[72px] items-center gap-3')}>
                  <Button variant="outline" onClick={() => setReviewing(false)}>
                    <ArrowLeft />
                    Back to questions
                  </Button>
                  <div className="ml-auto flex items-center gap-3">
                    {!exam.remote && (
                      <Button
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={onLeave}
                      >
                        <DoorOpen />
                        Leave exam
                      </Button>
                    )}
                    <Button
                      className="h-10"
                      disabled={locked || paused || submitting}
                      onClick={() => setConfirmSubmit(true)}
                    >
                      <Send />
                      Submit assessment
                    </Button>
                  </div>
                </div>
              ) : (
                <div className={cn(COLUMN, 'flex h-[72px] items-center gap-3')}>
                  <Button variant="outline" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>
                    <ArrowLeft />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    aria-pressed={marked}
                    onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
                    className={cn(
                      marked &&
                        'border-violet-500 bg-violet-50 text-violet-700 hover:bg-violet-100 hover:text-violet-800'
                    )}
                  >
                    <Bookmark className={cn(marked && 'fill-violet-600 text-violet-600')} />
                    {marked ? 'Marked for review' : 'Mark for review'}
                  </Button>
                  {isAnswered(answers[q.id]) && (
                    <Button variant="ghost" className="text-muted-foreground" onClick={() => onChange(q.id, null)}>
                      Clear answer
                    </Button>
                  )}
                  <div className="ml-auto">
                    {isLast ? (
                      <Button onClick={onReview}>
                        Review &amp; submit
                        <ArrowRight />
                      </Button>
                    ) : (
                      <Button onClick={() => setCurrent((c) => c + 1)}>
                        Next
                        <ArrowRight />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </footer>
          </main>

          {paused && state && (
            <PauseOverlay
              incidents={incidents}
              warningCount={warningCount}
              devices={state.readings.blockedDevices}
              onAcknowledge={(t) => p.monitor?.acknowledge(t)}
            />
          )}
        </div>

        {state && (
          <ProctorPanel
            state={state}
            stream={p.stream}
            photo={p.enrollment?.photo ?? null}
            name={candidate.name}
            thresholdDb={soundLimitDb(exam.proctoring)}
          />
        )}
      </div>

      {submitting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/95">Submitting assessment…</div>
      )}
      <AlertDialog open={confirmSubmit && !submitting} onOpenChange={setConfirmSubmit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Send />
            </AlertDialogMedia>
            <AlertDialogTitle>Submit your assessment?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answeredCount} of {questions.length} questions
              {flaggedCount > 0 ? ` and marked ${flaggedCount} for review` : ''}. You cannot change your answers after
              submitting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {answeredCount < questions.length && (
            <div className="rounded-md border bg-muted px-3 py-2.5 text-xs">
              {questions.length - answeredCount} unanswered{' '}
              {questions.length - answeredCount === 1 ? 'question' : 'questions'} will score zero.
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Keep working</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting || paused || locked}
              onClick={(e) => {
                e.preventDefault()
                void finish('submitted')
              }}
            >
              Submit assessment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmLeave && !submitting} onOpenChange={(o) => !submitting && setConfirmLeave(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <DoorOpen />
            </AlertDialogMedia>
            <AlertDialogTitle>{exam.remote ? 'Submit and exit Plato?' : 'Leave the assessment?'}</AlertDialogTitle>
            <AlertDialogDescription>
              Your attempt ends now and the {answeredCount} {answeredCount === 1 ? 'answer' : 'answers'} you have given
              so far are submitted as they are. You cannot rejoin this assessment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Stay</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={submitting || (!!exam.remote && (paused || locked))}
              onClick={(e) => {
                e.preventDefault()
                void finish('exited', 'Candidate left the assessment')
              }}
            >
              {exam.remote ? 'Submit and exit' : 'Leave exam'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
