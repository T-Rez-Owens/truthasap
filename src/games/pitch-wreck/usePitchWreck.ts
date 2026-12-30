import { useEffect,useMemo,useRef,useState } from 'react';
import { PRESETS } from './presets';
import { parseSong } from './song';
import { failure } from './types';
import type { Calibration,CapturedTake,Failure,Pcm,Progress,RepairResult,Result } from './types';
import { captureTake,calibrateAudio } from './audio/capture';
import { playPcm,referencePcm } from './audio/playback';
import { encodeWav } from './audio/wav';
import { renderAuditionPcm } from './audio/render';
import { makeAuditionProgram,repairTake } from './repair';
import { addSessionRow,sessionRow,type SessionRow } from './session';
import { DEMO_PLAYER,DEMO_PRESET_ID,synthDemoTake } from './demo-take';
export const isDemoTake=(take:CapturedTake|undefined)=>!!take?.id.startsWith('demo-');
const UNCALIBRATED:Calibration={status:'unavailable',reason:'Not calibrated. Rhythm results stay in practice mode.'};
export function usePitchWreck(){
 const [text,setText]=useState<string>(PRESETS[0].text),parsed=useMemo(()=>parseSong(text),[text]);
 const [recording,setRecording]=useState<{take:CapturedTake;player:string}>(),[result,setResult]=useState<RepairResult>();
 const take=recording?.take;
 const [rescueStage,setRescueStage]=useState<Progress['stage']>();
 const [error,setError]=useState<Failure>(),[busy,setBusy]=useState(false),[phase,setPhase]=useState('Ready to make a mess');
 const [meter,setMeter]=useState(0),[time,setTime]=useState(0),[calibration,setCalibration]=useState<Calibration>(UNCALIBRATED);
 const [audibleClick,setAudibleClick]=useState(false),[player,setPlayer]=useState(''),[rows,setRows]=useState<readonly SessionRow[]>([]);
 const [strength,setStrength]=useState(1),[audition,setAudition]=useState<Pcm>();
 const active=useRef<AbortController|null>(null),generation=useRef(0),mounted=useRef(true),urls=useRef(new Set<string>());
 useEffect(()=>{mounted.current=true;const changed=()=>{setCalibration({status:'unavailable',reason:'Audio devices changed. Calibrate this signal path again.'});};
 navigator.mediaDevices?.addEventListener('devicechange',changed);
 return()=>{mounted.current=false;generation.current++;active.current?.abort();navigator.mediaDevices?.removeEventListener('devicechange',changed);urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();};},[]);
 function stop(){generation.current++;active.current?.abort();active.current=null;setBusy(false);setMeter(0);setRescueStage(undefined);setPhase('Stopped; your original remains available');}
 async function run<T>(label:string,work:(signal:AbortSignal,valid:()=>boolean)=>Promise<Result<T>>,accept:(value:T)=>void){
  active.current?.abort();const controller=new AbortController(),ticket=++generation.current;active.current=controller;
  const valid=()=>mounted.current&&generation.current===ticket&&!controller.signal.aborted;
  setError(undefined);setBusy(true);setPhase(label);
  try{const outcome=await work(controller.signal,valid);if(!valid())return;if(outcome.ok){accept(outcome.value);setPhase('Ready');}else{setError(outcome.error);setPhase(outcome.error.code==='CANCELLED'?'Stopped':'Needs attention');}}
  catch(reason){if(valid())setError(failure('AUDIO_UNSUPPORTED','game audio operation',reason instanceof Error?reason.message:String(reason),'Keep your original; retry on localhost or HTTPS.').error);}
  finally{if(mounted.current&&generation.current===ticket){setBusy(false);setMeter(0);setRescueStage(undefined);active.current=null;}}
 }
 function record(){if(!parsed.ok||busy)return;const song=parsed.value,recordedBy=player.trim().slice(0,24)||'Mystery musician';setTime(0);
  void run('Preparing microphone',(signal,valid)=>captureTake(song,calibration,signal,p=>{if(valid())setPhase(p);},audibleClick,(t,r)=>{if(valid()){setTime(t);setMeter(r);}}),value=>{
   setRecording({take:value,player:recordedBy});setResult(undefined);setAudition(undefined);
  });
 }
 function rescue(){if(!recording||busy)return;const {take:captured,player:recordedBy}=recording;setResult(undefined);setAudition(undefined);setStrength(1);setRescueStage('analyze');
  void run('Analyzing your performance',(signal,valid)=>repairTake(captured,signal,p=>{if(valid())setRescueStage(p.stage);}),value=>{setResult(value);
   // A synthesized demo singer never joins the session leaderboard.
   if(!isDemoTake(captured))setRows(old=>addSessionRow(old,sessionRow(value,recordedBy)));});
 }
 // No microphone needed: a synthesized off-key singer goes through the real Rescue.
 function loadDemo(){if(busy)return;const preset=PRESETS.find(p=>p.id===DEMO_PRESET_ID)??PRESETS[0];const song=parseSong(preset.text);if(!song.ok)return;
  setText(preset.text);const demo=synthDemoTake(song.value);setRecording({take:demo,player:DEMO_PLAYER});setResult(undefined);setAudition(undefined);setStrength(1);setRescueStage('analyze');
  void run('Rescuing the demo singer',(signal,valid)=>repairTake(demo,signal,p=>{if(valid())setRescueStage(p.stage);}),setResult);
 }
 function calibrate(){if(busy)return;setCalibration(UNCALIBRATED);void run('Listen for four calibration pulses',signal=>calibrateAudio(signal),value=>{setCalibration(value);if(value.status==='calibrated')setAudibleClick(true);});}
 function play(kind:'original'|'repaired'|'reference',from?:number,until?:number){
  const pcm=kind==='original'?take?.pcm:kind==='repaired'?result?.rendered.pcm:(parsed.ok?referencePcm(parsed.value):undefined);
  if(!pcm)return;void run(`Playing ${kind}`,signal=>playPcm(pcm,signal,from,until),()=>undefined);
 }
 function hearAudition(){if(!take||!result||busy)return;if(strength===0){play('original');return;}if(strength===1){play('repaired');return;}
  const program=makeAuditionProgram(take,result.alignment,strength);if(!program.ok){setError(program.error);return;}
  void run('Rendering partial rescue',async (signal,valid)=>{const rendered=await renderAuditionPcm(take.pcm,program.value,signal);if(!rendered.ok)return rendered;if(!valid())return failure('CANCELLED','audition','Audition cancelled.','Choose a rescue strength and try again.');const played=await playPcm(rendered.value.pcm,signal);return played.ok?{ok:true,value:rendered.value.pcm}:played;},setAudition);
 }
 function exportAudio(kind:'original'|'repaired'){
  const pcm=kind==='original'?take?.pcm:result?.rendered.pcm;if(!pcm)return;
  try{const url=URL.createObjectURL(new Blob([encodeWav(pcm)],{type:'audio/wav'}));urls.current.add(url);const a=document.createElement('a');a.href=url;a.download=`pitch-wreck-${kind}.wav`;a.click();setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);}
  catch(reason){setError(failure('VERIFICATION_FAILED','WAV export',String(reason),'Keep the take and retry.').error);}
 }
 function deleteTake(){stop();setRecording(undefined);setResult(undefined);setAudition(undefined);setError(undefined);setTime(0);setPhase('Ready to make a mess');}
 function clearSession(){deleteTake();setRows([]);setPlayer('');}
 return {text,setText,parsed,take,recordedBy:recording?.player,result,error,busy,phase,rescueStage,meter,time,calibration,audibleClick,setAudibleClick,player,setPlayer,rows,strength,setStrength,audition,record,rescue,loadDemo,isDemo:isDemoTake(take),calibrate,play,hearAudition,exportAudio,deleteTake,clearSession,stop};
}
