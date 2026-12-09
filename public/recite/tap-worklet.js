// Microphone tap for on-device recitation. Gathers about 100 ms of mono audio
// and hands it to the recognition worker over a MessagePort. Nothing is stored
// or sent anywhere; the worker discards each chunk once the model has seen it.
registerProcessor(
  'recite-tap',
  class extends AudioWorkletProcessor {
    constructor() {
      super()
      this.out = null
      this.size = Math.round(sampleRate / 10)
      this.buf = new Float32Array(this.size)
      this.n = 0
      this.port.onmessage = (e) => {
        if (e.data && e.data.port) this.out = e.data.port
      }
    }
    process(inputs) {
      const ch = inputs[0] && inputs[0][0]
      if (!ch || !this.out) return true
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i]
        if (this.n === this.size) {
          const chunk = this.buf
          this.out.postMessage({ pcm: chunk, rate: sampleRate }, [chunk.buffer])
          this.buf = new Float32Array(this.size)
          this.n = 0
        }
      }
      return true
    }
  },
)
