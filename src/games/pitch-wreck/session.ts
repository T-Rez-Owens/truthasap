import type { AudioIdentity,RepairResult,RepairBill } from './types';
export interface SessionRow { readonly id:string;readonly player:string;readonly songId:string;readonly rulesVersion:string;readonly settings:string;readonly cue:AudioIdentity['cue'];readonly timingDelaySeconds:number|null;readonly bill:RepairBill }
export function sessionRow(result:RepairResult,player:string):SessionRow {
 return {id:result.take.id,player:player.trim().slice(0,24)||'Mystery musician',songId:result.take.song.id,rulesVersion:result.take.rulesVersion,
 settings:JSON.stringify(result.take.identity),cue:result.take.identity.cue,
 timingDelaySeconds:result.take.calibration.status==='calibrated'?result.take.calibration.delaySeconds:null,bill:result.bill};
}
export function addSessionRow(rows:readonly SessionRow[],row:SessionRow):readonly SessionRow[] {
 const previous=rows.find(r=>r.id===row.id);
 // Rescuing the same recording again must not transfer it to the next player.
 return [...rows.filter(r=>r.id!==row.id),previous?{...row,player:previous.player}:row].slice(-50);
}
export function separateBests(rows:readonly SessionRow[],current:SessionRow):{pitch:SessionRow|undefined;rhythm:SessionRow|undefined}{
 const comparable=rows.filter(r=>sameScoreSetup(r,current));
 return {pitch:comparable.filter(r=>r.bill.pitch.eligible).sort((a,b)=>b.bill.pitch.points!-a.bill.pitch.points!)[0],
 rhythm:comparable.filter(r=>r.bill.rhythm.eligible).sort((a,b)=>b.bill.rhythm.points!-a.bill.rhythm.points!)[0]};
}

export function sameScoreSetup(a:SessionRow,b:SessionRow):boolean {
 return a.songId===b.songId && a.rulesVersion===b.rulesVersion && a.cue===b.cue && a.settings===b.settings && a.timingDelaySeconds===b.timingDelaySeconds;
}
export function sessionBoard(rows:readonly SessionRow[],songId:string|undefined,takeId?:string) {
 const current=rows.find(r=>r.id===takeId) ?? [...rows].reverse().find(r=>r.songId===songId);
 const songRows=current?rows.filter(r=>r.songId===current.songId):[];
 return {
  current,
  comparable:current?songRows.filter(r=>sameScoreSetup(r,current)):[],
  other:current?songRows.filter(r=>!sameScoreSetup(r,current)):[],
 };
}
export const cueLabel=(cue:AudioIdentity['cue'])=>cue==='audible'?'Audible click':'Visual cue';

export function timingLabel(delaySeconds:number|null):string {
 return delaySeconds===null?'Uncalibrated timing':`Calibrated · ${(delaySeconds*1000).toFixed(2)} ms`;
}
