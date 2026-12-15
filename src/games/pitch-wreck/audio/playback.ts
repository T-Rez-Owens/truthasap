import type { Pcm,Result,Song } from '../types';
import { failure } from '../types';
import { midiHz } from '../rules';
import { songSeconds,tickSeconds } from '../song';
import { abortable } from './collect';
export function referencePcm(song:Song,sampleRate=48000):Pcm {
 const samples=new Float32Array(Math.round(songSeconds(song)*sampleRate));
 for(const event of song.events){if(event.midi===null)continue;const start=Math.round(tickSeconds(song,event.startTick)*sampleRate),length=Math.round(tickSeconds(song,event.durationTicks)*sampleRate),hz=midiHz(event.midi);
  for(let i=0;i<length&&start+i<samples.length;i++){const t=i/sampleRate,envelope=Math.min(1,t/.01,(length-i)/sampleRate/.025);samples[start+i]=.17*envelope*(Math.sin(2*Math.PI*hz*t)+.2*Math.sin(4*Math.PI*hz*t));}}
 return {id:`reference:${song.id}`,samples,sampleRate};
}
export async function playPcm(pcm:Pcm,signal:AbortSignal,from=0,until=pcm.samples.length/pcm.sampleRate):Promise<Result<void>>{
 let context:AudioContext|undefined;
 try{
  if(signal.aborted)throw new Error('CANCELLED');
  if(!Number.isFinite(from)||!Number.isFinite(until)||from<0||until<=from||until>pcm.samples.length/pcm.sampleRate+.001||pcm.samples.some(x=>!Number.isFinite(x)))throw new Error('Invalid audio interval.');
  context=new AudioContext({sampleRate:pcm.sampleRate});await abortable(context.resume(),signal);
  const buffer=context.createBuffer(1,pcm.samples.length,pcm.sampleRate);buffer.getChannelData(0).set(pcm.samples);
  const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);
  await new Promise<void>((resolve,reject)=>{const abort=()=>{source.stop();reject(new Error('CANCELLED'));};source.onended=()=>{signal.removeEventListener('abort',abort);source.disconnect();resolve();};signal.addEventListener('abort',abort,{once:true});source.start(0,from,until-from);});
  return {ok:true,value:undefined};
 }catch(error){return failure(signal.aborted?'CANCELLED':'AUDIO_UNSUPPORTED','playback',error instanceof Error?error.message:String(error),'Keep your take and retry playback.');}
 finally{if(context&&context.state!=='closed')await context.close().catch(()=>undefined);}
}
export function previewSong(song:Song,signal:AbortSignal):Promise<Result<void>>{return playPcm(referencePcm(song),signal);}
