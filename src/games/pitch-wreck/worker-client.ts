import type { Analysis,Pcm,Result } from './types';
import { failure } from './types';
/** Runs the same analysis on the page when a worker can't start (e.g. a single-file build). */
async function analyzeHere(pcm:Pcm,noise:Pcm,signal:AbortSignal):Promise<Result<Analysis>>{
 try{
  const { analyzePcm }=await import('./analysis');
  if(signal.aborted)return failure('CANCELLED','analysis','Analysis cancelled.','Try another take.');
  return analyzePcm(pcm,noise);
 }catch(reason){return failure('NO_USABLE_VOICE','page analysis',reason instanceof Error?reason.message:String(reason),'Keep the original and reload the game.');}
}
export function analyzeInWorker(pcm:Pcm,noise:Pcm,signal:AbortSignal):Promise<Result<Analysis>>{
 return new Promise(resolve=>{
  if(signal.aborted){resolve(failure('CANCELLED','analysis worker','Analysis cancelled.','Try another take.'));return;}
  let worker:Worker;
  try{worker=new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'});}
  catch{analyzeHere(pcm,noise,signal).then(resolve);return;}
  const id=crypto.randomUUID();let heard=false;
  let settled=false;
  const finish=(result:Result<Analysis>)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();resolve(result);};
  const abort=()=>finish(failure('CANCELLED','analysis worker','Analysis cancelled.','Try another take.'));
  const timer=setTimeout(()=>finish(failure('NO_USABLE_VOICE','analysis worker','Audio analysis did not finish.','Keep the original and try a shorter take.')),60000);
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=event=>{
   // A worker that never answered could not load; analyze on the page instead.
   if(!heard&&!settled){settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();analyzeHere(pcm,noise,signal).then(resolve);return;}
   finish(failure('NO_USABLE_VOICE','analysis worker',event.message,'Keep the original and reload the game.'));};
  worker.onmessage=event=>{heard=true;if(event.data.id===id)finish(event.data.result as Result<Analysis>);};
  // Keep the only dry buffer: structured cloning, not transferring its ownership.
  worker.postMessage({id,pcm,noise});
 });
}
