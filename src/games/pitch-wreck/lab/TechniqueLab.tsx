// Technique Lab: the same sung note through different pitch finders and pitch fixers,
// each drawn so you can see how it decides. Everything here is for learning and
// listening; the game's Rescue and scores still use Pitchy and Signalsmith.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DETECTORS, fastTrackRun, track, type Detection } from './detect';
import { phaseVocoder, psola, retune } from './correct';
import { VIZ } from '../TransformationCharts';
import { midiName, signedText } from '../transformation';
import { playPcm } from '../audio/playback';
import { useWidth } from '../TransformationView';
import type { Pcm, RepairResult } from '../types';
import './lab.css';

const LAB_RATE = 16000; // the lab works at 16 kHz: plenty for a voice's pitch, and fast
const text = (size: number, fill: string = VIZ.ink2, weight = 400) => ({ fontFamily: VIZ.font, fontSize: size, fill, fontWeight: weight });
const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/** Box-filter and keep every nth sample: a quick, good-enough downsample for pitch work. */
export function downsample(pcm: Pcm, from: number, to: number): Float32Array {
  const n = Math.max(1, Math.round(pcm.sampleRate / LAB_RATE));
  const a = Math.max(0, Math.round(from * pcm.sampleRate)), b = Math.min(pcm.samples.length, Math.round(to * pcm.sampleRate));
  const out = new Float32Array(Math.floor((b - a) / n));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += pcm.samples[a + i * n + j]!; out[i] = s / n; }
  return out;
}
const pathOf = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

interface NoteChoice { id: string; label: string; target: number; sourceStart: number; sourceEnd: number; targetStart: number; targetEnd: number; shift: number; stretch: number }

export function noteChoices(result: RepairResult): NoteChoice[] {
  const song = result.take.song, off = result.alignment.program.songOffsetSeconds ?? 0;
  let i = 0;
  return song.events.flatMap(n => {
    if (n.midi === null) return [];
    i++;
    const s = result.alignment.program.spans.find(x => x.id === n.id && !x.preserve);
    return s ? [{ id: n.id, label: `${i} ${n.spelling}`, target: n.midi, sourceStart: s.sourceStart, sourceEnd: s.sourceEnd,
      targetStart: s.targetStart - off, targetEnd: s.targetEnd - off, shift: s.semitones, stretch: (s.targetEnd - s.targetStart) / (s.sourceEnd - s.sourceStart) }] : [];
  });
}

// ── Drawings ────────────────────────────────────────────────────────────────

export function WindowWave({ samples, period, width, height }: { samples: Float32Array; period: number | null; width: number; height: number }) {
  const peak = Math.max(1e-4, ...Array.from(samples, Math.abs));
  const pts = Array.from(samples, (v, i) => [8 + i / samples.length * (width - 16), height / 2 - v / peak * (height / 2 - 10)] as const);
  const repeats = period ? Math.floor(samples.length / period) : 0;
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="The analysis window's samples, with one period marked">
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    {period && Array.from({ length: repeats }, (_, k) => { const x0 = 8 + k * period / samples.length * (width - 16), x1 = 8 + (k + 1) * period / samples.length * (width - 16);
      return <rect key={k} x={x0} y="6" width={x1 - x0} height={height - 12} fill={k % 2 ? 'transparent' : '#ffffff'} opacity="0.04"/>; })}
    <path d={pathOf(pts)} fill="none" stroke={VIZ.sung} strokeWidth="1.5"/>
    {period && <text x={width - 10} y="18" textAnchor="end" {...text(11, VIZ.ink)}>one period = {(period / LAB_RATE * 1000).toFixed(2)} ms</text>}
  </svg>;
}

