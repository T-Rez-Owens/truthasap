declare module 'signalsmith-stretch' {
  export interface StretchNode extends AudioWorkletNode {
    addBuffers(buffers: Float32Array[]): Promise<number>;
    latency(): Promise<number>;
    schedule(change: { output: number; active: boolean; input?: number; rate?: number;
      semitones?: number; formantCompensation?: boolean }): Promise<unknown>;
  }
  export default function SignalsmithStretch(context: BaseAudioContext,
    options?: AudioWorkletNodeOptions): Promise<StretchNode>;
}
