import { PitchDetector } from 'pitchy';
import type { Analysis, ObservedEvent, Pcm, PitchFrame, Result } from './types';
import { failure } from './types';
import { hzMidi, median, RULES } from './rules';
export function analyzePcm(pcm:Pcm,noise:Pcm):Result<Analysis>{
 const bad=(reason:string)=>failure('NO_USABLE_VOICE','audio analysis',reason,'Keep your original; record again after the quiet-room pre-roll.',{pcmId:pcm.id});
 if(!pcm.samples.length||!Number.isFinite(pcm.sampleRate)||pcm.sampleRate<8000||pcm.sampleRate>192000||pcm.samples.length>pcm.sampleRate*75||pcm.samples.some(x=>!Number.isFinite(x)))return bad('Invalid captured samples or sample rate.');
 if(noise.sampleRate!==pcm.sampleRate||noise.samples.length<pcm.sampleRate*.1||noise.samples.some(x=>!Number.isFinite(x)||Math.abs(x)>=.999))return bad('Noise-floor measurement is missing or clipped.');
 const noiseRms=Math.sqrt(noise.samples.reduce((sum,x)=>sum+x*x,0)/noise.samples.length);
 if(!Number.isFinite(noiseRms)||noiseRms<=0||noiseRms>.1)return bad('The quiet pre-roll could not establish a usable noise floor.');
 const rate=pcm.sampleRate,hop=Math.max(1,Math.round(rate*RULES.hopSeconds));
 const size=Math.round(rate*RULES.windowSeconds),half=Math.floor(size/2);
 const detector=PitchDetector.forFloat32Array(size),window=new Float32Array(size);
 const frames:PitchFrame[]=[],active:{start:number;end:number}[]=[];
 let voiced=0,clippedSamples=0,regionStart:number|null=null;
 const threshold=noiseRms*10**(RULES.noiseMarginDb/20);
 for(let at=0;at<pcm.samples.length;at+=hop){
  const end=Math.min(at+hop,pcm.samples.length);let energy=0,clipped=0;
  for(let i=at;i<end;i++){const x=pcm.samples[i]!;energy+=x*x;if(Math.abs(x)>=.999)clipped++;}
  const rms=Math.sqrt(energy/(end-at)),isClipped=clipped/(end-at)>=RULES.clippingFraction;clippedSamples+=clipped;
  if(rms>=threshold&&!isClipped){if(regionStart===null)regionStart=at/rate;}
  else if(regionStart!==null){active.push({start:regionStart,end:at/rate});regionStart=null;}
  const center=Math.floor((at+end)/2),left=center-half;
  let midi:number|null=null,clarity=0;
  if(left>=0&&left+size<=pcm.samples.length&&rms>=threshold&&!isClipped){
   window.set(pcm.samples.subarray(left,left+size));const [hz,c]=detector.findPitch(window,rate);clarity=c;
   const clippedWindow=window.reduce((n,x)=>n+(Math.abs(x)>=.999?1:0),0)/size;
   if(Number.isFinite(hz)&&hz>=RULES.minHz&&hz<=RULES.maxHz&&c>=RULES.minClarity&&clippedWindow<RULES.clippingFraction){midi=hzMidi(hz);voiced+=end-at;}
  }
  frames.push({start:at/rate,end:end/rate,midi,clarity,rms,clipped:isClipped});
 }
 if(regionStart!==null)active.push({start:regionStart,end:pcm.samples.length/rate});
 const events:ObservedEvent[]=[];
 for(const region of active){
  const stable=frames.filter(f=>f.start>=region.start+.02&&f.end<=region.end-.02&&f.midi!==null);
  if(stable.length<3)continue;
  let start=region.start,group:number[]=[],candidate:{start:number;end:number;midi:number}[]=[];
  const emit=(end:number)=>{const pitch=median(group);if(end-start>=.05&&Number.isFinite(pitch))events.push({id:`e${events.length}`,start,end,midi:pitch,confident:true});};
  for(const frame of stable){const pitch=frame.midi!;
   if(group.length>=3&&Math.abs(pitch-median(group.slice(-15)))>1.5){
    const previous=candidate.at(-1);
    // Require three consecutive measured hops, not every transitional observation since
    // the last stable pitch. A fleeting intermediate frame must age out of the window.
    if(previous&&frame.start>previous.end+1e-6)candidate=[];
    candidate.push({start:frame.start,end:frame.end,midi:pitch});
    if(candidate.length>3)candidate.shift();
    const pitches=candidate.map(f=>f.midi);
    if(candidate.length===3&&Math.max(...pitches)-Math.min(...pitches)<.6){
     const boundary=candidate[0]!.start;
     emit(boundary);start=boundary;group=pitches;candidate=[];
    }
   }else{if(candidate.length){group.push(...candidate.map(f=>f.midi));candidate=[];}group.push(pitch);}
  }
  group.push(...candidate.map(f=>f.midi));emit(region.end);
 }
 return {ok:true,value:{pcmId:pcm.id,frames,events,voicedFraction:voiced/pcm.samples.length,clippedFraction:clippedSamples/pcm.samples.length,noiseRms,duration:pcm.samples.length/rate}};
}
