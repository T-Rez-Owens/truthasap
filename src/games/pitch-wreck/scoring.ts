import type { MetricScore, RepairBill, Verification } from './types';
import { clamp, RULES } from './rules';
const normalized = (work: number, deadband: number, cap: number): number => clamp((work-deadband)/(cap-deadband));
const useful = (source:number,target:number,output:number):number => Math.min(Math.abs(output-source),Math.max(0,Math.abs(source-target)-Math.abs(output-target)));
function notScored(explanation:string):MetricScore { return {points:null,coverage:0,status:'not-scored',eligible:false,explanation}; }
function metric(weight:number,work:number,total:number,practice=false):MetricScore {
  if (!(weight>0)) return notScored('No independently verified recovery for this metric.');
  const coverage=clamp(weight/total), eligible=coverage+1e-9>=RULES.coverageThreshold && !practice;
  return {points:Math.round(clamp(work/total)*1000),coverage,eligible,
    status:practice?'practice':eligible?'scored':'partial',
    explanation:practice?'Practice: device timing is not calibrated.':eligible?'Points measure verified repair, not loudness or computer time.':'Partial rescue: at least 60% recovery is needed for competition.'};
}
export function scoreRepair(e:Verification):RepairBill {
  const invalid=()=>({pitch:notScored('Invalid verification evidence.'),rhythm:notScored('Invalid verification evidence.')});
  if (!Number.isFinite(e.wholeDuration)||e.wholeDuration<=0||!Number.isFinite(e.beatSeconds)||e.beatSeconds<=0) return invalid();
  let pitchWeight=0,pitchWork=0,lastEnd=-Infinity;
  for(const p of e.pitch){
    if (![p.start,p.duration,p.sourceMidi,p.targetMidi,p.outputMidi].every(Number.isFinite)||p.duration<=0||p.start<lastEnd-1e-6) return invalid();
    lastEnd=p.start+p.duration;
    if(!p.qualified||Math.abs(p.outputMidi-p.targetMidi)>RULES.pitchTolerance) continue;
    pitchWeight+=p.duration;
    pitchWork+=p.duration*normalized(useful(p.sourceMidi,p.targetMidi,p.outputMidi),RULES.pitchDeadband,RULES.pitchCap);
  }
  let rhythmWeight=0,rhythmWork=0;const seen=new Set<string>();
  const tolerance=Math.max(.06,.1*e.beatSeconds);
  for(const r of e.rhythm){
    if(seen.has(r.noteId)||![r.weight,r.sourceStart,r.targetStart,r.outputStart,r.sourceDuration,r.targetDuration,r.outputDuration].every(Number.isFinite)||Math.min(r.weight,r.sourceDuration,r.targetDuration,r.outputDuration)<=0) return invalid();
    seen.add(r.noteId);
    if(!r.qualified||!r.naturalBoundary||Math.abs(r.outputStart-r.targetStart)>tolerance||Math.abs(r.outputStart+r.outputDuration-r.targetStart-r.targetDuration)>tolerance) continue;
    // Verification puts both observed onsets on the same song-relative playback clock.
    const onset=normalized(useful(r.sourceStart/e.beatSeconds,r.targetStart/e.beatSeconds,r.outputStart/e.beatSeconds),RULES.rhythmDeadband,RULES.rhythmCap);
    const duration=normalized(useful(Math.log2(r.sourceDuration),Math.log2(r.targetDuration),Math.log2(r.outputDuration)),RULES.rhythmDeadband,RULES.rhythmCap);
    rhythmWeight+=r.weight;rhythmWork+=r.weight*(RULES.onsetWeight*onset+RULES.durationWeight*duration);
  }
  if(pitchWeight>e.wholeDuration+1e-6||rhythmWeight>e.wholeDuration+1e-6) return invalid();
  return {pitch:metric(pitchWeight,pitchWork,e.wholeDuration),rhythm:metric(rhythmWeight,rhythmWork,e.wholeDuration,e.calibration.status!=='calibrated')};
}
