import { failure, type AudioIdentity, type Calibration, type Result } from '../types';
import { median } from '../rules';
export function sameIdentity(a: AudioIdentity, b: AudioIdentity): boolean {
  return a.input === b.input && a.output === b.output && a.sampleRate === b.sampleRate && a.processing === b.processing && a.cue === b.cue;
}
export function measureCalibration(expected: readonly number[], observed: readonly number[], identity: AudioIdentity): Result<Calibration> {
  const fail = (reason: string) => failure('TIMING_UNCALIBRATED','device timing',reason,'Keep playing in practice mode, or recalibrate with the same speaker and microphone.',{expectedPulses:expected.length,observedPulses:observed.length});
  if (identity.cue !== 'audible' || expected.length !== 4 || observed.length !== 4) return fail('Four independent audible pulses are required.');
  const delays = expected.map((t,i)=>observed[i]!-t), delay=median(delays);
  if (delays.some(d=>!Number.isFinite(d)||d<0||d>.4)) return fail('Pulse delay is unavailable or outside the calibration range.');
  const uncertainty = Math.max(...delays.map(d=>Math.abs(d-delay)));
  if (uncertainty > .01) return fail('Pulse delays are inconsistent; do not score hardware delay as rhythm work.');
  return {ok:true,value:{status:'calibrated',identity,delaySeconds:delay,uncertaintySeconds:uncertainty,pulseCount:4}};
}
export function calibrationPulse(sampleRate: number): Float32Array {
  const duration=.04;
  return Float32Array.from({length:Math.round(sampleRate*duration)},(_,i)=> {
    const t=i/sampleRate;
    return .08*Math.sin(Math.PI*t/duration)**2*Math.sin(2*Math.PI*(700*t+7000*t*t));
  });
}
export function detectCalibrationPulses(samples: Float32Array, rate: number, expected: readonly number[]): Result<readonly number[]> {
  const pulse=calibrationPulse(rate), stride=4, hop=8, found:number[]=[];
  let templateEnergy=0; for(let i=0;i<pulse.length;i+=stride) templateEnergy+=pulse[i]!**2;
  for(const start of expected) {
    const candidates:{sample:number,correlation:number}[]=[];
    for(let offset=Math.round(start*rate);offset<Math.min(samples.length-pulse.length,(start+.4)*rate);offset+=hop) {
      let dot=0, energy=0;
      for(let i=0;i<pulse.length;i+=stride) { const x=samples[offset+i]!; dot+=x*pulse[i]!; energy+=x*x; }
      const correlation=energy>1e-10 ? Math.abs(dot)/Math.sqrt(energy*templateEnergy) : 0;
      candidates.push({sample:offset,correlation});
    }
    candidates.sort((a,b)=>b.correlation-a.correlation);
    const best=candidates[0], rival=best && candidates.find(c=>Math.abs(c.sample-best.sample)>rate*.02);
    if(!best || best.correlation<.35 || (rival && rival.correlation>best.correlation*.85)) return failure('TIMING_UNCALIBRATED','pulse detection','No unique, sufficiently clear calibration pulse.','Use a quiet room with the same speaker/microphone, or continue in practice mode.',{pulse:found.length+1,correlation:best?.correlation??null});
    found.push(best.sample/rate);
  }
  return {ok:true,value:found};
}
