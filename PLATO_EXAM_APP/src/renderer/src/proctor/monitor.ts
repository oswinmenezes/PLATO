// Continuous proctoring engine.
//
// Three independent loops feed a small rule engine:
//   • face loop    (~3 Hz)  presence, head count, head pose, identity (every 1.5 s)
//   • object loop  (~2 Hz)  phones and people, including people whose face is hidden (D-FINE, worker)
//   • audio loop   (10 Hz)  voice / noise above the configured level
// External devices (USB, display ports, Bluetooth) are reported by the main process.
//
// In "observe" mode it only publishes readings (used by the system check).
// In "enforce" mode, rule breaches open incidents; blocking incidents pause the exam.
import type { DeviceReport, ExternalDevice, ViolationEvent, ViolationType } from '@shared/types'
import type { ProctoringConfig } from '@/data/exams'
import { AudioAnalyzer, meterLevel } from './audio'
import { captureFrame, euclidean, headPose, type HeadPose } from './face'
import { faceapi, type ObjectDetector } from './models'
import { mergeHits, type Hit, type SceneDetector } from './scene'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Readings {
  faces: number
  persons: number
  faceBoxes: Box[]
  phones: (Box & { score: number })[]
  /** Every person found by the body detector (with or without a visible face). */
  people: (Box & { score: number })[]
  identity: { distance: number | null; match: boolean | null; at: number }
  pose: HeadPose | null
  lookingAway: boolean
  audio: { db: number; level: number; voice: boolean; loud: boolean; floor: number }
  displays: number
  /** Everything attached to an external port, and the subset the exam does not allow. */
  devices: ExternalDevice[]
  blockedDevices: ExternalDevice[]
  devicesSupported: boolean
  modelsBusyMs: number
}

export interface Incident {
  type: ViolationType
  eventId: string
  since: number
  /** Voice, noise and focus loss stay until the candidate acknowledges them. */
  requiresAck: boolean
  /** True once the condition has cleared and the candidate may resume. */
  canResume: boolean
}

export interface MonitorState {
  mode: 'observe' | 'enforce'
  readings: Readings
  incidents: Incident[]
  events: ViolationEvent[]
  /** Non-blocking warning currently shown (e.g. looking away). */
  notice: ViolationType | null
}

export const BLOCKING_PRIORITY: ViolationType[] = [
  'identity_mismatch',
  'multiple_people',
  'phone',
  'external_device',
  'no_face',
  'multiple_displays',
  'voice',
  'noise',
  'focus_lost'
]

export const VIOLATION_COPY: Record<ViolationType, { title: string; message: string; action: string }> = {
  no_face: {
    title: 'Face not detected',
    message: 'Your face left the camera frame.',
    action: 'Return to your seat and face the camera. The assessment resumes automatically.'
  },
  multiple_people: {
    title: 'Another person detected',
    message: 'Someone else is visible in the camera, even if their face is not.',
    action: 'Ask anyone else to leave the room. The assessment resumes once only you are in frame.'
  },
  phone: {
    title: 'Phone or device detected',
    message: 'A mobile phone or similar device is visible in the camera.',
    action: 'Put the device away, out of reach and out of sight. The assessment resumes once it is gone.'
  },
  identity_mismatch: {
    title: 'Identity could not be verified',
    message: 'The person in frame does not match the verified candidate.',
    action: 'Only the registered candidate may take this assessment. Sit in front of the camera to continue.'
  },
  voice: {
    title: 'Voice detected',
    message: 'Speech was picked up by your microphone.',
    action: 'Talking is not permitted during the assessment. Stay silent to continue.'
  },
  noise: {
    title: 'Noise detected',
    message: 'Sustained noise was picked up by your microphone.',
    action: 'The exam room must stay silent. Remove the source of the noise to continue.'
  },
  looking_away: {
    title: 'Looking away from the screen',
    message: 'You looked away from the screen for an extended period.',
    action: 'Keep your attention on the assessment.'
  },
  focus_lost: {
    title: 'Assessment window lost focus',
    message: 'You attempted to switch away from the assessment window.',
    action: 'Switching windows is not permitted. This incident has been recorded.'
  },
  external_device: {
    title: 'External device connected',
    message: 'A device is plugged into an external port of this computer.',
    action: 'Disconnect it: USB drives, phones, cables, external displays and headphones are not allowed. The assessment resumes once it is removed.'
  },
  multiple_displays: {
    title: 'Additional display connected',
    message: 'More than one display is connected to this computer.',
    action: 'Disconnect all external displays to continue.'
  },
  blocked_shortcut: {
    title: 'Shortcut blocked',
    message: 'A restricted keyboard shortcut was used.',
    action: 'System shortcuts are disabled during the assessment.'
  }
}

