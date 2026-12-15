import type { Analysis,Pcm,Result } from './types';
import { failure } from './types';
export function analyzeInWorker(pcm:Pcm,noise:Pcm,signal:AbortSignal):Promise<Result<Analysis>>{
 return new Promise(resolve=>{
  if(signal.aborted){resolve(failure('CANCELLED','analysis worker','Analysis cancelled.','Try another take.'));return;}
  const worker=new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'}),id=crypto.randomUUID();
  let settled=false;
  const finish=(result:Result<Analysis>)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();resolve(result);};
  const abort=()=>finish(failure('CANCELLED','analysis worker','Analysis cancelled.','Try another take.'));
  const timer=setTimeout(()=>finish(failure('NO_USABLE_VOICE','analysis worker','Audio analysis did not finish.','Keep the original and try a shorter take.')),60000);
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=event=>finish(failure('NO_USABLE_VOICE','analysis worker',event.message,'Keep the original and reload the game.'));
  worker.onmessage=event=>{if(event.data.id===id)finish(event.data.result as Result<Analysis>);};
  // Keep the only dry buffer: structured cloning, not transferring its ownership.
  worker.postMessage({id,pcm,noise});
 });
}
