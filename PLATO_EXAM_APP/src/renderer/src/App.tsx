import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TopBar } from '@/components/top-bar'
import { ExitDialog, type ExitContext } from '@/components/exit-dialog'
import { ProctorProvider, useProctor } from '@/proctor/context'
import { LoginScreen, type Candidate } from '@/screens/login'
import { DashboardScreen } from '@/screens/dashboard'
import { SystemCheckScreen } from '@/screens/system-check'
import { IdentityScreen } from '@/screens/identity'
import { RulesScreen } from '@/screens/rules'
import { ExamScreen, type Finalize } from '@/screens/exam/exam'
import { ResultScreen } from '@/screens/result'
import { LockedScreen, type LockReason } from '@/screens/locked'
import type { Exam } from '@/data/exams'
import type { EnvironmentInfo, ExamResult } from '@shared/types'

type Stage = 'login' | 'dashboard' | 'system' | 'identity' | 'rules' | 'exam' | 'done' | 'locked'

/** Integrity guards that need the live monitor: focus, displays, shortcuts. */
function MonitorGuards() {
  const { monitor } = useProctor()
  useEffect(() => {
    if (!monitor) return
    const offFocus = window.plato.onFocusLost(() => monitor.reportFocusLost())
    const offDisplays = window.plato.onDisplaysChanged((n) => monitor.setDisplays(n))
    const offShortcut = window.plato.onShortcutBlocked((combo) => monitor.reportShortcut(combo))
    const onVisibility = () => document.hidden && monitor.reportFocusLost()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      offFocus()
      offDisplays()
      offShortcut()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [monitor])
  return null
}

function SecureFlow({
  env,
  stage,
  setStage,
  exam,
  candidate,
  startedAt,
  setStartedAt,
  finalizeRef,
  onLock,
  onExit,
  onFinished,
  onBack,
  result
}: {
  env: EnvironmentInfo
  stage: Stage
  setStage: (s: Stage) => void
  exam: Exam
  candidate: Candidate
  startedAt: number
  setStartedAt: (t: number) => void
  finalizeRef: React.MutableRefObject<Finalize | null>
  onLock: (r: LockReason) => void
  onExit: () => void
  onFinished: (result: ExamResult, path?: string) => void
  onBack: () => void
  result: { result: ExamResult; path?: string } | null
}) {
  const p = useProctor()

  const begin = useCallback(async (): Promise<string | null> => {
    const enrollment = p.enrollment
    if (!enrollment || !p.monitor) return 'Your identity has not been verified yet.'
    const now = Date.now()
    const res = await window.plato.startSession({
      examId: exam.id,
      candidateId: candidate.id,
      candidateName: candidate.name,
      status: 'in_progress',
      startedAt: now,
      faceDescriptor: Array.from(enrollment.descriptor)
    })
    if (!res.ok) return res.error ?? 'Unable to start the assessment.'
    p.monitor.enforce({ descriptor: enrollment.descriptor, baseline: enrollment.baseline })
    setStartedAt(now)
    setStage('exam')
    return null
  }, [p.enrollment, p.monitor, exam, candidate, setStage, setStartedAt])

  const finished = useCallback(
    (r: ExamResult, path?: string) => {
      p.shutdown()
      onFinished(r, path)
    },
    [p, onFinished]
  )

  if (stage === 'exam') {
    return (
      <ExamScreen
        exam={exam}
        candidate={candidate}
        startedAt={startedAt}
        finalizeRef={finalizeRef}
        onExit={onExit}
        onFinished={finished}
      />
    )
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar
        title={exam.title}
        subtitle={`${candidate.name} · ${candidate.id}`}
        onExit={onExit}
      >
        {stage !== 'done' && (
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft />
            Back to assessments
          </Button>
        )}
      </TopBar>
      <div className="min-h-0 flex-1">
        {stage === 'system' && (
          <SystemCheckScreen env={env} config={exam.proctoring} onContinue={() => setStage('identity')} />
        )}
        {stage === 'identity' && (
          <IdentityScreen
            candidate={candidate}
            exam={exam}
            onVerified={() => setStage('rules')}
            onDuplicate={(m) => {
              p.shutdown()
              onLock({ kind: 'face', matchedId: m.candidateId, status: m.status })
            }}
          />
        )}
        {stage === 'rules' && <RulesScreen exam={exam} onStart={begin} />}
        {stage === 'done' && result && (
          <ResultScreen
            result={result.result}
            resultPath={result.path}
            showScore={exam.showScore}
            onClose={onBack}
          />
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [env, setEnv] = useState<EnvironmentInfo | null>(null)
  const [stage, setStage] = useState<Stage>('login')
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [exam, setExam] = useState<Exam | null>(null)
  const [lock, setLock] = useState<LockReason | null>(null)
  const [startedAt, setStartedAt] = useState(0)
  const [result, setResult] = useState<{ result: ExamResult; path?: string } | null>(null)
  const [exitOpen, setExitOpen] = useState(false)
  const [exiting, setExiting] = useState(false)
  const finalizeRef = useRef<Finalize | null>(null)
  const stageRef = useRef(stage)
  stageRef.current = stage

  useEffect(() => {
    void window.plato.getEnvironment().then(setEnv)
  }, [])

  // Global integrity guards: no copy/paste, context menu or drag-and-drop.
  useEffect(() => {
    const block = (e: Event) => e.preventDefault()
    const events = ['contextmenu', 'copy', 'cut', 'paste', 'drop', 'dragover', 'dragstart'] as const
    events.forEach((ev) => document.addEventListener(ev, block))
    const offShortcut = window.plato.onShortcutBlocked((combo) => {
      // During the exam the monitor records it and the exam screen announces it.
      if (stageRef.current !== 'exam') toast('Shortcut disabled', { description: `${combo} is disabled in Plato.` })
    })
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, block))
      offShortcut()
    }
  }, [])

  const exitContext: ExitContext = stage === 'exam' ? 'exam' : stage === 'done' || stage === 'locked' ? 'finished' : 'pre-exam'

  const confirmExit = async () => {
    setExiting(true)
    try {
      if (stageRef.current === 'exam') await finalizeRef.current?.('exited', 'Candidate exited the assessment')
    } finally {
      await window.plato.quit()
    }
  }

  const lockOut = useCallback((reason: LockReason) => {
    setLock(reason)
    setStage('locked')
  }, [])

  const onFinished = useCallback((r: ExamResult, path?: string) => {
    setResult({ result: r, path })
    setStage('done')
  }, [])

  const openExit = useCallback(() => setExitOpen(true), [])

  if (!env) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const toDashboard = () => {
    setExam(null)
    setLock(null)
    setResult(null)
    setStage('dashboard')
  }

  let body: React.ReactNode
  if (stage === 'login' || !candidate) {
    body = (
      <div className="flex h-full flex-col">
        <TopBar onExit={openExit} />
        <div className="min-h-0 flex-1">
          <LoginScreen
            initial={candidate}
            onContinue={(c) => {
              setCandidate(c)
              setStage('dashboard')
            }}
          />
        </div>
      </div>
    )
  } else if (stage === 'dashboard' || !exam) {
    body = (
      <div className="flex h-full flex-col">
        <TopBar title="Assessments" subtitle={`${candidate.name} · ${candidate.id}`} onExit={openExit} />
        <div className="min-h-0 flex-1">
          <DashboardScreen
            candidate={candidate}
            onStart={(e) => {
              setExam(e)
              setResult(null)
              setStage('system')
            }}
            onLocked={(e, eligibility) => {
              setExam(e)
              lockOut(eligibility.tampered || !eligibility.record ? { kind: 'tampered' } : { kind: 'record', record: eligibility.record })
            }}
            onSignOut={() => {
              setCandidate(null)
              setStage('login')
            }}
          />
        </div>
      </div>
    )
  } else if (stage === 'locked' && lock) {
    body = (
      <div className="flex h-full flex-col">
        <TopBar onExit={openExit} />
        <div className="min-h-0 flex-1">
          <LockedScreen candidate={candidate} exam={exam} reason={lock} onClose={toDashboard} />
        </div>
      </div>
    )
  } else {
    body = (
      <ProctorProvider config={exam.proctoring}>
        <MonitorGuards />
        <SecureFlow
          env={env}
          stage={stage}
          setStage={setStage}
          exam={exam}
          candidate={candidate}
          startedAt={startedAt}
          setStartedAt={setStartedAt}
          finalizeRef={finalizeRef}
          onLock={lockOut}
          onExit={openExit}
          onFinished={onFinished}
          onBack={toDashboard}
          result={result}
        />
      </ProctorProvider>
    )
  }

  return (
    <>
      {body}
      <ExitDialog
        open={exitOpen}
        onOpenChange={(o) => !exiting && setExitOpen(o)}
        context={exitContext}
        onConfirm={confirmExit}
        busy={exiting}
      />
    </>
  )
}
