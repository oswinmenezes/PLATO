import { ArrowLeft, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatDateTime } from '@/lib/format'
import type { Exam } from '@/data/exams'
import type { Candidate } from './login'
import type { SessionRecord, SessionStatus } from '@shared/types'

export type LockReason =
  | { kind: 'record'; record: SessionRecord }
  | { kind: 'face'; matchedId: string; status: SessionStatus }
  | { kind: 'tampered' }

function explain(reason: LockReason): { title: string; body: string } {
  if (reason.kind === 'tampered') {
    return {
      title: 'Integrity check failed',
      body: 'Plato’s attempt records on this computer have been modified. Contact your examiner before trying again.'
    }
  }
  if (reason.kind === 'face') {
    return {
      title: 'You have already attempted this assessment',
      body: `Your face matches a candidate who has already ${
        reason.status === 'submitted' ? 'submitted' : 'exited'
      } this assessment (ID ${reason.matchedId}). Each person may attempt it once.`
    }
  }
  const r = reason.record
  const when = formatDateTime(r.endedAt ?? r.startedAt)
  switch (r.status) {
    case 'exited':
      return {
        title: 'You cannot rejoin this assessment',
        body: `You exited this assessment on ${when}. Exited attempts cannot be resumed or restarted.`
      }
    case 'submitted':
    case 'expired':
      return {
        title: 'Assessment already completed',
        body: `Your attempt was submitted on ${when}. Each candidate may attempt it once.`
      }
    default:
      return {
        title: 'Your previous attempt was interrupted',
        body: `An attempt started on ${when} was closed before it finished. Interrupted attempts cannot be resumed.`
      }
  }
}

export function LockedScreen({
  candidate,
  exam,
  reason,
  onClose
}: {
  candidate: Candidate
  exam: Exam
  reason: LockReason
  onClose: () => void
}) {
  const { title, body } = explain(reason)
  return (
    <div className="grid h-full place-items-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader className="gap-4">
          <div className="grid size-12 place-items-center rounded-xl bg-foreground text-background">
            <Lock className="size-6" />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-xl">{title}</CardTitle>
            <CardDescription className="leading-relaxed">{body}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 rounded-lg border p-4 text-sm">
            <dt className="text-muted-foreground">Assessment</dt>
            <dd className="font-medium">{exam.title}</dd>
            <dt className="text-muted-foreground">Candidate</dt>
            <dd className="font-medium">{candidate.name}</dd>
            <dt className="text-muted-foreground">Candidate ID</dt>
            <dd className="font-mono">{candidate.id}</dd>
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            If you believe this is a mistake, contact your examiner. They can review the attempt from the integrity
            report.
          </p>
        </CardContent>
        <Separator />
        <CardFooter>
          <Button className="w-full" onClick={onClose}>
            <ArrowLeft />
            Back to assessments
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
