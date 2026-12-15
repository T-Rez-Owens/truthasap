import type { CapturedTake,Progress,RepairResult,Result,Alignment,RenderProgram } from './types';
import { failure } from './types';
import { analyzeInWorker } from './worker-client';
import { alignTake } from './alignment';
import { renderRecordedPcm,validateProgram } from './audio/render';
import { verifyRepair } from './verification';
import { scoreRepair } from './scoring';
export async function repairTake(take:CapturedTake,signal:AbortSignal,onProgress:(p:Progress)=>void):Promise<Result<RepairResult>>{
 const progress=(stage:Progress['stage'],fraction:number)=>onProgress({takeId:take.id,stage,fraction});
 progress('analyze',0);const original=await analyzeInWorker(take.pcm,take.noise,signal);if(!original.ok)return original;
 progress('align',.2);const alignment=alignTake(take.song,take,original.value);if(!alignment.ok)return alignment;
 progress('render',.4);const rendered=await renderRecordedPcm(take.pcm,alignment.value.program,signal);if(!rendered.ok)return rendered;
 progress('verify',.8);const output=await analyzeInWorker(rendered.value.pcm,take.noise,signal);if(!output.ok)return output;
 const verification=verifyRepair(take,original.value,alignment.value,rendered.value,output.value);if(!verification.ok)return verification;
 if(signal.aborted)return failure('CANCELLED','repair','Repair cancelled.','Try another take.');
 progress('score',1);return {ok:true,value:{take,original:original.value,output:output.value,alignment:alignment.value,rendered:rendered.value,verification:verification.value,bill:scoreRepair(verification.value)}};
}
export function makeAuditionProgram(take:CapturedTake,alignment:Alignment,strength:number):Result<RenderProgram>{
 if(!Number.isFinite(strength)||strength<0||strength>1)return failure('RENDER_FAILED','audition','Rescue strength must be between zero and one.','Use the rescue slider.');
 const spans=alignment.program.spans.map(s=>({...s,targetStart:s.sourceStart*(1-strength)+s.targetStart*strength,targetEnd:s.sourceEnd*(1-strength)+s.targetEnd*strength,semitones:s.semitones*strength}));
 const program:RenderProgram={...alignment.program,id:`${take.id}:audition:${strength}`,durationSeconds:take.pcm.samples.length/take.pcm.sampleRate*(1-strength)+alignment.program.durationSeconds*strength,songOffsetSeconds:(alignment.program.songOffsetSeconds??0)*strength,spans};
 const valid=validateProgram(take.pcm,program);return valid.ok?{ok:true,value:program}:valid;
}
