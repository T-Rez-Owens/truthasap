import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CorrectionStrip, LegendKeys, MissDumbbell, PianoRoll, rollGeometry } from './TransformationCharts';
import { HeroCard, saveHeroPng } from './HeroCard';
import { TransformVisual, saveVisualPng, useScene } from './TransformVisual';
import type { VisualMode } from './transform-canvas';
import { buildTransformation, midiName, signedText } from './transformation';
import type { RepairResult } from './types';
import './transformation.css';

export function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const VISUALS: readonly { id: VisualMode; name: string; label: string; note: string }[] = [
  { id: 'melt', name: 'Spectrogram melt', label: 'Spectrogram of the take sliding and shifting into the repaired audio',
    note: 'Brightness is loudness at each pitch: the lowest glowing line is the note, the lines above are its overtones. Each note slides in time and moves up or down as one block, because the rescue shifts and stretches whole notes. At the end you see the repaired audio itself.' },
  { id: 'magnet', name: 'Magnet lanes', label: 'Each measured pitch moment springing onto its repaired pitch',
    note: 'Each bead is one 10 ms moment the pitch detector measured. A whole note moves together, since the rescue applies one shift per note. Pink means far from the written note, mint means within reach; the lanes light up as beads arrive.' },
  { id: 'choir', name: 'Particle choir', label: 'Pitch particles rising from the waveform and gliding to the repair',
    note: 'Pitch is detected 100 times a second from 90 ms windows of the waveform: each particle is one of those readings. Brighter means a clearer pitch, bigger means louder. Then each note’s particles glide to the repair together.' },
];
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cents = (v: number | null) => v === null ? '—' : `${signedText(v)}¢`;
const ms = (v: number | null) => v === null ? '—' : `${signedText(v)} ms`;

