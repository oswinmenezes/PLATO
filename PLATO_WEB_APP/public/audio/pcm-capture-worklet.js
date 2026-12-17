class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this._buffer = [];
    this._inputRate = sampleRate;
    this._targetRate = 16000;
    this._phase = 0;
    this._sum = 0;
    this._count = 0;
    // Older tabs count every packet as a 100 ms loudness reading. Only
    // clients that understand separate level readings opt into 20 ms packets.
    this._chunkSamples = this._targetRate / (options?.processorOptions?.packetMs === 20 ? 50 : 10);
    this._levelSamples = 0;
    this._levelEnergy = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    if (channel.length === 0) return true;

    // Carry fractional sample positions across render blocks. Restarting
    // at each 128-frame boundary changes the effective rate sent to Gemini.
    for (const sample of channel) {
      this._sum += sample;
      this._count++;
      this._phase += this._targetRate;
      while (this._phase >= this._inputRate) {
        this._phase -= this._inputRate;
        const value = this._count ? this._sum / this._count : sample;
        this._buffer.push(Math.max(-1, Math.min(1, value)));
        this._sum = 0;
        this._count = 0;
        if (this._buffer.length === this._chunkSamples) this._flush();
      }
    }
    return true;
  }

  _flush() {
    if (this._buffer.length === 0) return;
    const samples = this._buffer;
    this._buffer = [];

    const pcm = new Int16Array(samples.length);
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      sumSq += s * s;
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    this._levelSamples += samples.length;
    this._levelEnergy += sumSq;
    let rms = null;
    if (this._levelSamples === this._targetRate / 10) {
      rms = Math.sqrt(this._levelEnergy / this._levelSamples);
      this._levelSamples = 0;
      this._levelEnergy = 0;
    }

    this.port.postMessage(
      { pcm: pcm.buffer, rms },
      [pcm.buffer]
    );
  }
}

registerProcessor('pcm-capture', PcmCaptureProcessor);
