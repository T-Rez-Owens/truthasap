import { failure, type Song, type Calibration, type CapturedTake, type Result, type AudioIdentity } from '../types';
import { RULES } from '../rules';
import { beatSeconds, songSeconds } from '../song';
import { acquireMicrophone, stopStream } from './media';
import { abortable, collectWindow, prepareCollector } from './collect';
import { calibrationPulse, detectCalibrationPulses, measureCalibration, sameIdentity } from './calibration';

function identityFor(context: AudioContext, stream: MediaStream, audible: boolean): AudioIdentity {
  const s=stream.getAudioTracks()[0]?.getSettings();
  return {input:s?.deviceId??'unknown',output:(context as AudioContext & {sinkId?:string}).sinkId??'default',
    sampleRate:context.sampleRate,processing:JSON.stringify([s?.echoCancellation,s?.noiseSuppression,s?.autoGainControl]),cue:audible?'audible':'visual'};
}
function schedulePulse(context: AudioContext, when: number): void {
  const data=calibrationPulse(context.sampleRate), buffer=context.createBuffer(1,data.length,context.sampleRate);
  buffer.getChannelData(0).set(data);
  const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);
  source.onended=()=>source.disconnect(); source.start(when);
}
function audioFailure(error: unknown, signal: AbortSignal) {
  const name=error instanceof DOMException ? error.name : '';
  return failure(signal.aborted?'CANCELLED':name==='NotAllowedError'?'MIC_DENIED':name==='NotFoundError'?'MIC_NOT_FOUND':'CAPTURE_INTERRUPTED',
    'microphone capture',error instanceof Error?error.message:String(error),
    'Use localhost or HTTPS, allow the microphone, then retry. Your song remains available.');
}
export async function captureTake(song: Song, calibration: Calibration, signal: AbortSignal,
  onPhase:(phase:string)=>void, audibleClick=false, onMeter?:(time:number,rms:number)=>void):Promise<Result<CapturedTake>> {
  let context:AudioContext|undefined, stream:MediaStream|undefined;
  const local=new AbortController(); const cancel=()=>local.abort(); signal.addEventListener('abort',cancel,{once:true});
  let interrupted=false;
  try {
    if(signal.aborted) throw new Error('CANCELLED');
    if(typeof AudioContext==='undefined') return failure('AUDIO_UNSUPPORTED','audio context','Web Audio is unavailable.','Use a current desktop browser on localhost or HTTPS.');
    context=new AudioContext(); await abortable(context.resume(),signal);
    onPhase('Allow microphone access');
    stream=await acquireMicrophone(signal);
    for(const track of stream.getTracks()) track.addEventListener('ended',()=>{interrupted=true;local.abort();},{once:true});
    await abortable(prepareCollector(context),signal);
    const identity=identityFor(context,stream,audibleClick), beat=beatSeconds(song), pre=.5+song.meter*beat;
    const start=context.currentTime+.15, total=pre+songSeconds(song)+2*beat;
    if(total>70) throw new Error('Capture exceeds the bounded recording length.');
    for(let b=0;b<song.meter;b++) schedulePulse(context,start+.5+b*beat);
    if(audibleClick) for(let b=0;b<song.totalTicks/4;b++) schedulePulse(context,start+pre+b*beat);
    const input=context.createMediaStreamSource(stream);
    const noiseEnd=Math.round(.45*context.sampleRate), takeStart=Math.round(pre*context.sampleRate);
    // This interval is discarded before either analysis or scoring. Keep all retained samples strict
    // and keep the scheduled capture timeline: no shifting, interpolation or silence in the take.
    const samples=await collectWindow(context,input,start,total,local.signal,(time,rms)=> {
      onPhase(time<.5?'Quiet room check':time<pre?`Count in: ${Math.ceil((pre-time)/beat)}`:'Recording');
      onMeter?.(Math.max(0,time-pre),rms);
    }, {from:noiseEnd,to:takeStart});
    if(interrupted) throw new Error('The microphone disconnected during recording.');
    const id=crypto.randomUUID();
    const verified=calibration.status==='calibrated' && sameIdentity(calibration.identity,identity) ? calibration :
      {status:'unavailable' as const,reason:'Timing is practice unless this exact microphone, output and audible cue path has been calibrated.'};
    return {ok:true,value:{id,song,rulesVersion:RULES.version,pcm:{id,samples:samples.slice(takeStart),sampleRate:context.sampleRate},
      noise:{id:`${id}:noise`,samples:samples.slice(0,noiseEnd),sampleRate:context.sampleRate},identity,calibration:verified}};
  } catch(error) {return audioFailure(interrupted?new Error('The microphone disconnected during recording.'):error,signal);}
  finally {signal.removeEventListener('abort',cancel);if(stream)stopStream(stream);if(context&&context.state!=='closed')await context.close().catch(()=>undefined);}
}
export async function calibrateAudio(signal:AbortSignal):Promise<Result<Calibration>> {
  let context:AudioContext|undefined,stream:MediaStream|undefined;
  try {
    context=new AudioContext();await abortable(context.resume(),signal);
    stream=await acquireMicrophone(signal);await abortable(prepareCollector(context),signal);
    const identity=identityFor(context,stream,true), start=context.currentTime+.15, expected=[.4,1.1,1.8,2.5];
    expected.forEach(t=>schedulePulse(context!,start+t));
    const samples=await collectWindow(context,context.createMediaStreamSource(stream),start,3.1,signal);
    const observed=detectCalibrationPulses(samples,context.sampleRate,expected);
    return observed.ok?measureCalibration(expected,observed.value,identity):observed;
  } catch(error) {return audioFailure(error,signal);}
  finally {if(stream)stopStream(stream);if(context&&context.state!=='closed')await context.close().catch(()=>undefined);}
}
