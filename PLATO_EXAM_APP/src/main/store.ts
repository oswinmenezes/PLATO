// Tamper-evident local session store.
// Every session a candidate starts is written here. Once a session leaves the
// "in_progress" state (exit, submit, timeout) or is abandoned (app killed),
// the candidate can no longer start that assessment again on this machine.
import { app } from 'electron'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ExamResult, SessionRecord } from '@shared/types'

// Integrity key: detects hand edits to the store. A server-side store is
// authoritative in a real deployment; this keeps the offline build honest.
const SECRET = 'plato::session-integrity::v1::7f3c9a1e'

interface StoreFile {
  version: 1
  sessions: Record<string, SessionRecord>
}

interface Envelope {
  data: StoreFile
  sig: string
}

const key = (examId: string, candidateId: string) =>
  `${examId.trim().toUpperCase()}::${candidateId.trim().toUpperCase()}`

const sign = (data: StoreFile) => createHmac('sha256', SECRET).update(JSON.stringify(data)).digest('hex')

export class SessionStore {
  private file: string
  private data: StoreFile = { version: 1, sessions: {} }
  tampered = false

  constructor() {
    const dir = app.getPath('userData')
    mkdirSync(dir, { recursive: true })
    this.file = join(dir, 'sessions.json')
    this.load()
  }

  private load() {
    if (!existsSync(this.file)) return
    try {
      const env = JSON.parse(readFileSync(this.file, 'utf8')) as Envelope
      const expected = Buffer.from(sign(env.data), 'hex')
      const actual = Buffer.from(env.sig ?? '', 'hex')
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        this.tampered = true
      }
      this.data = env.data
    } catch {
      this.tampered = true
    }
  }

  private save() {
    const env: Envelope = { data: this.data, sig: sign(this.data) }
    const tmp = this.file + '.tmp'
    writeFileSync(tmp, JSON.stringify(env, null, 2))
    renameSync(tmp, this.file)
  }

  get(examId: string, candidateId: string): SessionRecord | undefined {
    return this.data.sessions[key(examId, candidateId)]
  }

  forExam(examId: string): SessionRecord[] {
    const id = examId.trim().toUpperCase()
    return Object.values(this.data.sessions).filter((s) => s.examId.trim().toUpperCase() === id)
  }

  start(record: SessionRecord) {
    this.data.sessions[key(record.examId, record.candidateId)] = { ...record, status: 'in_progress' }
    this.save()
  }

  end(examId: string, candidateId: string, patch: Partial<SessionRecord>) {
    const k = key(examId, candidateId)
    const existing = this.data.sessions[k]
    if (!existing) return
    this.data.sessions[k] = { ...existing, ...patch, endedAt: Date.now() }
    this.save()
  }

  saveResult(result: ExamResult): string {
    const dir = join(app.getPath('userData'), 'results')
    mkdirSync(dir, { recursive: true })
    const safe = (s: string) => s.replace(/[^a-z0-9-_]+/gi, '_')
    const file = join(dir, `${safe(result.examId)}__${safe(result.candidateId)}__${result.endedAt}.json`)
    writeFileSync(file, JSON.stringify(result, null, 2))
    return file
  }
}
