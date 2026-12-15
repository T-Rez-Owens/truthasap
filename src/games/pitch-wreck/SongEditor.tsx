import type { Result,Song } from './types';
import { PRESETS } from './presets';
import { songSeconds,songText,songWarnings,transposeSong } from './song';
import { ScoreView } from './ScoreView';
export function SongEditor({text,change,parsed,disabled}:{text:string;change:(text:string)=>void;parsed:Result<Song>;disabled:boolean}){
 const transpose=(steps:number)=>{if(parsed.ok){const moved=transposeSong(parsed.value,steps);if(moved.ok)change(songText(moved.value));}};
 return <section className="pw-panel"><h2><span>01</span> Write the song</h2>
 <div className="pw-controls"><label>Starter melody <select disabled={disabled} value="" onChange={e=>{const p=PRESETS.find(p=>p.id===e.target.value);if(p)change(p.text);}}><option value="">Choose a melody…</option>{PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <button disabled={disabled||!parsed.ok} onClick={()=>transpose(-12)}>Octave down</button><button disabled={disabled||!parsed.ok} onClick={()=>transpose(12)}>Octave up</button></div>
 <label className="pw-editor-label" htmlFor="pw-song">Note names and rhythm</label><textarea id="pw-song" spellCheck={false} rows={6} value={text} disabled={disabled} onChange={e=>change(e.target.value)} aria-describedby="pw-syntax"/>
 <p id="pw-syntax" className="pw-muted">C4:1 = middle C for one beat. R:1 = rest. Use F#4 or Bb4; separate measures with |.</p>
 {parsed.ok?<><p>{parsed.value.events.filter(e=>e.midi!==null).length} notes · {parsed.value.tempo} BPM · {songSeconds(parsed.value).toFixed(1)} seconds</p>{songWarnings(parsed.value).map(w=><p className="pw-warning" key={w}>{w}</p>)}<ScoreView song={parsed.value}/></>:<p className="pw-warning" role="alert">{parsed.error.reason} {typeof parsed.error.evidence.line==='number'?`Line ${parsed.error.evidence.line}, column ${parsed.error.evidence.column}.`:''}</p>}
 </section>;
}
