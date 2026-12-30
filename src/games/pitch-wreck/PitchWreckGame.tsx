import { usePitchWreck } from './usePitchWreck';
import { SongEditor } from './SongEditor';
import { RescueLab, rescueStages } from './RescueLab';
import { TakeResults } from './TakeResults';
import { cueLabel } from './session';
import { SessionScoreboard } from './SessionScoreboard';
import { songSeconds } from './song';
import { TransformationView } from './TransformationView';
import { TechniqueLabPanel } from './lab/TechniqueLab';
import { PRESETS } from './presets';
import { parseSong } from './song';
import { useEffect } from 'react';
import './pitch-wreck.css';
const query=()=>typeof location==='undefined'?new URLSearchParams():new URLSearchParams(location.search);
function songName(id:string){const preset=PRESETS.find(p=>{const song=parseSong(p.text);return song.ok&&song.value.id===id;});return preset?.name??'Your song';}
export function PitchWreckGame(){
 const game=usePitchWreck();
 // ?demo runs the demo singer on load; ?hero also opens the hero card (for screenshots).
 useEffect(()=>{if(query().has('demo')||query().has('hero'))game.loadDemo();},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const stale=game.take&&(!game.parsed.ok||game.take.song.id!==game.parsed.value.id);
 return <main className="pitch-wreck"><header className="pw-heading"><div><p className="pw-kicker">THE REVERSE-KARAOKE STUDIO</p><h1>Pitch Wreck</h1><p>Make a musical mess. Hear it rescued. Send the machine the bill.</p></div><div className="pw-local">LOCAL AUDIO<br/><small>No automatic uploads</small></div></header>
 <SongEditor text={game.text} change={game.setText} parsed={game.parsed} disabled={game.busy}/>
 <section className="pw-panel"><h2><span>02</span> Perform badly. Rescue brilliantly.</h2>
 <div className="pw-demo"><p>No microphone handy? Hear a synthesized singer butcher the first song, then watch the real Rescue fix it.</p><button disabled={game.busy} onClick={game.loadDemo}>Try the demo singer</button></div><p>Sing, hum, or use silly syllables. Clear syllables help us measure rhythm; a held hum can still earn pitch points.</p>
 <div className="pw-controls"><label>Player nickname <input maxLength={24} value={game.player} onChange={e=>game.setPlayer(e.target.value)} disabled={game.busy} placeholder="Mystery musician"/></label>
 <button disabled={game.busy||!game.parsed.ok} onClick={()=>game.play('reference')}>Play song</button><button className="pw-record" disabled={game.busy||!game.parsed.ok} onClick={game.record}>Record take</button>
 <button className="pw-rescue" disabled={game.busy||!game.take} onClick={game.rescue}>Rescue it!</button><button onClick={game.stop} disabled={!game.busy}>Stop</button></div>
 <div className="pw-status" role="status" aria-live="polite">{rescueStages.find(step=>step.id===game.rescueStage)?.label??game.phase}</div><label className="pw-meter">Microphone level <meter min={0} max={.3} value={game.meter}/></label>
 {game.phase==='Recording'&&game.parsed.ok&&<progress aria-label="Recording playhead" max={songSeconds(game.parsed.value)} value={Math.min(game.time,songSeconds(game.parsed.value))}/>}
 <p className="pw-muted">The count-in starts after a quiet-room check. Use headphones; the microphone never plays through the speakers.</p>
 <label>Recording cue <select value={game.audibleClick?'audible':'visual'} disabled={game.busy} onChange={e=>game.setAudibleClick(e.target.value==='audible')}>
 <option value="visual">Visual cue</option><option value="audible">Audible click (headphones)</option></select></label>
 <p className="pw-muted">Visual takes play the count-in without an in-take click. Audible and visual takes are ranked separately.</p>
 <details><summary>Timing calibration and headphone click</summary><p>Calibration plays four gentle pulses through the output and listens through this microphone. Unclear calibration leaves Rhythm Chaos in practice mode, not a fake zero-delay state.</p>
 <div className="pw-controls"><button disabled={game.busy} onClick={game.calibrate}>Calibrate timing</button></div>
 <p>{game.calibration.status==='calibrated'?`Calibrated delay: ${(game.calibration.delaySeconds*1000).toFixed(1)} ms. Use Audible click and keep the same audio setup for scored rhythm.`:game.calibration.reason}</p></details>
 {game.error&&<aside className="pw-warning" role="alert"><strong>{game.error.code}</strong><p>{game.error.reason}</p><p>{game.error.nextAction}</p><small>Failed boundary: {game.error.boundary}</small></aside>}
 {game.take&&<><p><strong>Recorded by {game.recordedBy}</strong> · {game.take.pcm.samples.length/game.take.pcm.sampleRate < 1?'Short take':`Recorded ${(game.take.pcm.samples.length/game.take.pcm.sampleRate).toFixed(1)} seconds`} · {game.take.pcm.sampleRate} Hz · {cueLabel(game.take.identity.cue)}. Your original is retained in this tab.</p>{stale&&<p className="pw-warning">This take belongs to the previous song. Its playback and scores use that saved song, not your current edits.</p>}
 <div className="pw-controls"><button disabled={game.busy} onClick={()=>game.play('original')}>Hear original</button><button disabled={game.busy||!game.result} onClick={()=>game.play('repaired')}>Hear repaired</button><button onClick={()=>game.exportAudio('original')}>Save original WAV</button><button disabled={!game.result} onClick={()=>game.exportAudio('repaired')}>Save repaired WAV</button><button onClick={game.deleteTake}>Delete take / pass microphone</button></div></>}
 {game.take&&<RescueLab key={game.take.id} source={game.take.pcm} song={game.take.song}
   output={game.result?.rendered.pcm} program={game.result?.alignment.program}
   stage={game.rescueStage} busy={game.busy} play={game.play}/>}
 {game.result&&<div className="pw-audition"><label>Rescue strength for audition: {Math.round(game.strength*100)}% <input type="range" min="0" max="1" step="0.25" value={game.strength} disabled={game.busy} onChange={e=>game.setStrength(Number(e.target.value))}/></label><button disabled={game.busy} onClick={game.hearAudition}>Hear this rescue strength</button><small>Auditions do not change the two scores, which use the verified full repair.</small></div>}
 </section>
 {game.result&&<TransformationView key={game.result.take.id} result={game.result} songName={songName(game.result.take.song.id)} player={game.recordedBy??'Mystery musician'} heroOpen={query().has('hero')}/>}
 {game.result&&<TechniqueLabPanel key={`lab:${game.result.take.id}`} result={game.result}/>}
 {game.result&&<TakeResults result={game.result} play={game.play}/>}
 <SessionScoreboard rows={game.rows} songId={game.parsed.ok?game.parsed.value.id:undefined} takeId={game.result?.take.id} onClear={game.clearSession}/>
 <footer className="pw-muted">One voice at a time. Robotic repairs are part of the joke. Higher volume does not earn more points.</footer></main>;
}
