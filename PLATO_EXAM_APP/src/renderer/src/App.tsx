import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TopBar } from '@/components/top-bar'
import { ExitDialog, type ExitContext } from '@/components/exit-dialog'
import { ProctorProvider, useProctor } from '@/proctor/context'
import { LoginScreen, type Candidate } from '@/screens/login'
import { StudentExams } from '@/screens/student-exams'
import { DashboardScreen } from '@/screens/dashboard'
import { SystemCheckScreen } from '@/screens/system-check'
import { IdentityScreen } from '@/screens/identity'
import { RulesScreen } from '@/screens/rules'
import { ExamScreen, type Finalize } from '@/screens/exam/exam'
import { ResultScreen } from '@/screens/result'
import { LockedScreen, type LockReason } from '@/screens/locked'
import { DEFAULT_PROCTORING, STANDARD_RULES, type Exam } from '@/data/exams'
import type { EnvironmentInfo, ExamResult, Student } from '@shared/types'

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

  const [liveExam, setLiveExam] = useState(exam)
  const busy = useRef(false)
  const begin = useCallback(async (): Promise<string | null> => {
    const enrollment = p.enrollment
    if (!enrollment || !p.monitor) return 'Your identity has not been verified yet.'
    if (!await window.plato.examWindowReady()) return 'Return to Plato in fullscreen before starting.'
    if (exam.remote) {
      const check = await window.plato.checkEligibility(exam.id, candidate.id)
      if (!check.allowed) return 'This assessment is locked on this device.'
      const data = await window.plato.beginTest()
      if ('error' in data) return data.error
      if (!data.questions?.length) return 'No questions available. Contact the organizer.'
      const offset = Date.now() - Date.parse(data.now)
      setLiveExam({
        ...exam,
        remote: { ...exam.remote, unlock: Date.parse(data.unlock) + offset, deadline: Date.parse(data.ends) + offset },
        questions: data.questions.map((q) => ({ ...q, type: 'single', points: 1, answer: -1 }))
      })
    }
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
        exam={liveExam}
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
      <TopBar title={exam.title} subtitle={`${candidate.name} · ${candidate.id}`} onExit={onExit}>
        {stage !== 'done' && (!exam.remote || stage === 'rules') && (
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft />
            Back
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
            onVerified={async () => {
              if (busy.current) return
              busy.current = true
              try {
                const error = await begin()
                if (error) toast.error(error)
              } finally {
                busy.current = false
              }
            }}
            onDuplicate={(m) => {
              p.shutdown()
              onLock({ kind: 'face', matchedId: m.candidateId, status: m.status })
            }}
          />
        )}
        {stage === 'rules' && (
          <RulesScreen
            exam={exam}
            onStart={async () => {
              const enabled = await window.plato.setExamMode(true)
              if (!enabled) return 'Could not activate secure exam mode. Restart Plato and try again.'
              setStage('system')
              return null
            }}
          />
        )}
        {stage === 'done' && result && (
          <ResultScreen
            result={result.result}
            resultPath={result.path}
            remote={!!exam.remote}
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
  const [student, setStudent] = useState<Student | null>(null)
  const signOut = useCallback(() => {
    void window.plato.signOut()
    void window.plato.setDashboardMode(false)
    setStudent(null)
    setCandidate(null)
    setLaunchError('')
    setStage('login')
  }, [])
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

  const [checkingLaunch, setCheckingLaunch] = useState(true)
  const [launchError, setLaunchError] = useState('')
  const checking = useRef(false)
  const openTest = useCallback(async (id?: string) => {
    if (!['login', 'dashboard', 'done', 'locked'].includes(stageRef.current)) return
    if (checking.current) return
    checking.current = true
    setCheckingLaunch(true)
    setLaunchError('')
    const info = await window.plato
      .openTest(id)
      .catch(() => ({ error: 'Could not open this test. Return to your event and try again.' }))
    checking.current = false
    setCheckingLaunch(false)
    if (!info) return
    if ('error' in info) {
      if (student && !('expired' in info && info.expired)) {
        toast.error(info.error)
        return
      }
      signOut()
      setLaunchError(info.error)
      setStage('login')
      return
    }
    const opensAt = Date.parse(info.opens)
    const closesAt = Date.parse(info.ends)
    const policy =
      info.stay === -1
        ? 'Stay until the scheduled end. Early submission is disabled.'
        : info.stay
          ? `You may submit and leave after ${info.stay} minutes or at the scheduled end, whichever comes first.`
          : 'You may submit and leave whenever you finish.'
    if (student && student.id !== info.candidate.id) {
      toast.error('This link belongs to a different student. Sign out before switching accounts.')
      return
    }
    // A web launch skips the dashboard. Show the rules fullscreen, keeping
    // kiosk restrictions and monitoring behind the existing consent step.
    if (!id) void window.plato.setDashboardMode(true)
    setCandidate(info.candidate)
    setResult(null)
    setExitOpen(false)
    setExam({
      id: info.id,
      title: info.title,
      code: 'MCQ',
      subject: 'Proctored assessment · Single choice',
      remote: { count: info.count, stay: info.stay },
      opensAt,
      closesAt,
      durationMin: Math.round((closesAt - opensAt) / 60000),
      showScore: false,
      instructions: [
        policy,
        'The latest saved answers are submitted automatically at the deadline. Each correct answer earns one point.',
        info.description,
        ...STANDARD_RULES
      ].filter(Boolean),
      questions: [],
      proctoring: DEFAULT_PROCTORING
    })
    setStage('rules')
  }, [student, signOut])
  useEffect(() => {
    const launch = () => void openTest()
    const off = window.plato.onLaunch(launch)
    launch()
    return off
  }, [openTest])

  useEffect(() => window.plato.onOAuth(tokens => {
    if (stageRef.current !== 'login') return
    void window.plato.completeOAuth(tokens).then(result => {
      if (stageRef.current !== 'login') return
      if ('error' in result) {
        setLaunchError(result.error)
        setStage('login')
      } else {
        void window.plato.setDashboardMode(true)
        setStudent(result)
        setCandidate(result)
        setStage('dashboard')
      }
    }).catch(() => {
      if (stageRef.current !== 'login') return
      setLaunchError('Google sign-in could not be completed. Please try again.')
      setStage('login')
    })
  }), [])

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

  const exitContext: ExitContext =
    stage === 'exam' ? 'exam' : stage === 'done' || stage === 'locked' ? 'finished' : 'pre-exam'

  const confirmExit = async () => {
    if (stageRef.current === 'exam' && exam?.remote) return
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
    setExitOpen(false)
    setResult({ result: r, path })
    setStage('done')
  }, [])

  const openExit = useCallback(() => setExitOpen(true), [])

  if (!env || checkingLaunch) {
    return (
      <div className="grid h-full place-items-center">
        <div className="flex items-center gap-3">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
          Opening Plato…
        </div>
      </div>
    )
  }

  const toDashboard = () => {
    void window.plato.setExamMode(false)
    if (student) void window.plato.setDashboardMode(true)
    if (exam?.remote && !student) {
      void window.plato.setDashboardMode(false)
      setCandidate(null)
    }
    setExam(null)
    setLock(null)
    setResult(null)
    setStage(exam?.remote && !student ? 'login' : 'dashboard')
  }

  let body: React.ReactNode
  if (stage === 'login' || !candidate) {
    body = (
      <div className="flex h-full flex-col">
        <TopBar onExit={openExit} />
        <div className="min-h-0 flex-1">
          <LoginScreen
            launchError={launchError}
            onContinue={(c) => {
              void window.plato.setDashboardMode(true)
              setStudent(c)
              setCandidate(c)
              setStage('dashboard')
            }}
            onDemo={(c) => {
              void window.plato.setDashboardMode(true)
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
        <TopBar title={student ? 'Student dashboard' : 'Practice demo'} onExit={openExit} />
        <div className="min-h-0 flex-1">
          {student ? (
            <StudentExams student={student} onLaunch={openTest} onSignOut={signOut} />
          ) : (
          <DashboardScreen
            candidate={candidate}
            onStart={(e) => {
              setExam(e)
              setResult(null)
              setStage('rules')
            }}
            onLocked={(e, eligibility) => {
              setExam(e)
              lockOut(
                eligibility.tampered || !eligibility.record
                  ? { kind: 'tampered' }
                  : { kind: 'record', record: eligibility.record }
              )
            }}
            onSignOut={signOut}
          />
          )}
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
      <ProctorProvider key={exam.id} config={exam.proctoring}>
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
        open={exitOpen && !(stage === 'exam' && exam?.remote)}
        onOpenChange={(o) => !exiting && setExitOpen(o)}
        context={exitContext}
        onConfirm={confirmExit}
        busy={exiting}
      />
    </>
  )
}
