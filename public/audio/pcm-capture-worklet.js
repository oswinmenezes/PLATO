class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._inputRate = sampleRate;
    this._targetRate = 16000;
    this._ratio = this._inputRate / this._targetRate;
    // send roughly every 100ms
    this._chunkSamples = Math.floor(this._targetRate * 0.1);
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    if (channel.length === 0) return true;

    // Downsample to 16kHz and convert to Int16 PCM.
    for (let i = 0; i < channel.length; i += this._ratio) {
      const idx = Math.floor(i);
      if (idx >= channel.length) break;
      let sample = channel[idx];
      // clamp
      sample = Math.max(-1, Math.min(1, sample));
      this._buffer.push(sample);
      if (this._buffer.length >= this._chunkSamples) {
        this._flush();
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
    const rms = Math.sqrt(sumSq / samples.length);

    this.port.postMessage(
      { pcm: pcm.buffer, rms },
      [pcm.buffer]
    );
  }
}

registerProcessor('pcm-capture', PcmCaptureProcessor);
