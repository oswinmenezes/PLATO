// Types shared by the Electron main process, the preload bridge and the renderer.

export type SessionStatus = 'in_progress' | 'exited' | 'submitted' | 'expired'

export interface SessionRecord {
  examId: string
  candidateId: string
  candidateName: string
  status: SessionStatus
  startedAt: number
  endedAt?: number
  reason?: string
  /** 128-d face descriptor captured at enrollment. Used to stop the same person rejoining under another ID. */
  faceDescriptor?: number[]
}

export type ViolationType =
  | 'no_face'
  | 'multiple_people'
  | 'phone'
  | 'identity_mismatch'
  | 'voice'
  | 'noise'
  | 'looking_away'
  | 'focus_lost'
  | 'multiple_displays'
  | 'external_device'
  | 'blocked_shortcut'

export interface ViolationEvent {
  id: string
  type: ViolationType
  message: string
  at: number
  /** How long the condition lasted, once it has cleared. */
  durationMs?: number
  /** Small JPEG data URL of the webcam at the time of the incident. */
  snapshot?: string
}

export interface AnswerRecord {
  questionId: string
  value: string | string[] | null
  flagged: boolean
}

export interface ExamResult {
  confirmed?: boolean
  examId: string
  examTitle: string
  candidateId: string
  candidateName: string
  status: SessionStatus
  startedAt: number
  endedAt: number
  score: number
  maxScore: number
  answered: number
  totalQuestions: number
  answers: AnswerRecord[]
  violations: ViolationEvent[]
}

export interface EnvironmentInfo {
  platform: string
  version: string
  packaged: boolean
  windowed: boolean
  displays: number
}

/** What a device attached to an external port appears to be. */
export type DeviceKind =
  'phone' | 'storage' | 'display' | 'network' | 'audio' | 'camera' | 'input' | 'wireless' | 'other'

export interface ExternalDevice {
  /** Stable while the device stays plugged in. */
  id: string
  name: string
  kind: DeviceKind
  via: 'USB' | 'Display port' | 'Bluetooth' | 'Thunderbolt' | 'Card reader' | 'Disc drive'
}

export interface DeviceReport {
  /** False when this platform cannot be scanned; the check is then skipped. */
  supported: boolean
  scannedAt: number
  devices: ExternalDevice[]
}

export interface EligibilityResult {
  allowed: boolean
  record?: SessionRecord
  tampered?: boolean
}

export interface LockedFace {
  candidateId: string
  candidateName: string
  status: SessionStatus
  descriptor: number[]
}

export interface EndSessionPayload {
  examId: string
  candidateId: string
  status: Exclude<SessionStatus, 'in_progress'>
  reason?: string
  result?: ExamResult
}

export type DesktopInfo = {
  candidate: { id: string; name: string }
  id: string
  title: string
  description: string
  count: number
  opens: string
  ends: string
  stay: number
}
export type DesktopStart = {
  questions: { id: string; prompt: string; options: string[] }[]
  now: string
  unlock: string
  ends: string
}
export type ExamListing = {
  id: string
  title: string
  opens: string
  ends: string
  registerBy: string
  registered: boolean
  attended: boolean
}
export type AccountError = { error: string; expired?: boolean }
export type Student = { id: string; name: string; timezone: string }

export interface PlatoApi {
  signIn(email: string, password: string): Promise<Student | AccountError>
  googleSignIn(): Promise<{ ok: true } | AccountError>
  onOAuth(cb: (tokens: { accessToken: string; refreshToken: string }) => void): () => void
  completeOAuth(tokens: { accessToken: string; refreshToken: string }): Promise<Student | AccountError>
  signOut(): Promise<void>
  listExams(): Promise<{ exams: ExamListing[]; now: number } | AccountError>
  registerExam(id: string): Promise<{ ok: true } | AccountError>
  onLaunch(cb: () => void): () => void
  openTest(id?: string): Promise<DesktopInfo | AccountError | null>
  beginTest(): Promise<DesktopStart | { error: string }>
  syncTest(op: 'save' | 'submit', answers: Record<string, string>): Promise<{ error?: string; submitted?: boolean }>

  setExamMode(enabled: boolean): Promise<boolean>
  setDashboardMode(enabled: boolean): Promise<boolean>
  getEnvironment(): Promise<EnvironmentInfo>
  checkEligibility(examId: string, candidateId: string): Promise<EligibilityResult>
  getLockedFaces(examId: string): Promise<LockedFace[]>
  startSession(record: SessionRecord): Promise<{ ok: boolean; error?: string }>
  endSession(payload: EndSessionPayload): Promise<{ ok: boolean; resultPath?: string }>
  quit(): Promise<void>
  getDevices(): Promise<DeviceReport>
  examWindowReady(): Promise<boolean>
  isFullScreen(): Promise<boolean>
  onFocusLost(cb: () => void): () => void
  onDisplaysChanged(cb: (count: number) => void): () => void
  onShortcutBlocked(cb: (combo: string) => void): () => void
  onDevicesChanged(cb: (report: DeviceReport) => void): () => void
  onFullScreenChanged(cb: (fullScreen: boolean) => void): () => void
}
