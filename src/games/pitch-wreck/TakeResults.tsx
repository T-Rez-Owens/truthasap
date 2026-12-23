import type { MetricScore,PitchFrame,RenderSpan,RepairResult } from './types';
import { songSeconds,tickSeconds } from './song';
import { ScoreView } from './ScoreView';
// Pitch frames are ordered; walk each playback span at most once.
function outputTrace(frames:readonly PitchFrame[],spans:readonly RenderSpan[]){
 const lines:{start:number;end:number;midi:number;kind:'preserved'|'output'}[]=[];
 let cursor=0;
 for(const [i,frame] of frames.entries()){
  if(frame.midi===null||i%2!==0)continue;
  while(spans[cursor]&&spans[cursor]!.targetEnd<=frame.start)cursor++;
  for(let j=cursor;spans[j]&&spans[j]!.targetStart<frame.end;j++){
   const span=spans[j]!;
   const start=Math.max(frame.start,span.targetStart),end=Math.min(frame.end,span.targetEnd);
   if(end>start)lines.push({start,end,midi:frame.midi,kind:span.preserve?'preserved':'output'});
  }
 }
 return lines;
}
function Score({title,score}:{title:string;score:MetricScore}){return <div className="pw-score-card"><h3>{title}</h3><strong>{score.points??'Not scored'}</strong><span>{score.points===null?'': '/ 1000'} · {score.status}</span><p>{Math.round(score.coverage*100)}% verified recovery</p><small>{score.explanation}</small></div>;}
export function TakeResults({result,play}:{result:RepairResult;play:(kind:'original'|'repaired'|'reference',from?:number,until?:number)=>void}){
 const songOffset=result.alignment.program.songOffsetSeconds??0;
 // Both traces use elapsed playback time; only the score is moved after repaired pre-roll.
 const duration=Math.max(songSeconds(result.take.song)+songOffset,result.original.duration,result.output.duration);
 const x=(seconds:number)=>16+seconds/duration*768;
 const tickStep=Math.max(.5,Math.ceil(duration/4));
 const ticks=Array.from({length:Math.floor(duration/tickStep)+1},(_,i)=>i*tickStep);
 const noteSpan=(id:string)=>result.alignment.program.spans.find(s=>s.id===id&&!s.preserve);
 const notes=result.take.song.events.filter(n=>n.midi!==null);
 const pitches=[...notes.map(n=>n.midi!),...result.original.frames.flatMap(f=>f.midi===null?[]:[f.midi]),...result.output.frames.flatMap(f=>f.midi===null?[]:[f.midi])];
 const min=Math.max(20,Math.min(...pitches)-3),max=Math.min(110,Math.max(...pitches)+3),y=(m:number)=>150-(m-min)/(max-min)*130;
 return <section className="pw-panel"><h2><span>04</span> The repair bill</h2><div className="pw-bill"><Score title="Pitch Chaos" score={result.bill.pitch}/><Score title="Rhythm Chaos" score={result.bill.rhythm}/></div>
 <p className="pw-muted">Two scores, two winners. Larger verified repairs earn more. Silence and failed recovery do not earn jackpots.</p>
 <details><summary>Measured pitch trails</summary><div className="pw-legend"><span>Target notes</span><span>Original pitch</span><span>Processed playback</span><span>Unchanged playback</span></div>
 <svg className="pw-trails" viewBox="0 0 800 186" role="img" aria-label="Measured pitch by elapsed playback time. Target notes start after any preserved lead-in.">
 {ticks.map(t=><g key={t} className="pw-tick"><line x1={x(t)} x2={x(t)} y1="10" y2="159"/><text x={x(t)} y="177">{t}s</text></g>)}
 {notes.map(n=>{
  const start=x(songOffset+tickSeconds(result.take.song,n.startTick));
  const width=x(tickSeconds(result.take.song,n.durationTicks))-x(0);
  return <g key={n.id}><rect x={start} y={y(n.midi!)-4} width={width} height="8" className="pw-target"/>
   {width>=30&&<text className="pw-note-label" x={start+3} y={y(n.midi!)-7}>{n.spelling}</text>}</g>;
 })}
 {result.original.frames.map((f,i)=>f.midi!==null&&i%2===0?<line key={i} x1={x(f.start)} x2={x(f.end)} y1={y(f.midi)} y2={y(f.midi)} className="pw-original"/>:null)}
 {outputTrace(result.output.frames,result.alignment.program.spans).map((f,i)=>
  <line key={i} x1={x(f.start)} x2={x(f.end)} y1={y(f.midi)} y2={y(f.midi)} className={`pw-${f.kind}`}/>)}
 </svg>
 <p className="pw-muted">This graph shows measured pitch at playback time. Processed does not mean in tune. A blank can still contain audio without a measurable pitch.</p></details>
 <ScoreView song={result.take.song} onSelectEvent={id=>{const span=noteSpan(id);if(span)play('repaired',span.targetStart,span.targetEnd);}}/>
 {result.alignment.warnings.map(w=><p className="pw-warning" key={w}>{w}</p>)}
 {songOffset>0&&<p className="pw-muted">Rescue keeps {songOffset.toFixed(2)} seconds of lead-in before the song clock.</p>}
 <details><summary>What was measured?</summary><dl className="pw-diagnostics"><dt>Recording</dt><dd>{result.take.pcm.id}</dd><dt>Repaired buffer</dt><dd>{result.rendered.pcm.id}</dd><dt>Sample rate</dt><dd>{result.take.pcm.sampleRate} Hz</dd><dt>Detected voiced audio</dt><dd>{Math.round(result.original.voicedFraction*100)}%</dd><dt>Clipped input samples</dt><dd>{(result.original.clippedFraction*100).toFixed(2)}%</dd><dt>Matched / missing / extra</dt><dd>{result.alignment.mappings.length} / {result.alignment.missing.length} / {result.alignment.extras.length}</dd><dt>Timing calibration</dt><dd>{result.take.calibration.status==='calibrated'?`${(result.take.calibration.delaySeconds*1000).toFixed(1)} ms`:result.take.calibration.reason}</dd><dt>Rendering</dt><dd>{result.rendered.mode}; original voice samples, not a replacement synthesizer</dd></dl>
 <div className="pw-note-list">{result.alignment.mappings.map(m=><span key={m.noteId}>{result.take.song.events.find(n=>n.id===m.noteId)?.spelling}: <button onClick={()=>play('original',m.sourceStart,m.sourceEnd)}>Original phrase</button> <button onClick={()=>{const span=noteSpan(m.noteId);if(span)play('repaired',span.targetStart,span.targetEnd);}}>Repaired phrase</button></span>)}</div></details></section>;
}
