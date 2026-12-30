import type { Alignment,Analysis,CapturedTake,NoteMapping,RenderSpan,Result,Song,SongEvent } from './types';
import { failure } from './types';
import { beatSeconds,songSeconds,tickSeconds } from './song';
import { fullTakeTimeline } from './full-take';
import { RULES } from './rules';
interface Match { readonly i:number;readonly j:number;readonly count:number }
interface Path { readonly cost:number;readonly matches:readonly Match[];readonly missing:readonly number[];readonly extras:readonly number[] }
export function alignTake(song:Song,take:CapturedTake,analysis:Analysis):Result<Alignment>{
 const bad=(reason:string)=>failure('ALIGNMENT_UNPROVEN','note alignment',reason,'Listen to the original, then try clearer syllables or a shorter melody.',{takeId:take.id,observedNotes:analysis.events.length});
 if(song.id!==take.song.id||analysis.pcmId!==take.pcm.id)return bad('The song or recording identity changed.');
 const notes=song.events.filter((n):n is SongEvent & {midi:number}=>n.midi!==null),events=analysis.events.filter(e=>e.confident);
 if(!events.length)return bad('No confidently voiced note regions were detected.');
 if(events.length>128)return bad('Too many fragmented voice regions to match safely.');
 const beat=beatSeconds(song),delay=take.calibration.status==='calibrated'?take.calibration.delaySeconds:0;
 const grid:Path[][][]=Array.from({length:notes.length+1},()=>Array.from({length:events.length+1},()=>[]));
 grid[0]![0]!.push({cost:0,matches:[],missing:[],extras:[]});
 const offer=(i:number,j:number,path:Path)=>{const cell=grid[i]![j]!;cell.push(path);cell.sort((a,b)=>a.cost-b.cost);if(cell.length>2)cell.length=2;};
 for(let i=0;i<=notes.length;i++)for(let j=0;j<=events.length;j++)for(const path of [...grid[i]![j]!]){
  if(i<notes.length)offer(i+1,j,{...path,cost:path.cost+2,missing:[...path.missing,i]});
  if(j<events.length)offer(i,j+1,{...path,cost:path.cost+2,extras:[...path.extras,j]});
  const event=events[j],note=notes[i];if(!event||!note)continue;
  for(let count=1;count<=Math.min(notes.length-i,16);count++){
   const group=notes.slice(i,i+count),last=group.at(-1)!;
   if(group.some((n,k)=>k>0&&group[k-1]!.startTick+group[k-1]!.durationTicks!==n.startTick))break;
   const targetStart=tickSeconds(song,note.startTick),targetEnd=tickSeconds(song,last.startTick+last.durationTicks);
   const ratio=(event.end-event.start)/(targetEnd-targetStart);
   if(ratio<.5-1e-6||ratio>2+1e-6||group.some(n=>Math.abs(n.midi-event.midi)>24))continue;
   const cost=Math.abs(event.start-delay-targetStart)/beat+Math.abs(Math.log2(ratio))+.25*(count-1);
   offer(i+count,j+1,{...path,cost:path.cost+cost,matches:[...path.matches,{i,j,count}]});
  }
 }
 const solutions=grid[notes.length]![events.length]!,best=solutions[0];
 if(!best||!best.matches.length)return bad('No order-preserving repair fits the supported pitch/rate limits.');
 const second=solutions[1];
 if(second&&second.cost-best.cost<.15&&JSON.stringify(second.matches)!==JSON.stringify(best.matches))return bad('Two different note mappings are equally plausible.');
 const mappings:NoteMapping[]=[],spans:RenderSpan[]=[];
 for(const match of best.matches){
  const event=events[match.j]!,group=notes.slice(match.i,match.i+match.count),total=group.reduce((n,e)=>n+e.durationTicks,0);let used=0;
  for(const note of group){
   const sourceStart=event.start+(event.end-event.start)*used/total;used+=note.durationTicks;
   const sourceEnd=event.start+(event.end-event.start)*used/total;
   const map:NoteMapping={noteId:note.id,eventId:event.id,sourceStart,sourceEnd,targetStart:tickSeconds(song,note.startTick),targetEnd:tickSeconds(song,note.startTick+note.durationTicks),naturalBoundary:match.count===1};
   mappings.push(map);spans.push({id:note.id,...map,semitones:note.midi-event.midi});
  }
 }
 return {ok:true,value:{program:{id:`${take.id}:full`,sourcePcmId:take.pcm.id,...fullTakeTimeline(take.pcm,spans,songSeconds(song),analysis.noiseRms*10**(RULES.noiseMarginDb/20))},mappings,
  missing:best.missing.map(i=>notes[i]!.id),extras:best.extras.map(i=>events[i]!.id),warnings:mappings.some(m=>!m.naturalBoundary)?['Held audio was split for pitch repair. Those artificial boundaries cannot earn rhythm points.']:[]}};
}