const ACK_TYPES: ViolationType[] = ['voice', 'noise', 'focus_lost']

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

interface Options {
  video: HTMLVideoElement
  audio: AudioAnalyzer
  detector: ObjectDetector
  /** D-FINE phone + person detector (worker). Null if it failed to load: COCO-SSD is used instead. */
  scene: SceneDetector | null
  config: ProctoringConfig
  noiseFloor: number
  displays: number
  /** Packaged builds require exactly one display; development builds only record it. */
  strictDisplays: boolean
}

export class ProctorMonitor {
  private o: Options
  private running = false
  private listeners = new Set<() => void>()
  private emitQueued = false
  private reference: { descriptor: Float32Array; baseline: HeadPose } | null = null

  // rule-engine memory
  private noFaceSince: number | null = null
  private faceBackSince: number | null = null
  private multiSince: number | null = null
  private singleSince: number | null = null
  private personStreak = 0
  private phoneHistory: boolean[] = []
  private mismatchStreak = 0
  private matchStreak = 0
  /** Last time the body detector saw the candidate (used when the face is turned or tilted away). */
  private bodySeenAt = 0
  private awaySince: number | null = null
  private awayEventId: string | null = null
  private audioWindow: { voice: boolean; loud: boolean }[] = []
  private silentSince: number | null = null
  private lastShortcutLog = new Map<string, number>()

  state: MonitorState

  constructor(options: Options) {
    this.o = options
    this.state = {
      mode: 'observe',
      incidents: [],
      events: [],
      notice: null,
      readings: {
        faces: 0,
        persons: 0,
        faceBoxes: [],
        phones: [],
        people: [],
        identity: { distance: null, match: null, at: 0 },
        pose: null,
        lookingAway: false,
        audio: { db: -100, level: 0, voice: false, loud: false, floor: options.noiseFloor },
        displays: options.displays,
        devices: [],
        blockedDevices: [],
        devicesSupported: true,
        modelsBusyMs: 0
      }
    }
  }

  // ---------------------------------------------------------------- store API
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getState = () => this.state

  private emit() {
    if (this.emitQueued) return
    this.emitQueued = true
    setTimeout(() => {
      this.emitQueued = false
      this.state = { ...this.state }
      this.listeners.forEach((l) => l())
    }, 120)
  }

  private setReadings(patch: Partial<Readings>) {
    this.state.readings = { ...this.state.readings, ...patch }
    this.emit()
  }

  // ---------------------------------------------------------------- lifecycle
  start() {
    if (this.running) return
    this.running = true
    void this.faceLoop()
    void this.objectLoop()
    void this.audioLoop()
  }

  stop() {
    this.running = false
  }

  setNoiseFloor(db: number) {
    this.o.noiseFloor = db
    this.setReadings({ audio: { ...this.state.readings.audio, floor: db } })
  }

  enforce(reference: { descriptor: Float32Array; baseline: HeadPose }) {
    this.reference = reference
    this.state.mode = 'enforce'
    if (this.o.strictDisplays && this.state.readings.displays > 1) this.raise('multiple_displays')
    this.evaluateDevices()
    this.emit()
  }

  // -------------------------------------------------------------- incidents
  private snapshot() {
    try {
      return this.o.video.readyState >= 2 ? captureFrame(this.o.video, 192, 0.6) : undefined
    } catch {
      return undefined
    }
  }

  private log(type: ViolationType, message?: string): ViolationEvent {
    const event: ViolationEvent = {
      id: uid(),
      type,
      message: message ?? VIOLATION_COPY[type].message,
      at: Date.now(),
      snapshot: this.snapshot()
    }
    this.state.events = [...this.state.events, event]
    return event
  }

