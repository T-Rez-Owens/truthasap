import { useId, useMemo, useState } from 'react';
import { PitchMath } from './PitchMath';
import { buildRescueTimeline, envelope, spanChange } from './rescue-timeline';
import type { Pcm, Progress, RenderProgram, Song } from './types';
import './rescue-lab.css';

export const rescueStages: readonly { id: Progress['stage']; label: string }[] = [
  { id: 'analyze', label: 'Analyze the recording' },
  { id: 'align', label: 'Match and split' },
  { id: 'render', label: 'Transform the audio' },
  { id: 'verify', label: 'Measure the output' },
  { id: 'score', label: 'Score verified repair' },
];
const X = 26;
const W = 920;
const SOURCE_Y = 110;
const OUTPUT_Y = 216;
const fmt = (s: number) => `${s.toFixed(2)} s`;
const signed = (v: number, digits: number) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;
interface LabProps {
  source: Pcm;
  song: Song;
  output?: Pcm;
  program?: RenderProgram;
  stage?: Progress['stage'];
  busy: boolean;
  play: (kind: 'original' | 'repaired', from?: number, until?: number) => void;
}

export function RescueLab({ source, song, output, program, stage, busy, play }: LabProps) {
  const hatching = useId();
  const [selectedId, select] = useState('');
  const [mathSide, setMathSide] = useState<'source' | 'output'>('source');
  const model = useMemo(() => buildRescueTimeline(source, output, song, program), [source, output, song, program]);
  const selection = model.slices.find(s => s.span.id === selectedId) ?? model.slices.find(s => !s.span.preserve) ?? model.slices[0];
  const span = selection?.span;
  const change = span && spanChange(span);
  const sourceBins = useMemo(() => envelope(source.samples, 720), [source]);
  const outputBins = useMemo(() => output ? envelope(output.samples, 720) : [], [output]);
  // Same scale for both lanes: a louder-looking before/after is actually louder.
  const gain = Math.max(.04, ...[...sourceBins, ...outputBins].flatMap(b => [Math.abs(b.min), Math.abs(b.max)]));
  const x = (t: number) => X + t / model.duration * W;
  const wave = (t: number, mid: number, bins: typeof sourceBins) => bins.map((b, i) => {
    const where = x(t * (i + .5) / bins.length).toFixed(2);
    return `M${where},${(mid - b.max / gain * 28).toFixed(2)}V${(mid - b.min / gain * 28).toFixed(2)}`;
  }).join(' ');
  const notes = model.notes.flatMap(n => n.midi === null ? [] : [n.midi]);
  const lowerMidi = Math.min(...notes, 55), upperMidi = Math.max(...notes, 76);
  const pitchY = (midi: number) => 48 - (midi - lowerMidi) / (upperMidi - lowerMidi) * 26;
  const step = model.duration > 20 ? 10 : model.duration > 10 ? 5 : model.duration > 4 ? 2 : model.duration > 2 ? 1 : .5;
  const ticks = Array.from({ length: Math.floor(model.duration / step) + 1 }, (_, i) => i * step);
  const activeStage = rescueStages.findIndex(s => s.id === stage);
  const mathPcm = mathSide === 'output' && output ? output : source;
  const mathStart = span && (mathSide === 'output' && output ? span.targetStart : span.sourceStart);
  const mathEnd = span && (mathSide === 'output' && output ? span.targetEnd : span.sourceEnd);
  return <section className="pw-lab" aria-label="Rescue Lab">
    <div className="pw-lab-top"><div><p className="pw-kicker">FROM TAKE TO TRANSFORMATION</p><h3>Rescue Lab</h3></div>
      <span className="pw-lab-tag">Actual audio · stays in this tab</span></div>
    {(stage || output) && <ol className="pw-rescue-stages" aria-label="Rescue stages">{rescueStages.map((item, i) => <li key={item.id}
      data-state={output || i < activeStage ? 'done' : i === activeStage ? 'current' : 'pending'}
      aria-current={!output && i === activeStage ? 'step' : undefined}>
      <span>{String(i + 1).padStart(2, '0')}</span>{item.label}</li>)}</ol>}
    <div className="pw-lab-legend"><span className="pw-lab-source">Original</span><span className="pw-lab-target">Target notes</span>
      {output && <><span className="pw-lab-edit">Processed note</span><span className="pw-lab-copy">Kept exactly</span>
        {model.outputGaps.length > 0 && <span className="pw-lab-empty">Added empty time</span>}</>}</div>
    <div className="pw-lab-scroll" role="region" tabIndex={0} aria-label="Audio timeline, scrollable on narrow screens">
      <svg viewBox={`0 0 972 ${output ? 260 : 160}`} role="img"
        aria-label={output ? 'Target notes, original recording waveform, and repaired playback waveform on one elapsed timeline' : 'Target notes and original recording waveform'}>
        <defs><pattern id={hatching} width="7" height="7" patternUnits="userSpaceOnUse">
          <path d="M0,7 L7,0" className="pw-lab-hatch"/>
        </pattern></defs>
        {ticks.map(t => <g key={t}><line x1={x(t)} x2={x(t)} y1="23" y2={output ? 244 : 139} className="pw-lab-grid"/>
          <text x={x(t)} y={output ? 256 : 153} textAnchor={t === 0 ? 'start' : 'middle'}>{t}s</text></g>)}
        <text x={X} y="15" className="pw-lab-lane-label">TARGET NOTES</text>
        {model.notes.map(n => n.midi === null ? null : <g key={n.id}><rect x={x(n.start)} y={pitchY(n.midi)}
          width={x(n.end) - x(n.start)} height="9" rx="2" className="pw-lab-note"/>
          {x(n.end) - x(n.start) > 32 && <text x={x(n.start) + 4} y={pitchY(n.midi) - 3}>{n.spelling}</text>}</g>)}
        <text x={X} y="70" className="pw-lab-lane-label">ORIGINAL RECORDING</text>
        <line x1={X} x2={x(model.sourceSeconds)} y1={SOURCE_Y} y2={SOURCE_Y} className="pw-lab-grid"/>
        {output && model.outputGaps.map(gap => <rect key={gap.start} x={x(gap.start)} y="187"
          width={x(gap.end) - x(gap.start)} height="58" fill={`url(#${hatching})`} />)}
        {model.slices.map(({ span: s, label }, i) => {
          const a = x(s.sourceStart), b = x(s.sourceEnd), c = x(s.targetStart), d = x(s.targetEnd);
          const selected = span?.id === s.id;
          return <g key={s.id} onClick={() => select(s.id)} className={`pw-lab-slice ${s.preserve ? 'is-copy' : 'is-edit'}${selected ? ' is-selected' : ''}`}>
            <title>{`${i + 1}. ${label} · ${fmt(s.sourceStart)} to ${fmt(s.sourceEnd)} original • ${fmt(s.targetStart)} to ${fmt(s.targetEnd)} repaired`}</title>
            <rect x={a} y="81" width={b - a} height="58"/>
            <path d={`M${a},139 C${a},160 ${c},163 ${c},187 L${d},187 C${d},163 ${b},160 ${b},139Z`}/>
            <rect x={c} y="187" width={d - c} height="58"/>
            <line x1={a} x2={a} y1="81" y2="139"/><line x1={b} x2={b} y1="81" y2="139"/>
            <line x1={c} x2={c} y1="187" y2="245"/><line x1={d} x2={d} y1="187" y2="245"/>
          </g>;
        })}
        <path d={wave(model.sourceSeconds, SOURCE_Y, sourceBins)} className="pw-lab-source-wave"/>
        {output && <>
          <text x={X} y="178" className="pw-lab-lane-label">REPAIRED PLAYBACK</text>
          <line x1={X} x2={x(model.outputSeconds)} y1={OUTPUT_Y} y2={OUTPUT_Y} className="pw-lab-grid"/>
          <path d={wave(model.outputSeconds, OUTPUT_Y, outputBins)} className="pw-lab-output-wave"/>
        </>}
      </svg>
    </div>
    <p className="pw-muted">{output ? 'One playback clock, same waveform scale. The bands connect each real source slice to where it landed. Kept slices may move, but their samples do not change.'
      : 'This is the whole captured take, including the quiet and in-between parts. Rescue will show which slices were changed or kept here.'}</p>
    {model.slices.length > 0 && <div className="pw-lab-slices" aria-label="Choose an audio slice">
      {model.slices.map(({ span: s, label }, i) => <button key={s.id} onClick={() => select(s.id)}
        aria-pressed={span?.id === s.id} className={s.preserve ? 'is-copy' : 'is-edit'}
        data-source-start={s.sourceStart} data-source-end={s.sourceEnd} data-output-start={s.targetStart} data-output-end={s.targetEnd}>
        <span>{i + 1}</span>{label}</button>)}</div>}
    {span && change && <section className="pw-slice-detail" aria-label="Selected slice">
      <div className="pw-lab-top"><h4>{selection.label}</h4><span className="pw-lab-tag">{span.preserve ? 'Original samples copied' : span.naturalBoundary ? 'Detected boundaries' : 'Split inside a held sound'}</span></div>
      <dl><div><dt>Original</dt><dd>{fmt(span.sourceStart)} → {fmt(span.sourceEnd)}</dd></div>
        <div><dt>Repaired</dt><dd>{fmt(span.targetStart)} → {fmt(span.targetEnd)}</dd></div>
        <div><dt>Pitch shift</dt><dd>{span.preserve ? 'Unchanged' : `${signed(change.shiftSemitones, 1)} semitones`}</dd></div>
        <div><dt>Time stretch</dt><dd>{change.stretchRatio.toFixed(2)}× length</dd></div>
        <div><dt>Start moved</dt><dd>{signed(change.movedSeconds * 1000, 0)} ms</dd></div></dl>
      <div className="pw-controls">
        <button disabled={busy} onClick={() => play('original', span.sourceStart, span.sourceEnd)}>Hear this slice original</button>
        <button disabled={busy || !output} onClick={() => play('repaired', span.targetStart, span.targetEnd)}>Hear this slice repaired</button></div>
    </section>}
    {output && <div className="pw-lab-math-side" aria-label="Choose signal for pitch math">
      <button aria-pressed={mathSide === 'source'} onClick={() => setMathSide('source')}>Inspect original samples</button>
      <button aria-pressed={mathSide === 'output'} onClick={() => setMathSide('output')}>Inspect repaired samples</button>
    </div>}
    <PitchMath key={`${mathPcm.id}:${span?.id ?? 'whole'}`} pcm={mathPcm} start={mathStart} end={mathEnd}/>
  </section>;
}
