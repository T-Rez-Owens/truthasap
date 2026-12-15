// AudioWorklet module, deliberately served as raw JavaScript rather than a web-worker bundle.
// Output is always silent: microphone audio is never connected to the speakers.
class PcmCapture extends AudioWorkletProcessor {
  constructor(options) {
    super(options);
    this.start = options.processorOptions.startFrame;
    this.end = this.start + options.processorOptions.length;
    this.data = new Float32Array(options.processorOptions.length);
    const ignored = options.processorOptions.ignored;
    this.ignored = ignored && Number.isInteger(ignored.from) && Number.isInteger(ignored.to)
      && ignored.from >= 0 && ignored.from < ignored.to && ignored.to <= this.data.length
      ? ignored : null;
    this.missing = 0;
    this.next = 0;
    this.meterAt = 0;
  }
  countMissing(from, to) {
    const ignored = this.ignored;
    const overlap = ignored ? Math.max(0, Math.min(to, ignored.to) - Math.max(from, ignored.from)) : 0;
    this.missing += to - from - overlap;
  }
  process(inputs, outputs) {
    const output = outputs[0]?.[0];
    output?.fill(0);
    const blockLength = output?.length ?? inputs[0]?.[0]?.length ?? 128;
    const from = Math.max(currentFrame, this.start);
    const to = Math.min(currentFrame + blockLength, this.end);
    if (to > from) {
      const source = inputs[0]?.[0];
      const index = from - this.start;
      if (index > this.next) this.countMissing(this.next, index);
      if (index < this.next) this.missing += this.next - index; // Unexpected overlapping frames are invalid.
      if (source) this.data.set(source.subarray(from - currentFrame, to - currentFrame), index);
      else this.countMissing(index, to - this.start);
      this.next = Math.max(this.next, to - this.start);
      if (this.next - this.meterAt >= 2048) {
        let energy = 0;
        for (let i = Math.max(0, this.next - 2048); i < this.next; i++) energy += this.data[i] ** 2;
        this.port.postMessage({ type: 'meter', frame: to, rms: Math.sqrt(energy / 2048) });
        this.meterAt = this.next;
      }
    }
    if (currentFrame + blockLength >= this.end) {
      if (this.next < this.data.length) this.countMissing(this.next, this.data.length);
      this.port.postMessage({ type: 'done', samples: this.data, missing: this.missing,
        startFrame: this.start }, [this.data.buffer]);
      return false;
    }
    return true;
  }
}
registerProcessor('pitch-wreck-pcm', PcmCapture);