  private raise(type: ViolationType, message?: string) {
    if (this.state.mode !== 'enforce') return
    if (this.state.incidents.some((i) => i.type === type)) return
    const event = this.log(type, message)
    const incident: Incident = {
      type,
      eventId: event.id,
      since: event.at,
      requiresAck: ACK_TYPES.includes(type),
      canResume: type === 'focus_lost'
    }
    this.state.incidents = [...this.state.incidents, incident].sort(
      (a, b) => BLOCKING_PRIORITY.indexOf(a.type) - BLOCKING_PRIORITY.indexOf(b.type)
    )
    this.emit()
  }

  private closeEvent(eventId: string) {
    const now = Date.now()
    this.state.events = this.state.events.map((e) => (e.id === eventId ? { ...e, durationMs: now - e.at } : e))
  }

  /** Clears a self-resolving incident (face back, phone gone, …). */
  private clear(type: ViolationType) {
    const incident = this.state.incidents.find((i) => i.type === type)
    if (!incident) return
    if (incident.requiresAck) {
      if (!incident.canResume) {
        this.state.incidents = this.state.incidents.map((i) => (i.type === type ? { ...i, canResume: true } : i))
        this.emit()
      }
      return
    }
    this.closeEvent(incident.eventId)
    this.state.incidents = this.state.incidents.filter((i) => i.type !== type)
    this.emit()
  }

  /** Candidate dismisses an acknowledgement-type incident once it is allowed. */
  acknowledge(type: ViolationType) {
    const incident = this.state.incidents.find((i) => i.type === type)
    if (!incident || !incident.canResume) return
    this.closeEvent(incident.eventId)
    this.state.incidents = this.state.incidents.filter((i) => i.type !== type)
    this.emit()
  }

  reportFocusLost() {
    if (this.state.mode !== 'enforce') return
    if (this.state.incidents.some((i) => i.type === 'focus_lost')) return
    this.raise('focus_lost')
  }

  reportShortcut(combo: string) {
    if (this.state.mode !== 'enforce') return
    const last = this.lastShortcutLog.get(combo) ?? 0
    if (Date.now() - last < 5000) return
    this.lastShortcutLog.set(combo, Date.now())
    this.log('blocked_shortcut', `Restricted shortcut used: ${combo}`)
    this.emit()
  }

  setDevices(report: DeviceReport) {
    const allowed = new Set(this.o.config.allowedDeviceKinds)
    this.setReadings({
      devices: report.devices,
      blockedDevices: report.devices.filter((d) => !allowed.has(d.kind)),
      devicesSupported: report.supported
    })
    this.evaluateDevices()
  }

  private evaluateDevices() {
    const blocked = this.state.readings.blockedDevices
    if (blocked.length === 0) return this.clear('external_device')
    const names = blocked.map((d) => `${d.name} (${d.via})`).join(', ')
    this.raise('external_device', `External device connected: ${names}`)
  }

  setDisplays(count: number) {
    this.setReadings({ displays: count })
    if (count > 1 && this.o.strictDisplays) this.raise('multiple_displays')
    else this.clear('multiple_displays')
  }

