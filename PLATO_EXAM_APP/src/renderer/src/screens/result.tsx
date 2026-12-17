import { CheckCircle2, Clock, FileCheck2, LayoutGrid, ShieldAlert, TimerOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { formatDateTime, formatDuration, formatTime } from '@/lib/format'
import { VIOLATION_COPY } from '@/proctor/monitor'
import type { ExamResult, ViolationType } from '@shared/types'
import { VIOLATION_ICON } from './exam/pause-overlay'

export function ResultScreen({
  result,
  resultPath,
  remote,
  showScore,
  onClose
}: {
  result: ExamResult
  resultPath?: string
  remote: boolean
  showScore: boolean
  onClose: () => void
}) {
  const expired = result.status === 'expired'
  const pct = result.maxScore ? Math.round((result.score / result.maxScore) * 100) : 0
  const byType = result.violations.reduce<Partial<Record<ViolationType, number>>>((acc, v) => {
    acc[v.type] = (acc[v.type] ?? 0) + 1
    return acc
  }, {})

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-5xl space-y-8 p-10">
        <div className="flex items-start gap-5">
          <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-foreground text-background">
            {expired ? <TimerOff className="size-7" /> : <CheckCircle2 className="size-7" />}
          </div>
          <div className="flex-1 space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">
              {remote && !result.confirmed
                ? 'Time is up · confirmation unavailable'
                : expired
                  ? "Time's up — assessment submitted"
                  : result.status === 'exited'
                    ? 'You left the assessment'
                    : 'Assessment submitted'}
            </h1>
            <p className="text-muted-foreground">
              {result.examTitle} · {result.candidateName} ({result.candidateId}) · {formatDateTime(result.endedAt)}
            </p>
          </div>
          <Button size="lg" onClick={onClose}>
            <LayoutGrid />
            {remote ? 'Close Plato' : 'Back to assessments'}
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {showScore && (
            <Card className="col-span-1 gap-2 py-5">
              <CardHeader className="px-5">
                <CardDescription>Score</CardDescription>
                <CardTitle className="text-3xl tabular">
                  {result.score}
                  <span className="text-lg text-muted-foreground">/{result.maxScore}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-5">
                <Progress value={pct} />
                <p className="text-xs text-muted-foreground">{pct}%</p>
              </CardContent>
            </Card>
          )}
          {[
            [FileCheck2, 'Answered', `${result.answered}/${result.totalQuestions}`],
            [Clock, 'Time taken', formatDuration(result.endedAt - result.startedAt)],
            [ShieldAlert, 'Warnings', String(result.violations.length)]
          ].map(([Icon, label, value]) => {
            const I = Icon as typeof Clock
            return (
              <Card key={label as string} className="gap-2 py-5">
                <CardHeader className="px-5">
                  <CardDescription className="flex items-center gap-2">
                    <I className="size-3.5" />
                    {label as string}
                  </CardDescription>
                  <CardTitle className="text-3xl tabular">{value as string}</CardTitle>
                </CardHeader>
              </Card>
            )
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Integrity report</CardTitle>
            <CardDescription>
              Every incident detected during the attempt, with a camera snapshot. This report is attached to your
              submission.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {result.violations.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border p-4 text-sm">
                <CheckCircle2 className="size-4" />
                No incidents were recorded. Clean attempt.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(byType).map(([type, count]) => {
                    const I = VIOLATION_ICON[type as ViolationType]
                    return (
                      <Badge key={type} variant="outline" className="gap-1.5 py-1">
                        <I />
                        {VIOLATION_COPY[type as ViolationType].title}
                        <span className="font-mono text-muted-foreground">×{count}</span>
                      </Badge>
                    )
                  })}
                </div>
                <Separator />
                <ul className="grid grid-cols-2 gap-3">
                  {result.violations.map((v, i) => {
                    const I = VIOLATION_ICON[v.type]
                    return (
                      <li key={v.id} className="flex gap-3 rounded-lg border p-3">
                        {v.snapshot ? (
                          <img src={v.snapshot} alt="" className="h-16 w-[86px] shrink-0 rounded-md object-cover" />
                        ) : (
                          <div className="grid h-16 w-[86px] shrink-0 place-items-center rounded-md bg-muted">
                            <I className="size-4 text-muted-foreground" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p className="flex items-center gap-1.5 text-sm font-medium">
                            <span className="font-mono text-xs text-muted-foreground">#{i + 1}</span>
                            {VIOLATION_COPY[v.type].title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{v.message}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatTime(v.at)}
                            {v.durationMs !== undefined ? ` · lasted ${formatDuration(v.durationMs)}` : ''}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        {remote && !result.confirmed && (
          <p>
            The server uses the last answers saved before the deadline. Check with your organizer if you lost
            connection.
          </p>
        )}
        {remote && result.confirmed && (
          <p>Submission confirmed by Plato. Check the event page for published results.</p>
        )}
        {!remote && resultPath && (
          <p className="text-center font-mono text-[11px] text-muted-foreground">Saved to {resultPath}</p>
        )}
      </div>
    </ScrollArea>
  )
}
