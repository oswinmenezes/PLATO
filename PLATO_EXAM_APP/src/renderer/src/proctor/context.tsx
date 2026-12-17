// Owns the camera/microphone, the models and the monitor for the whole app
// lifetime, so the same stream flows from system check → identity → exam.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ProctoringConfig } from '@/data/exams'
import { AudioAnalyzer } from './audio'
import type { Enrollment } from './face'
import { loadModels, type Models } from './models'
import { ProctorMonitor, type MonitorState } from './monitor'

export type DeviceStatus = 'idle' | 'pending' | 'ready' | 'error'

interface ProctorContextValue {
  stream: MediaStream | null
  video: HTMLVideoElement | null
  camera: DeviceStatus
  microphone: DeviceStatus
  deviceError: string | null
  models: DeviceStatus
  modelProgress: { label: string; pct: number }
  modelError: string | null
  backend: string | null
  monitor: ProctorMonitor | null
  noiseFloor: number | null
  enrollment: Enrollment | null
  requestDevices: () => Promise<void>
  loadAll: () => Promise<void>
  calibrate: (onTick?: (db: number, progress: number) => void) => Promise<number>
  setEnrollment: (e: Enrollment | null) => void
  shutdown: () => void
}

const Ctx = createContext<ProctorContextValue | null>(null)

const describeMediaError = (err: unknown) => {
  const name = (err as DOMException)?.name
  if (name === 'NotAllowedError') return 'Access to the camera or microphone was denied.'
  if (name === 'NotFoundError') return 'No camera or microphone was found. Connect one and retry.'
  if (name === 'NotReadableError') return 'The camera or microphone is being used by another application.'
  return (err as Error)?.message || 'Unable to access camera or microphone.'
}

export function ProctorProvider({ config, children }: { config: ProctoringConfig; children: React.ReactNode }) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [video, setVideo] = useState<HTMLVideoElement | null>(null)
  const [camera, setCamera] = useState<DeviceStatus>('idle')
  const [microphone, setMicrophone] = useState<DeviceStatus>('idle')
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [models, setModels] = useState<DeviceStatus>('idle')
  const [modelProgress, setModelProgress] = useState({ label: 'Waiting', pct: 0 })
  const [modelError, setModelError] = useState<string | null>(null)
  const [backend, setBackend] = useState<string | null>(null)
  const [monitor, setMonitor] = useState<ProctorMonitor | null>(null)
  const [noiseFloor, setNoiseFloor] = useState<number | null>(null)
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null)

  const audioRef = useRef<AudioAnalyzer | null>(null)
  const modelsRef = useRef<Models | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const monitorRef = useRef<ProctorMonitor | null>(null)

  const requestDevices = useCallback(async () => {
    if (streamRef.current) return
    setCamera('pending')
    setMicrophone('pending')
    setDeviceError(null)
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 }, facingMode: 'user' },
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false }
      })
      // Hidden, dedicated element the models read from (previews use their own).
      const v = document.createElement('video')
      v.muted = true
      v.playsInline = true
      v.autoplay = true
      v.srcObject = s
      Object.assign(v.style, { position: 'fixed', left: '-10000px', top: '0', width: '640px', height: '480px', opacity: '0' })
      document.body.appendChild(v)
      await v.play().catch(() => undefined)
      await new Promise<void>((resolve) => {
        if (v.readyState >= 2) resolve()
        else v.onloadeddata = () => resolve()
      })
      // If the camera is unplugged / disabled mid-session the monitor will see no face.
      streamRef.current = s
      videoRef.current = v
      audioRef.current = new AudioAnalyzer(s)
      setStream(s)
      setVideo(v)
      setCamera(s.getVideoTracks().length ? 'ready' : 'error')
      setMicrophone(s.getAudioTracks().length ? 'ready' : 'error')
    } catch (err) {
      setCamera('error')
      setMicrophone('error')
      setDeviceError(describeMediaError(err))
    }
  }, [])

  const loadAll = useCallback(async () => {
    if (modelsRef.current) return
    setModels('pending')
    setModelError(null)
    try {
      const m = await loadModels((label, pct) => setModelProgress({ label, pct }))
      modelsRef.current = m
      setBackend(m.backend)
      setModels('ready')
    } catch (err) {
      console.error(err)
      setModelError((err as Error).message || 'Failed to load proctoring models.')
      setModels('error')
    }
  }, [])

  // Start the monitor (observe mode) as soon as devices and models are ready.
  useEffect(() => {
    if (!video || models !== 'ready' || !audioRef.current || !modelsRef.current || monitorRef.current) return
    let cancelled = false
    void window.plato.getEnvironment().then((env) => {
      if (cancelled) return
      const m = new ProctorMonitor({
        video,
        audio: audioRef.current!,
        detector: modelsRef.current!.detector,
        scene: modelsRef.current!.scene,
        config,
        noiseFloor: -60,
        displays: env.displays,
        strictDisplays: env.packaged
      })
      m.start()
      monitorRef.current = m
      setMonitor(m)
    })
    return () => {
      cancelled = true
    }
  }, [video, models, config])

  // External ports are scanned by the main process; it pushes a report whenever they change.
  useEffect(() => {
    if (!monitor) return
    let alive = true
    void window.plato.getDevices().then((report) => {
      if (alive && report) monitor.setDevices(report)
    })
    const off = window.plato.onDevicesChanged((report) => monitor.setDevices(report))
    return () => {
      alive = false
      off()
    }
  }, [monitor])

  const calibrate = useCallback(async (onTick?: (db: number, progress: number) => void) => {
    if (!audioRef.current) throw new Error('Microphone not ready')
    const floor = await audioRef.current.calibrate(3000, onTick)
    setNoiseFloor(floor)
    monitorRef.current?.setNoiseFloor(floor)
    return floor
  }, [])

  const shutdown = useCallback(() => {
    monitorRef.current?.stop()
    audioRef.current?.close()
    streamRef.current?.getTracks().forEach((t) => t.stop())
    videoRef.current?.remove()
  }, [])

  useEffect(() => shutdown, [shutdown])

  const value = useMemo<ProctorContextValue>(
    () => ({
      stream,
      video,
      camera,
      microphone,
      deviceError,
      models,
      modelProgress,
      modelError,
      backend,
      monitor,
      noiseFloor,
      enrollment,
      requestDevices,
      loadAll,
      calibrate,
      setEnrollment,
      shutdown
    }),
    [stream, video, camera, microphone, deviceError, models, modelProgress, modelError, backend, monitor, noiseFloor, enrollment, requestDevices, loadAll, calibrate, shutdown]
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useProctor() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useProctor must be used inside <ProctorProvider>')
  return ctx
}

const noop = () => () => undefined
const empty = () => null

/** Subscribes to live monitor state (readings, incidents, events). */
export function useMonitorState(): MonitorState | null {
  const { monitor } = useProctor()
  return useSyncExternalStore(monitor ? monitor.subscribe : noop, monitor ? monitor.getState : empty)
}