  // ------------------------------------------------------------------ loops
  private async faceLoop() {
    // A low threshold keeps a tilted or half-turned face detected; only confident faces count as extra people.
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.3 })
    let lastIdentity = 0
    while (this.running) {
      const t0 = performance.now()
      const video = this.o.video
      if (video.readyState < 2) {
        await sleep(200)
        continue
      }
      try {
        const now = Date.now()
        const checkIdentity = this.reference !== null && now - lastIdentity > 1500
        const base = faceapi.detectAllFaces(video, options).withFaceLandmarks()
        const results = checkIdentity ? await base.withFaceDescriptors() : await base
        this.onFaces(results, checkIdentity)
        if (checkIdentity && results.length === 1) lastIdentity = now
      } catch (err) {
        console.warn('[proctor] face loop', err)
      }
      const busy = performance.now() - t0
      this.state.readings.modelsBusyMs = Math.round(busy)
      await sleep(Math.max(60, 330 - busy))
    }
  }

  private onFaces(
    all: { detection: { score: number; relativeBox: { x: number; y: number; width: number; height: number } }; landmarks: { positions: { x: number; y: number }[] }; descriptor?: Float32Array }[],
    checkedIdentity: boolean
  ) {
    const now = Date.now()
    const cfg = this.o.config
    // Keep the candidate's own (largest) face even when it is weak; extra faces must be confident.
    const sorted = [...all].sort((a, b) => b.detection.relativeBox.width - a.detection.relativeBox.width)
    const results = sorted.filter((r, i) => i === 0 || r.detection.score >= 0.5)
    const faces = results.length
    const faceBoxes = results.map((r) => {
      const b = r.detection.relativeBox
      return { x: b.x, y: b.y, w: b.width, h: b.height }
    })

    // presence -------------------------------------------------------------
    if (faces === 0) {
      this.faceBackSince = null
      this.noFaceSince ??= now
      // Looking down at the keyboard or turning the head hides the face but not the body:
      // while the candidate is still seated in view, allow much longer before pausing.
      const seated = now - this.bodySeenAt < 2000
      const grace = seated ? Math.max(cfg.seatedGraceSec, cfg.noFaceGraceSec) : cfg.noFaceGraceSec
      if (now - this.noFaceSince >= grace * 1000) this.raise('no_face')
    } else {
      this.noFaceSince = null
      this.faceBackSince ??= now
      if (now - this.faceBackSince >= 800) this.clear('no_face')
    }

    // head count -----------------------------------------------------------
    this.evaluateMultiple(faces >= 2 || this.personStreak >= 2, now)

    // head pose / looking away --------------------------------------------
    let pose: HeadPose | null = null
    let lookingAway = false
    if (faces === 1) {
      pose = headPose(results[0].landmarks)
      const base = this.reference?.baseline ?? { yaw: 0, pitch: pose.pitch }
      // Generous margins: glancing at the keyboard or shifting in the chair is normal.
      lookingAway = Math.abs(pose.yaw - base.yaw) > 0.25 || Math.abs(pose.pitch - base.pitch) > 0.2
    }
    if (lookingAway) {
      this.awaySince ??= now
      if (this.state.mode === 'enforce' && !this.awayEventId && now - this.awaySince >= cfg.lookAwaySec * 1000) {
        this.awayEventId = this.log('looking_away').id
        this.state.notice = 'looking_away'
      }
    } else {
      this.awaySince = null
      if (this.awayEventId) {
        this.closeEvent(this.awayEventId)
        this.awayEventId = null
        this.state.notice = null
      }
    }

    // identity ---------------------------------------------------------------
    let identity = this.state.readings.identity
    // Descriptors of a turned or tilted face are unreliable, so identity is only judged when the
    // candidate faces the camera roughly as they did at enrollment.
    const frontal =
      pose !== null &&
      this.reference !== null &&
      Math.abs(pose.yaw - this.reference.baseline.yaw) < 0.12 &&
      Math.abs(pose.pitch - this.reference.baseline.pitch) < 0.1
    if (checkedIdentity && this.reference && faces === 1 && frontal && results[0].descriptor) {
      const distance = euclidean(results[0].descriptor, this.reference.descriptor)
      const match = distance <= cfg.identityThreshold
      identity = { distance, match, at: now }
      if (match) {
        this.matchStreak++
        this.mismatchStreak = 0
        if (this.matchStreak >= 2) this.clear('identity_mismatch')
      } else {
        this.mismatchStreak++
        this.matchStreak = 0
        if (this.mismatchStreak >= 4) this.raise('identity_mismatch')
      }
    }

    this.setReadings({ faces, faceBoxes, pose, lookingAway, identity })
  }

  private evaluateMultiple(multiple: boolean, now: number) {
    if (multiple) {
      this.singleSince = null
      this.multiSince ??= now
      if (now - this.multiSince >= 700) this.raise('multiple_people')
    } else {
      this.multiSince = null
      this.singleSince ??= now
      if (now - this.singleSince >= 1500) this.clear('multiple_people')
    }
  }

  private async objectLoop() {
    while (this.running) {
      const t0 = performance.now()
      const video = this.o.video
      if (video.readyState < 2) {
        await sleep(300)
        continue
      }
      try {
        const cfg = this.o.config
        // D-FINE (worker) finds phones and people in one pass; COCO-SSD only stands in if it is unavailable.
        const scan = this.o.scene ? await this.o.scene.detect(video).catch(() => null) : null
        let phones: Hit[]
        let people: Hit[]
        if (scan) {
          phones = scan.phones.filter((h) => h.score >= cfg.phoneConfidence)
          // Tiny boxes are posters, reflections or noise, not someone in the room.
          people = scan.people.filter((h) => h.score >= cfg.personConfidence && h.w * h.h >= 0.004)
        } else {
          const preds = await this.o.detector.detect(video, 20, 0.2)
          const vw = video.videoWidth || 640
          const vh = video.videoHeight || 480
          const toHit = (p: (typeof preds)[number]) => ({
            x: p.bbox[0] / vw,
            y: p.bbox[1] / vh,
            w: p.bbox[2] / vw,
            h: p.bbox[3] / vh,
            score: p.score
          })
          phones = mergeHits(preds.filter((p) => p.class === 'cell phone' && p.score >= Math.max(cfg.phoneConfidence, 0.5)).map(toHit))
          people = preds.filter((p) => p.class === 'person' && p.score >= 0.6).map(toHit)
        }
        const persons = people.length
        // A large body box is the seated candidate, even when their face is turned away.
        if (people.some((h) => h.w * h.h >= 0.08)) this.bodySeenAt = Date.now()

        // Two bodies in two scans in a row (about 1 s) counts as another person, face or not.
        this.personStreak = persons >= 2 ? this.personStreak + 1 : 0
        this.evaluateMultiple(this.state.readings.faces >= 2 || this.personStreak >= 2, Date.now())

        // A phone must show up in 2 of the last 3 scans (or once with high confidence);
        // it clears after 3 clean scans.
        this.phoneHistory = [...this.phoneHistory.slice(-2), phones.length > 0]
        const hits = this.phoneHistory.filter(Boolean).length
        if (hits >= 2 || phones.some((p) => p.score >= 0.8)) this.raise('phone')
        else if (hits === 0 && this.phoneHistory.length === 3) this.clear('phone')

        this.setReadings({ phones, people, persons })
      } catch (err) {
        console.warn('[proctor] object loop', err)
      }
      await sleep(Math.max(100, 500 - (performance.now() - t0)))
    }
  }

  private async audioLoop() {
    while (this.running) {
      const now = Date.now()
      const cfg = this.o.config
      const { db, voiceRatio, flatness } = this.o.audio.sample()
      // Speech louder than voiceThresholdDb, or any sound louder than noiseThresholdDb
      // (both -20 dBFS by default), for most of the last second pauses the exam.
      const voice = db > cfg.voiceThresholdDb && voiceRatio > 0.65 && flatness < 0.5
      const loud = voice || db > cfg.noiseThresholdDb

      this.audioWindow = [...this.audioWindow.slice(-9), { voice, loud }]
      const voiceFrames = this.audioWindow.filter((f) => f.voice).length
      const loudFrames = this.audioWindow.filter((f) => f.loud).length
      if (voiceFrames >= 6) this.raise('voice')
      else if (loudFrames >= 7) this.raise('noise')

      if (loud) {
        this.silentSince = null
        // Sound came back: the candidate has to wait for silence again.
        if (this.state.incidents.some((i) => (i.type === 'voice' || i.type === 'noise') && i.canResume)) {
          this.state.incidents = this.state.incidents.map((i) =>
            i.type === 'voice' || i.type === 'noise' ? { ...i, canResume: false } : i
          )
        }
      } else this.silentSince ??= now
      if (this.silentSince !== null && now - this.silentSince >= cfg.silenceToResumeSec * 1000) {
        this.clear('voice')
        this.clear('noise')
      }

      this.setReadings({
        audio: { db, level: meterLevel(db), voice: voiceFrames >= 3, loud, floor: this.o.noiseFloor }
      })
      await sleep(100)
    }
  }
}
