import captureSource from './capture.worklet.js?raw';
const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
export function prepareCollector(context: BaseAudioContext): Promise<void> {
  let promise = loaded.get(context);
  if (!promise) {
    const url = URL.createObjectURL(new Blob([captureSource], { type: 'text/javascript' }));
    promise = context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    loaded.set(context, promise);
  }
  return promise;
}
export function abortable<T>(promise: Promise<T>, signal: AbortSignal, timeoutMs = 10_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => finish(() => reject(new Error('CANCELLED')));
    const timer = setTimeout(() => finish(() => reject(new Error('Audio operation timed out.'))), timeoutMs);
    const finish = (action: () => void) => { clearTimeout(timer); signal.removeEventListener('abort', abort); action(); };
    promise.then(value => finish(() => resolve(value)), error => finish(() => reject(error)));
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, { once: true });
  });
}
export function collectWindow(context: AudioContext, input: AudioNode, start: number,
  duration: number, signal: AbortSignal, onMeter?: (time: number, rms: number) => void,
  ignored?: { from: number; to: number }): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const node = new AudioWorkletNode(context, 'pitch-wreck-pcm', { numberOfInputs: 1,
      numberOfOutputs: 1, outputChannelCount: [1], processorOptions: {
        startFrame: Math.round(start * context.sampleRate), length: Math.round(duration * context.sampleRate), ignored } });
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer); signal.removeEventListener('abort', cancel);
      node.removeEventListener('processorerror', error);
      try { input.disconnect(node); } catch { /* Interrupted context. */ }
      node.disconnect(); node.port.close();
    };
    const fail = (reason: string) => { if (!settled) { settled = true; cleanup(); reject(new Error(reason)); } };
    const cancel = () => fail('CANCELLED');
    const error = () => fail('Audio processor failed; its silence is not a valid capture.');
    const timer = setTimeout(() => fail('Audio clock stopped or capture did not finish.'), (duration + 8) * 1000);
    node.addEventListener('processorerror', error);
    signal.addEventListener('abort', cancel, { once: true });
    node.port.onmessage = event => {
      const message = event.data;
      if (message.type === 'meter') onMeter?.(message.frame / context.sampleRate - start, message.rms);
      if (message.type === 'done') {
        if (message.missing) return fail(`Capture lost ${message.missing} samples.`);
        if (!settled) { settled = true; cleanup(); resolve(message.samples as Float32Array); }
      }
    };
    if (signal.aborted) { cancel(); return; }
    input.connect(node); node.connect(context.destination);
  });
}
