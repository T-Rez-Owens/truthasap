import { analyzePcm } from './analysis';
import type { Pcm } from './types';
const workerScope=globalThis as unknown as {onmessage:((e:MessageEvent<{id:string;pcm:Pcm;noise:Pcm}>)=>void)|null;postMessage:(data:unknown)=>void};
workerScope.onmessage=event=>{const {id,pcm,noise}=event.data;workerScope.postMessage({id,result:analyzePcm(pcm,noise)});};