export function TransformationView({ result, songName, player, autoPlay = true, heroOpen: heroOpenAtStart = false }:
  { result: RepairResult; songName: string; player: string; autoPlay?: boolean; heroOpen?: boolean }) {
  const model = useMemo(() => buildTransformation(result), [result]);
  const [amount, setAmount] = useState(autoPlay && !reducedMotion() ? 0 : 1);
  const [playing, setPlaying] = useState(false);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const [heroOpen, setHeroOpen] = useState(heroOpenAtStart);
  const [saving, setSaving] = useState<string>();
  const [rollRef, rollWidth] = useWidth<HTMLDivElement>(900);
  const [pairRef, pairWidth] = useWidth<HTMLDivElement>(900);
  const heroRef = useRef<SVGSVGElement>(null);
  const scene = useScene(result, model);
  const [mode, setMode] = useState<VisualMode>('melt');
  const [stageRef, stageWidth] = useWidth<HTMLDivElement>(900);
  const stageHeight = Math.round(Math.min(520, Math.max(260, stageWidth * 0.46)));
  const frame = useRef(0);
  const narrow = rollWidth < 560;
  const rollHeight = narrow ? 300 : Math.round(Math.min(460, Math.max(320, rollWidth * 0.42)));
  const dumbbellWidth = pairWidth >= 720 ? Math.floor((pairWidth - 16) / 2) : pairWidth;
  const dumbbellHeight = 64 + model.notes.length * (narrow ? 30 : 34);

  function play() {
    cancelAnimationFrame(frame.current);
    if (reducedMotion()) { setAmount(1); return; }
    const started = performance.now(), length = 2600;
    setPlaying(true);
    const step = (now: number) => {
      const u = Math.min(1, (now - started) / length);
      // Hold the wreck for a beat, then ease into the rescue.
      const v = u < 0.18 ? 0 : (u - 0.18) / 0.82;
      setAmount(v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
      if (u < 1) frame.current = requestAnimationFrame(step); else setPlaying(false);
    };
    setAmount(0);
    frame.current = requestAnimationFrame(step);
  }
  useEffect(() => {
    if (autoPlay && !reducedMotion()) { const timer = setTimeout(play, 350); return () => { clearTimeout(timer); cancelAnimationFrame(frame.current); }; }
    return () => cancelAnimationFrame(frame.current);
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  const geometry = rollGeometry(model, rollWidth, rollHeight);
  function hover(event: ReactPointerEvent<SVGSVGElement | HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width * rollWidth;
    const t = geometry.t(px);
    setHoverT(t >= 0 && t <= model.duration ? t : null);
  }
  const hovered = hoverT === null ? undefined : model.notes.find(n => hoverT >= n.start && hoverT < n.end);
  const k = model.kpis;

  async function save() {
    if (!heroRef.current) return;
    setSaving('Drawing the image…');
    try { await saveHeroPng(heroRef.current); setSaving('Saved pitch-wreck-hero.png'); }
    catch (reason) { setSaving(reason instanceof Error ? reason.message : String(reason)); }
  }
  async function saveStage() {
    if (!scene) return;
    setSaving('Drawing the image…');
    try { await saveVisualPng(scene, mode, amount, `pitch-wreck-${mode}.png`); setSaving(`Saved pitch-wreck-${mode}.png`); }
    catch (reason) { setSaving(reason instanceof Error ? reason.message : String(reason)); }
  }

  return <section className="pw-panel pw-tx" aria-label="The transformation">
    <div className="pw-tx-head">
      <div><h2><span>03</span> The transformation</h2>
        <p className="pw-muted">Your take, moved note by note onto the song: timing first, then pitch. Every line is measured from real audio.</p></div>
      <div className="pw-tx-actions">
        <button onClick={play} disabled={playing}>{playing ? 'Rescuing…' : amount < 1 ? 'Finish the rescue' : 'Replay the rescue'}</button>
        <button onClick={() => setHeroOpen(o => !o)} aria-pressed={heroOpen}>{heroOpen ? 'Hide hero card' : 'Hero card'}</button>
        <button onClick={save}>Save hero image</button>
      </div>
    </div>
    {saving && <p className="pw-muted" role="status">{saving}</p>}
    <div className="pw-tx-kpis">
      <div><span>Average pitch miss</span><strong>{k.pitchBefore === null ? '—' : `${Math.round(k.pitchBefore)}¢`}<em> → </em><b>{k.pitchAfter === null ? '—' : `${Math.round(k.pitchAfter)}¢`}</b></strong><small>cents off the written note, before → after</small></div>
      <div><span>Average timing miss</span><strong>{k.timingBefore === null ? '—' : `${Math.round(k.timingBefore)} ms`}<em> → </em><b>{k.timingAfter === null ? '—' : `${Math.round(k.timingAfter)} ms`}</b></strong><small>onset early or late, before → after</small></div>
      <div><span>Biggest shove</span><strong><b>{k.biggestShift === null ? '—' : `${signedText(k.biggestShift, 1)}`}</b></strong><small>semitones on one note</small></div>
      <div><span>Notes rescued</span><strong><b>{k.matched}</b><em> / {k.total}</em></strong><small>matched to the written song</small></div>
    </div>
    <div className={`pw-tx-hero${heroOpen ? ' is-open' : ''}`} aria-hidden={!heroOpen}>
      <HeroCard ref={heroRef} model={model} bill={result.bill} songName={songName} player={player}/>
    </div>
    <div className="pw-tx-stage">
      <div className="pw-tx-figure-head">
        <div className="pw-tx-tabs" role="tablist" aria-label="Transformation view">
          {VISUALS.map(v => <button key={v.id} role="tab" aria-selected={mode === v.id} onClick={() => setMode(v.id)}>{v.name}</button>)}
        </div>
        <button onClick={saveStage} disabled={!scene}>Save this view</button>
      </div>
      <div ref={stageRef}>
        {scene ? <TransformVisual scene={scene} mode={mode} amount={amount} width={stageWidth} height={stageHeight} label={VISUALS.find(v => v.id === mode)!.label}/>
          : <div className="pw-tx-wait" style={{ height: stageHeight }}>Measuring the spectrum…</div>}
      </div>
      <p className="pw-muted">{VISUALS.find(v => v.id === mode)!.note}</p>
    </div>
    <div className="pw-tx-figure">
      <div className="pw-tx-figure-head"><h3>Pitch, before and after</h3><LegendKeys compact={narrow}/></div>
      <div ref={rollRef} className="pw-tx-roll" onPointerMove={hover} onPointerLeave={() => setHoverT(null)}>
        <PianoRoll model={model} amount={amount} box={{ width: rollWidth, height: rollHeight }} hoverT={hoverT}/>
        <CorrectionStrip model={model} box={{ width: rollWidth, height: 96 }} hoverT={hoverT}/>
        {hovered && <div className="pw-tx-tip" style={{ left: `${Math.min(rollWidth - 230, Math.max(0, geometry.x(hoverT!) + 12))}px` }}>
          <strong>Note {hovered.index} · {hovered.spelling}</strong>
          {hovered.matched ? <dl>
            <dt>Sung</dt><dd>{cents(hovered.beforeCents)}</dd>
            <dt>Repaired</dt><dd>{cents(hovered.afterCents)}</dd>
            <dt>Shift</dt><dd>{hovered.shift === null ? '—' : `${signedText(hovered.shift, 2)} semitones`}</dd>
            <dt>Onset</dt><dd>{ms(hovered.beforeMs)} → {ms(hovered.afterMs)}{hovered.afterMsMeasured ? '' : ' (aimed)'}</dd>
            <dt>Length</dt><dd>{hovered.stretch === null ? '—' : `${hovered.stretch.toFixed(2)}×`}</dd>
          </dl> : <p>Not matched, so it was left alone.</p>}
        </div>}
      </div>
      <label className="pw-tx-scrub">Before ↔ after: {Math.round(amount * 100)}%
        <input type="range" min="0" max="100" value={Math.round(amount * 100)} disabled={playing}
          onChange={e => setAmount(Number(e.target.value) / 100)}/></label>
      <p className="pw-muted">{amount < 1
        ? 'In between, the line is the repair plan applied part way (the faint pink line is where you sang). At 100% you see the measured result.'
        : 'Pink is what you sang, moved to where the rescue placed each note. Gold arrows show the pitch push. Mint is the repaired audio, measured again after the rescue.'}</p>
    </div>
    <div ref={pairRef} className="pw-tx-pair">
      <MissDumbbell model={model} kind="pitch" box={{ width: dumbbellWidth, height: dumbbellHeight }} hoverId={hovered?.id}/>
      <MissDumbbell model={model} kind="timing" box={{ width: dumbbellWidth, height: dumbbellHeight }} hoverId={hovered?.id}/>
    </div>
    <p className="pw-muted">Timing uses the repaired audio's measured onsets where the scorer could hear a clean note start; otherwise it shows where the rescue aimed.</p>
    <details><summary>Note-by-note table</summary>
      <div className="pw-tx-table"><table>
        <thead><tr><th>#</th><th>Note</th><th>Sung</th><th>Repaired</th><th>Shift</th><th>Length</th><th>Onset sung</th><th>Onset repaired</th></tr></thead>
        <tbody>{model.notes.map(n => <tr key={n.id}>
          <td>{n.index}</td><td>{n.spelling} <small>({midiName(n.targetMidi)})</small></td>
          <td>{cents(n.beforeCents)}</td><td>{cents(n.afterCents)}</td>
          <td>{n.shift === null ? '—' : signedText(n.shift, 2)}</td><td>{n.stretch === null ? '—' : `${n.stretch.toFixed(2)}×`}</td>
          <td>{ms(n.beforeMs)}</td><td>{ms(n.afterMs)}{n.matched && !n.afterMsMeasured ? ' (aimed)' : ''}</td></tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}
