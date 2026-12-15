import { cueLabel,separateBests,sessionBoard,timingLabel,type SessionRow } from './session';

function ScoreTable({ rows }: { rows:readonly SessionRow[] }) {
 return <table style={{tableLayout:'fixed',overflowWrap:'anywhere'}}><thead><tr><th scope="col">Player / cue</th><th scope="col">Pitch Chaos</th><th scope="col">Rhythm Chaos</th></tr></thead>
 <tbody>{rows.map(row=><tr key={row.id}><td>{row.player}<br /><small>{cueLabel(row.cue)}{row.cue==='audible'&&<> · {timingLabel(row.timingDelaySeconds)}</>}</small></td>
 <td>{row.bill.pitch.points??'Not scored'} <small>({row.bill.pitch.status})</small></td>
 <td>{row.bill.rhythm.points??'Not scored'} <small>({row.bill.rhythm.status})</small></td></tr>)}</tbody></table>;
}

export function SessionScoreboard({ rows,songId,takeId,onClear }:{ rows:readonly SessionRow[];songId?:string;takeId?:string;onClear:()=>void }) {
 if(!rows.length)return null;
 const {current,comparable,other}=sessionBoard(rows,songId,takeId);
 const bests=current?separateBests(comparable,current):undefined;
 return <section className="pw-panel"><h2><span>04</span> Pass-the-microphone session</h2>
 {current&&bests?<><p><strong>Scoring group: {cueLabel(current.cue)}</strong> · {current.cue==='audible'?timingLabel(current.timingDelaySeconds):'Same song, rules and audio setup'}</p>
 <p>Pitch champion: {bests.pitch?.player??'No eligible score yet'} · Rhythm champion: {bests.rhythm?.player??'No eligible score yet'}</p>
 <ScoreTable rows={comparable}/>
 {other.length>0&&<details><summary>Other setups ({other.length}) · not ranked together</summary>
 <p className="pw-muted">A different cue, timing calibration, audio setup or scoring version can change the repair. Keep those settings the same to compare turns.</p>
 <ScoreTable rows={other}/></details>}</>:<p>No scored takes for this song yet.</p>}
 <button onClick={onClear}>Clear session and recordings</button>
 <p className="pw-muted">The session keeps scores, not old recordings.</p></section>;
}