export function DetectorCard({ name, d, kind, width, height, target }: { name: string; d: Detection; kind: 'lag-peak' | 'lag-dip' | 'hz'; width: number; height: number; target: number }) {
  const left = 10, right = width - 10, top = 30, bottom = height - 24;
  const xs = d.trace.map(p => p.x), ys = d.trace.map(p => p.y);
  const x0 = Math.min(...xs), x1 = kind === 'hz' ? 1000 : Math.max(...xs);
  const y0 = kind === 'lag-dip' ? 0 : Math.min(0, ...ys), y1 = Math.max(...ys, kind === 'lag-dip' ? 1.2 : 0.01);
  const X = (x: number) => left + (x - x0) / (x1 - x0) * (right - left), Y = (y: number) => bottom - (y - y0) / (y1 - y0) * (bottom - top);
  const pts = d.trace.filter(p => p.x <= x1).map(p => [X(p.x), Y(Math.min(y1, p.y))] as const);
  const cents = d.hz ? (midiOf(d.hz) - target) * 100 : null;
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${name} search curve`}>
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    <text x={left + 2} y="19" {...text(12, VIZ.ink, 600)}>{name}</text>
    <line x1={left} x2={right} y1={Y(0)} y2={Y(0)} stroke={VIZ.axis}/>
    {kind === 'lag-dip' && <line x1={left} x2={right} y1={Y(0.12)} y2={Y(0.12)} stroke={VIZ.ink2} strokeWidth="1.5" strokeDasharray="6 4"/>}
    <path d={pathOf(pts)} fill="none" stroke={VIZ.fix} strokeWidth="2" strokeLinejoin="round"/>
    {d.pick !== null && <><line x1={X(d.pick)} x2={X(d.pick)} y1={top - 4} y2={bottom} stroke={VIZ.repaired} strokeWidth="1.5"/>
      <circle cx={X(d.pick)} cy={Y(Math.min(y1, d.trace.reduce((a, p) => Math.abs(p.x - d.pick!) < Math.abs(a.x - d.pick!) ? p : a).y))} r="5" fill={VIZ.repaired} stroke={VIZ.surface} strokeWidth="2"/></>}
    <text x={left + 2} y={height - 7} {...text(10)}>{kind === 'hz' ? '0 Hz' : '0 lag'}</text>
    <text x={right - 2} y={height - 7} textAnchor="end" {...text(10)}>{kind === 'hz' ? '1,000 Hz' : `${(x1 / LAB_RATE * 1000).toFixed(0)} ms lag`}</text>
    <text x={right - 2} y="19" textAnchor="end" {...text(12, VIZ.ink, 600)}>{d.hz ? `${d.hz.toFixed(1)} Hz · ${Math.abs(Math.round(cents!))}¢ ${cents! < 0 ? 'under' : 'over'} ${midiName(target)}` : 'no pitch'}</text>
  </svg>;
}

export function TrackCompare({ tracks, pitchy, width, height, range }: { tracks: { name: string; pts: { t: number; midi: number | null }[] }[]; pitchy: { t: number; midi: number }[]; width: number; height: number; range: [number, number] }) {
  const rowH = (height - 20) / tracks.length, left = 160, right = width - 12;
  const dur = Math.max(...pitchy.map(p => p.t), ...tracks.flatMap(t => t.pts.map(p => p.t)));
  const X = (t: number) => left + t / dur * (right - left);
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Each detector's pitch track over the whole take, against Pitchy">
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    {tracks.map((tr, r) => {
      const top = 10 + r * rowH, Y = (m: number) => top + 6 + (range[1] - m) / (range[1] - range[0]) * (rowH - 12);
      const agree = tr.pts.filter(p => p.midi !== null).filter(p => { const q = pitchy.find(x => Math.abs(x.t - p.t) < 0.006); return q && Math.abs(q.midi - p.midi!) < 0.5; }).length;
      const voiced = tr.pts.filter(p => p.midi !== null).length;
      return <g key={tr.name}>
        <text x="12" y={top + rowH / 2 - 2} {...text(12, VIZ.ink, 600)}>{tr.name.split(' (')[0]}</text>
        <text x="12" y={top + rowH / 2 + 14} {...text(10)}>{voiced ? `${Math.round(agree / voiced * 100)}% within 50¢ of Pitchy` : 'no pitch found'}</text>
        <line x1={left} x2={right} y1={top + rowH} y2={top + rowH} stroke={VIZ.grid}/>
        {pitchy.map((p, i) => i % 2 ? null : <rect key={i} x={X(p.t) - 1} y={Y(p.midi) - 1} width="2" height="2" fill={VIZ.ink2} opacity="0.55"/>)}
        {tr.pts.map((p, i) => p.midi === null || p.midi < range[0] - 1 || p.midi > range[1] + 1 ? null : <circle key={i} cx={X(p.t)} cy={Y(p.midi)} r="1.8" fill={VIZ.fix}/>)}
      </g>;
    })}
  </svg>;
}

export function GrainDeal({ input, output, grains, width, height, zoom, zoomOut }: { input: Float32Array; output: Float32Array; grains: { from: number; to: number; width: number }[]; width: number; height: number; zoom: [number, number]; zoomOut: [number, number] }) {
  const [a, b] = zoom, [c, d] = zoomOut, left = 12, right = width - 12;
  const X = (s: number) => left + (s - a) / (b - a) * (right - left);
  const XO = (s: number) => left + (s - c) / (d - c) * (right - left);
  const lane = (sig: Float32Array, mid: number, color: string, from: number, to: number, map: (s: number) => number) => {
    let peak = 1e-4; for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(sig[i] ?? 0));
    const pts: [number, number][] = []; for (let i = from; i < to; i += 2) pts.push([map(i), mid - (sig[i] ?? 0) / peak * 34]);
    return <path d={pathOf(pts)} fill="none" stroke={color} strokeWidth="1.25"/>;
  };
  const shown = grains.filter(g => g.from > a && g.from < b && g.to > c && g.to < d);
  const clip = `grain-clip-${width}-${height}`;
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="PSOLA grains taken from the input and dealt at new spacing in the output">
    <defs><clipPath id={clip}><rect x={left} y="0" width={right - left} height={height}/></clipPath></defs>
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    <g clipPath={`url(#${clip})`}>
    <text x={left + 2} y="18" {...text(12, VIZ.ink, 600)}>Cut into grains, one per vocal pulse</text>
    <text x={left + 2} y={height - 10} {...text(12, VIZ.ink, 600)}>Dealt closer together (higher) or further apart (lower)</text>
    {shown.map((g, i) => <g key={i}>
      <path d={`M${X(g.from)},${height * 0.3 + 36}C${X(g.from)},${height / 2} ${XO(g.to)},${height / 2} ${XO(g.to)},${height * 0.7 - 36}`} fill="none" stroke={VIZ.fix} strokeOpacity="0.45" strokeWidth="1.25"/>
      <rect x={X(g.from - g.width / 2)} y={height * 0.3 - 38} width={X(g.from + g.width / 2) - X(g.from - g.width / 2)} height="76" rx="6" fill={i % 2 ? VIZ.sung : VIZ.fix} opacity="0.08"/>
      <rect x={XO(g.to - g.width / 2)} y={height * 0.7 - 38} width={XO(g.to + g.width / 2) - XO(g.to - g.width / 2)} height="76" rx="6" fill={i % 2 ? VIZ.repaired : VIZ.fix} opacity="0.08"/>
    </g>)}
    {lane(input, height * 0.3, VIZ.sung, a, b, X)}
    {lane(output, height * 0.7, VIZ.repaired, c, d, XO)}
    </g>
  </svg>;
}

export function BandSlide({ before, after, ratio, width, height }: { before: { binHz: number; mags: Float64Array }; after: { binHz: number; mags: Float64Array }; ratio: number; width: number; height: number }) {
  const left = 12, right = width - 12, top = 30, bottom = height - 24, maxHz = 2000;
  const X = (hz: number) => left + hz / maxHz * (right - left);
  const db = (m: number, peak: number) => Math.max(0, 1 + 20 * Math.log10(m / peak + 1e-9) / 60);
  const curve = (s: { binHz: number; mags: Float64Array }) => {
    const peak = Math.max(...s.mags);
    const pts: [number, number][] = [];
    for (let k = 0; k * s.binHz <= maxHz; k++) pts.push([X(k * s.binHz), bottom - db(s.mags[k]!, peak) * (bottom - top)]);
    return pts;
  };
  const peaks = (s: { binHz: number; mags: Float64Array }) => {
    const out: number[] = []; const peak = Math.max(...s.mags);
    for (let k = 2; k * s.binHz < maxHz; k++) if (s.mags[k]! > s.mags[k - 1]! && s.mags[k]! >= s.mags[k + 1]! && s.mags[k]! > peak * 0.08) out.push(k * s.binHz);
    return out.slice(0, 6);
  };
  const b = curve(before), a = curve(after), pb = peaks(before);
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Spectrum of one frame before and after the phase vocoder">
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    <text x={left + 2} y="19" {...text(12, VIZ.ink, 600)}>Every frequency band slides by the same ratio ({ratio.toFixed(3)}×)</text>
    <path d={`${pathOf(b)}L${right},${bottom}L${left},${bottom}Z`} fill={VIZ.sung} opacity="0.12"/>
    <path d={pathOf(b)} fill="none" stroke={VIZ.sung} strokeWidth="1.5"/>
    <path d={pathOf(a)} fill="none" stroke={VIZ.repaired} strokeWidth="2"/>
    {pb.map(hz => <line key={hz} x1={X(hz)} x2={X(hz * ratio)} y1={top + 4} y2={top + 4} stroke={VIZ.fix} strokeWidth="2" markerEnd=""/>)}
    {pb.map(hz => <circle key={`c${hz}`} cx={X(hz * ratio)} cy={top + 4} r="3" fill={VIZ.fix}/>)}
    <line x1={left} x2={right} y1={bottom} y2={bottom} stroke={VIZ.axis}/>
    {[0, 500, 1000, 1500, 2000].map(hz => <text key={hz} x={X(hz)} y={height - 7} textAnchor={hz === 0 ? 'start' : hz === 2000 ? 'end' : 'middle'} {...text(10)}>{hz.toLocaleString()} Hz</text>)}
  </svg>;
}

export function RetuneChart({ curves, target, width, height }: { curves: { sung: (number | null)[]; out: (number | null)[]; fixed: (number | null)[] }; target: number; width: number; height: number }) {
  const left = 52, right = width - 12, top = 14, bottom = height - 24;
  const all = [...curves.sung, ...curves.out, ...curves.fixed].filter((v): v is number => v !== null);
  const lo = Math.min(target - 1, ...all) - 0.2, hi = Math.max(target + 1, ...all) + 0.2;
  const n = curves.sung.length, X = (i: number) => left + i / Math.max(1, n - 1) * (right - left), Y = (m: number) => top + (hi - m) / (hi - lo) * (bottom - top);
  const line = (vs: (number | null)[]) => vs.map((v, i) => v === null ? '' : `${i && vs[i - 1] !== null ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Sung pitch, the retuned pitch and Pitch Wreck's one-shift repair over one note">
    <rect width={width} height={height} rx="10" fill={VIZ.surface}/>
    <rect x={left} y={Y(target) - 6} width={right - left} height="12" rx="4" fill={VIZ.target}/>
    <text x={left - 8} y={Y(target) + 4} textAnchor="end" {...text(11, VIZ.ink, 600)}>{midiName(target)}</text>
    <path d={line(curves.sung)} fill="none" stroke={VIZ.sung} strokeWidth="2"/>
    <path d={line(curves.fixed)} fill="none" stroke={VIZ.fix} strokeWidth="1.5" strokeOpacity="0.9"/>
    <path d={line(curves.out)} fill="none" stroke={VIZ.repaired} strokeWidth="2.5"/>
    <text x={left} y={height - 7} {...text(10)}>note start</text>
    <text x={right} y={height - 7} textAnchor="end" {...text(10)}>{(n / 100).toFixed(2)} s</text>
  </svg>;
}

// ── The lab ─────────────────────────────────────────────────────────────────

const SPEEDS = [{ ms: 0, name: 'Hard snap' }, { ms: 60, name: 'Fast' }, { ms: 200, name: 'Natural' }, { ms: 500, name: 'Slow glide' }];

export function TechniqueLab({ result, width }: { result: RepairResult; width: number }) {
  const choices = useMemo(() => noteChoices(result), [result]);
  const [noteId, setNoteId] = useState(choices.find(c => Math.abs(c.shift) > 1)?.id ?? choices[0]?.id ?? '');
  const [position, setPosition] = useState(50);
  const [speed, setSpeed] = useState(0);
  const [status, setStatus] = useState('');
  const abort = useRef<AbortController | null>(null);
  const note = choices.find(c => c.id === noteId) ?? choices[0];
  const segment = useMemo(() => note ? downsample(result.take.pcm, note.sourceStart, note.sourceEnd) : new Float32Array(0), [note, result]);
  const win = useMemo(() => {
    const size = Math.round(LAB_RATE * 0.05), at = Math.max(0, Math.min(segment.length - size, Math.round((segment.length - size) * position / 100)));
    return segment.subarray(at, at + size);
  }, [segment, position]);
  const detections = useMemo(() => DETECTORS.map(d => ({ ...d, result: d.run(win, LAB_RATE) })), [win]);
  const whole = useMemo(() => downsample(result.take.pcm, 0, result.take.pcm.samples.length / result.take.pcm.sampleRate), [result]);
  // The whole-take sweep takes a moment, so it runs after the lab first appears.
  const [tracks, setTracks] = useState<{ name: string; pts: { t: number; midi: number | null }[] }[]>([]);
  useEffect(() => {
    setTracks([]);
    const timer = setTimeout(() => setTracks(DETECTORS.map(d => ({ name: d.name, pts: track(whole, LAB_RATE, fastTrackRun(d.id)) }))), 400);
    return () => clearTimeout(timer);
  }, [whole]);
  const pitchy = useMemo(() => result.original.frames.flatMap(f => f.midi === null ? [] : [{ t: (f.start + f.end) / 2, midi: f.midi }]), [result]);
  const engines = useMemo(() => note ? { psola: psola(segment, LAB_RATE, () => note.shift, note.stretch), vocoder: phaseVocoder(segment, LAB_RATE, note.shift, note.stretch) } : null, [segment, note]);
  const retuned = useMemo(() => {
    if (!note) return null;
    const pts = track(segment, LAB_RATE, DETECTORS[1]!.run);
    const r = retune(pts.map(p => p.midi), note.target, speed);
    return { sung: pts.map(p => p.midi), out: r.map(p => p?.out ?? null), fixed: pts.map(p => p.midi === null ? null : p.midi + note.shift), shifts: r.map(p => p?.shift ?? 0) };
  }, [segment, note, speed]);
  if (!note || !engines || !retuned) return null;

  const listen = async (label: string, samples: Float32Array, rate = LAB_RATE) => {
    abort.current?.abort(); const c = new AbortController(); abort.current = c;
    setStatus(`Playing ${label}`);
    const r = await playPcm({ id: `lab:${label}`, samples, sampleRate: rate }, c.signal);
    setStatus(r.ok ? '' : r.error.reason);
  };
  const retunedAudio = () => {
    const hop = LAB_RATE * 0.01;
    return psola(segment, LAB_RATE, t => retuned.shifts[Math.min(retuned.shifts.length - 1, Math.max(0, Math.floor(t / hop)))] ?? 0).samples;
  };
  const gamePcm = result.rendered.pcm, off = result.alignment.program.songOffsetSeconds ?? 0;
  const game = downsample(gamePcm, note.targetStart + off, note.targetEnd + off);
  const cardW = width >= 900 ? Math.floor((width - 24) / 3) : width;
  const pairW = width >= 900 ? Math.floor((width - 12) / 2) : width;
  const mid = Math.floor(segment.length / 2), zoom: [number, number] = [Math.max(0, mid - 480), Math.min(segment.length, mid + 480)]; // 60 ms of the note
  const zoomOut: [number, number] = [Math.max(0, Math.round(zoom[0] * note.stretch)), Math.round(zoom[1] * note.stretch)];

  return <section className="pw-panel pw-labx" aria-label="Technique Lab">
    <h2><span>04</span> Technique Lab</h2>
    <p className="pw-muted">Pick a note from this take. Watch three pitch finders read it, two engines move it, and hear how retune speed changes the sound. The game's own Rescue still uses Pitchy and Signalsmith; this lab is for seeing how the tricks work.</p>
    <div className="pw-labx-notes" role="tablist" aria-label="Note to study">
      {choices.map(c => <button key={c.id} role="tab" aria-selected={c.id === note.id} onClick={() => setNoteId(c.id)}>{c.label} <small>{signedText(c.shift, 1)}</small></button>)}
    </div>
    {status && <p className="pw-muted" role="status">{status}</p>}

    <h3>1 · Find the pitch</h3>
    <label className="pw-tx-scrub">Where in the note: {position}%<input type="range" min="0" max="100" value={position} onChange={e => setPosition(Number(e.target.value))}/></label>
    <WindowWave samples={win} period={detections[1]!.result.pick} width={width} height={120}/>
    <div className="pw-labx-row">{detections.map(d => <DetectorCard key={d.id} name={d.name} d={d.result} kind={d.id === 'yin' ? 'lag-dip' : d.id === 'hps' ? 'hz' : 'lag-peak'} width={cardW} height={190} target={note.target}/>)}</div>
    <p className="pw-muted">Autocorrelation looks for the tallest early peak, where the wave lines up with itself. YIN looks for the first dip under the dashed line, where the wave stops differing from itself. The harmonic product squashes the spectrum and multiplies the copies, so the true note towers.</p>
    {tracks.length === 0 ? <p className="pw-muted">Running all three finders over the whole take…</p> : <TrackCompare tracks={tracks} pitchy={pitchy} width={width} height={210} range={[result.take.song.events.reduce((m, e) => e.midi === null ? m : Math.min(m, e.midi), 127) - 4, result.take.song.events.reduce((m, e) => e.midi === null ? m : Math.max(m, e.midi), 0) + 4]}/>}
    <p className="pw-muted">Gold dots are each method over the whole take; grey is Pitchy, which the game uses.</p>

    <h3>2 · Fix the pitch: two engines</h3>
    <div className="pw-labx-row">
      <GrainDeal input={segment} output={engines.psola.samples} grains={engines.psola.grains as { from: number; to: number; width: number }[]} width={pairW} height={260} zoom={zoom} zoomOut={zoomOut}/>
      <BandSlide before={engines.vocoder.before} after={engines.vocoder.after} ratio={2 ** (note.shift / 12)} width={pairW} height={260}/>
    </div>
    <div className="pw-controls">
      <button onClick={() => listen('your note', segment)}>Hear your note</button>
      <button onClick={() => listen('PSOLA', engines.psola.samples)}>Hear PSOLA</button>
      <button onClick={() => listen('phase vocoder', engines.vocoder.samples)}>Hear phase vocoder</button>
      <button onClick={() => listen('the game (Signalsmith)', game)}>Hear the game's rescue</button>
    </div>
    <p className="pw-muted">PSOLA keeps each grain's sound and only changes the spacing, so it is clean on a steady voice but can buzz on breathy sounds. The phase vocoder moves every frequency band, which handles anything but can sound phasey. Signalsmith, used by the game, is a refined cousin of the phase vocoder that also protects the vowel's character.</p>

    <h3>3 · Retune speed</h3>
    <div className="pw-labx-notes">{SPEEDS.map(s => <button key={s.ms} aria-pressed={speed === s.ms} onClick={() => setSpeed(s.ms)}>{s.name}</button>)}</div>
    <label className="pw-tx-scrub">Retune speed: {speed} ms<input type="range" min="0" max="600" step="10" value={speed} onChange={e => setSpeed(Number(e.target.value))}/></label>
    <RetuneChart curves={retuned} target={note.target} width={width} height={220}/>
    <ul className="pw-tx-legend"><li><span className="pw-tx-key" style={{ background: VIZ.sung }}/>Sung</li><li><span className="pw-tx-key" style={{ background: VIZ.repaired }}/>Retuned at this speed</li><li><span className="pw-tx-key" style={{ background: VIZ.fix }}/>Pitch Wreck: one shift for the whole note</li></ul>
    <div className="pw-controls"><button onClick={() => listen(`retune ${speed} ms`, retunedAudio())}>Hear this retune speed</button></div>
    <p className="pw-muted">At 0 ms every wobble is flattened onto the note, the robot sound. Slower speeds let the vibrato through and sound human. Pitch Wreck moves the whole note by one amount, so your wobble stays exactly as you sang it.</p>
  </section>;
}

/** The lab sized to its column on the page. */
export function TechniqueLabPanel({ result }: { result: RepairResult }) {
  const [ref, width] = useWidth<HTMLDivElement>(900);
  return <div ref={ref}><TechniqueLab result={result} width={Math.max(280, width - 50)}/></div>;
}
