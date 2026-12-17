// Microphone analysis: loudness relative to the calibrated room noise floor,
// plus two cheap spectral features that separate human speech from noise.
import type { ProctoringConfig } from '@/data/exams'

export interface AudioSample {
  /** Loudness in dBFS (≈ -100 silent … 0 clipping). */
  db: number
  /** Share of energy in the speech band (85–3400 Hz, incl. vocal fundamentals) vs. 50–8000 Hz. */
  voiceRatio: number
  /** Spectral flatness in the speech band: ~0 tonal/voiced, ~1 white noise. */
  flatness: number
}

export class AudioAnalyzer {
  private ctx: AudioContext
  private analyser: AnalyserNode
  private source: MediaStreamAudioSourceNode
  private time: Float32Array<ArrayBuffer>
  private freq: Float32Array<ArrayBuffer>

  constructor(stream: MediaStream) {
    this.ctx = new AudioContext()
    this.source = this.ctx.createMediaStreamSource(stream)
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 2048
    this.analyser.smoothingTimeConstant = 0.2
    this.source.connect(this.analyser)
    this.time = new Float32Array(this.analyser.fftSize)
    this.freq = new Float32Array(this.analyser.frequencyBinCount)
    void this.ctx.resume()
  }

  sample(): AudioSample {
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    this.analyser.getFloatTimeDomainData(this.time)
    let sum = 0
    for (let i = 0; i < this.time.length; i++) sum += this.time[i] * this.time[i]
    const rms = Math.sqrt(sum / this.time.length)
    const db = Math.max(-100, 20 * Math.log10(rms + 1e-10))

    this.analyser.getFloatFrequencyData(this.freq)
    const binHz = this.ctx.sampleRate / this.analyser.fftSize
    let total = 0
    let band = 0
    let logSum = 0
    let bandBins = 0
    let formant = 0
    for (let i = 0; i < this.freq.length; i++) {
      const hz = i * binHz
      if (hz < 50 || hz > 8000) continue
      const power = Math.pow(10, this.freq[i] / 10)
      total += power
      if (hz >= 85 && hz <= 3400) band += power
      // Flatness is measured where formants live; it separates tonal speech from hiss.
      if (hz >= 300 && hz <= 3400) {
        formant += power
        logSum += Math.log(power + 1e-20)
        bandBins++
      }
    }
    const voiceRatio = total > 0 ? band / total : 0
    const geo = bandBins ? Math.exp(logSum / bandBins) : 0
    const arith = bandBins ? formant / bandBins : 0
    const flatness = arith > 0 ? geo / arith : 1
    return { db, voiceRatio, flatness }
  }

  /** Measures the ambient noise floor (dBFS) over `ms` milliseconds. */
  async calibrate(ms = 3000, onTick?: (db: number, progress: number) => void): Promise<number> {
    const samples: number[] = []
    const start = performance.now()
    while (performance.now() - start < ms) {
      const { db } = this.sample()
      samples.push(db)
      onTick?.(db, Math.min(1, (performance.now() - start) / ms))
      await new Promise((r) => setTimeout(r, 50))
    }
    samples.sort((a, b) => a - b)
    // 75th percentile: robust to the odd click but not fooled by brief silence.
    return samples[Math.floor(samples.length * 0.75)] ?? -70
  }

  close() {
    try {
      this.source.disconnect()
    } catch {
      /* already disconnected */
    }
    if (this.ctx.state !== 'closed') this.ctx.close().catch(() => {})
  }
}

/** Maps dBFS to a 0–1 meter value. */
/** Meter position (0–1) on a -80…0 dBFS scale. */
export const meterLevel = (db: number) => Math.min(1, Math.max(0, (db + 80) / 80))

/** The quietest level that can pause the exam (voice or noise). */
export const soundLimitDb = (cfg: Pick<ProctoringConfig, 'voiceThresholdDb' | 'noiseThresholdDb'>) =>
  Math.min(cfg.voiceThresholdDb, cfg.noiseThresholdDb)
