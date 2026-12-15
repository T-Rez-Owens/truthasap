import type { Analysis,Alignment,CapturedTake,PitchEvidence,PitchFrame,RenderedTake,Result,RhythmEvidence,Verification } from './types';
import { failure } from './types';
import { beatSeconds,tickSeconds } from './song';
import { RULES } from './rules';
function frameAt(frames:readonly PitchFrame[],time:number):PitchFrame|undefined {
 let lo=0,hi=frames.length-1;
 while(lo<=hi){const mid=(lo+hi)>>>1,f=frames[mid]!;if(time<f.start)hi=mid-1;else if(time>=f.end)lo=mid+1;else return f;}return undefined;
}
export function verifyRepair(take:CapturedTake,original:Analysis,alignment:Alignment,rendered:RenderedTake,output:Analysis):Result<Verification>{
 const bad=(reason:string)=>failure('VERIFICATION_FAILED','repaired-audio verification',reason,'Keep the original; retry repair without changing songs.',{takeId:take.id,sourceId:take.pcm.id,outputId:rendered.pcm.id});
 if(original.pcmId!==take.pcm.id||alignment.program.sourcePcmId!==take.pcm.id||rendered.sourcePcmId!==take.pcm.id||rendered.programId!==alignment.program.id||output.pcmId!==rendered.pcm.id||rendered.pcm.id===take.pcm.id||take.rulesVersion!==RULES.version)return bad('Source, program, output or scoring identity does not match.');
 if(Math.abs(output.duration-alignment.program.durationSeconds)>.01||rendered.pcm.samples.some(x=>!Number.isFinite(x)))return bad('The repaired buffer has an invalid duration or samples.');
 const pitch:PitchEvidence[]=[],rhythm:RhythmEvidence[]=[],used=new Set<string>();
 const beat=beatSeconds(take.song),tol=Math.max(.06,.1*beat);
 const songOffset=alignment.program.songOffsetSeconds??0;
 for(const m of alignment.mappings){
  const note=take.song.events.find(n=>n.id===m.noteId);if(!note||note.midi===null)return bad('Mapped note is missing from the captured song.');
  const span=alignment.program.spans.find(s=>s.id===m.noteId);if(!span)return bad('Mapped source span is missing from the rendered program.');
  for(const f of output.frames){
   const start=Math.max(f.start,span.targetStart),end=Math.min(f.end,span.targetEnd);if(end<=start||f.midi===null)continue;
   const sourceTime=span.sourceStart+((start+end)/2-span.targetStart)/(span.targetEnd-span.targetStart)*(span.sourceEnd-span.sourceStart);
   const source=frameAt(original.frames,sourceTime);if(!source||source.midi===null)continue;
   pitch.push({start,duration:end-start,sourceMidi:source.midi,targetMidi:note.midi,outputMidi:f.midi,qualified:!source.clipped&&!f.clipped&&source.clarity>=RULES.minClarity&&f.clarity>=RULES.minClarity&&Math.abs(f.midi-note.midi)<=RULES.pitchTolerance});
  }
  const before=original.events.find(e=>e.id===m.eventId);
  const candidates=output.events.filter(e=>e.confident&&!used.has(e.id)&&Math.abs(e.start-span.targetStart)<=tol&&Math.abs(e.end-span.targetEnd)<=tol);
  const after=candidates.length===1?candidates[0]:undefined;
  if(before&&after&&m.naturalBoundary){used.add(after.id);rhythm.push({noteId:m.noteId,weight:m.targetEnd-m.targetStart,
   // The same shifted target applies to both measured playbacks: moving only the reference is not repair.
   sourceStart:before.start-songOffset,targetStart:m.targetStart,outputStart:after.start-songOffset,
   sourceDuration:before.end-before.start,targetDuration:m.targetEnd-m.targetStart,outputDuration:after.end-after.start,naturalBoundary:true,qualified:before.confident&&after.confident});}
 }
 pitch.sort((a,b)=>a.start-b.start);
 return {ok:true,value:{takeId:take.id,songId:take.song.id,rulesVersion:take.rulesVersion,wholeDuration:tickSeconds(take.song,take.song.soundingTicks),beatSeconds:beat,pitch,rhythm,calibration:take.calibration}};
}
