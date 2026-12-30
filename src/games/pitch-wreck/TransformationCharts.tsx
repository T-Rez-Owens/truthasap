// The Transformation charts. Every color and font is written onto the SVG itself,
// so the same components draw the in-game panel and the exported hero image.
import { useId } from 'react';
import { isBlackKey, midiName, morphAt, signedText, type Curve, type NoteStory, type TransformationModel } from './transformation';

// Validated together on the chart surface (dataviz validate_palette.js, dark mode, surface #0e1524):
// lightness band, chroma, colorblind separation, normal-vision floor and 3:1 contrast all pass.
export const VIZ = {
  surface: '#0e1524',
  laneWhite: '#121b2d',
  laneBlack: '#0c1322',
  grid: '#26324a',
  axis: '#3a4862',
  target: '#3d4c68',
  sung: '#ee5aa3',
  fix: '#c98f14',
  repaired: '#1db592',
  ink: '#f2f5fa',
  ink2: '#a9b6cb',
  font: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
} as const;

const mix = (a: string, b: string, t: number) => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)).join(',')})`;
};

export interface Box { readonly x?: number; readonly y?: number; readonly width: number; readonly height: number }

function curvePath(curve: Curve, x: (t: number) => number, y: (m: number) => number) {
  return curve.map(line => line.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.midi).toFixed(1)}`).join('')).join('');
}

function timeTicks(duration: number) {
  const step = duration > 12 ? 2 : duration > 3 ? 1 : 0.5;
  return Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step);
}

const text = (size: number, fill: string = VIZ.ink2, weight = 400) => ({ fontFamily: VIZ.font, fontSize: size, fill, fontWeight: weight });

export interface RollGeometry { left: number; right: number; top: number; bottom: number; x: (t: number) => number; y: (m: number) => number; t: (x: number) => number }
export function rollGeometry(model: TransformationModel, width: number, height: number): RollGeometry {
  const left = 52, right = width - 18, top = 18, bottom = height - 30;
  const span = model.highMidi - model.lowMidi;
  return {
    left, right, top, bottom,
    x: t => left + t / model.duration * (right - left),
    t: px => (px - left) / (right - left) * model.duration,
    y: m => top + (model.highMidi - m) / span * (bottom - top),
  };
}

/**
 * The hero: target notes on a piano roll, the sung pitch line and the repaired line.
 * `amount` < 1 shows the morph from the raw take toward its repair; 1 shows the measured result.
 */
export function PianoRoll({ model, amount, box, hoverT, title }: { model: TransformationModel; amount: number; box: Box; hoverT?: number | null; title?: string }) {
  const glow = useId(), arrow = useId(), clip = useId();
  const { width, height } = box;
  const g = rollGeometry(model, width, height);
  const semitone = (g.bottom - g.top) / (model.highMidi - model.lowMidi);
  const lanes = Array.from({ length: model.highMidi - model.lowMidi + 1 }, (_, i) => model.lowMidi + i);
  const done = amount >= 1;
  const labelled = new Set(model.notes.map(n => n.targetMidi));
  const hovered = hoverT == null ? undefined : model.notes.find(n => hoverT >= n.start && hoverT < n.end);
  return <svg x={box.x} y={box.y} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img"
    aria-label={title ?? 'Sung pitch and repaired pitch against the target notes, on the song clock'}>
    <defs>
      <filter id={glow} x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter>
      <marker id={arrow} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L8,4 L0,8 Z" fill={VIZ.fix}/></marker>
      <clipPath id={clip}><rect x={g.left} y={g.top} width={g.right - g.left} height={g.bottom - g.top}/></clipPath>
    </defs>
    <rect x={g.left} y={g.top} width={g.right - g.left} height={g.bottom - g.top} rx="6" fill={VIZ.surface}/>
    {lanes.map(m => <rect key={m} x={g.left} y={g.y(m) - semitone / 2} width={g.right - g.left} height={semitone}
      fill={isBlackKey(m) ? VIZ.laneBlack : VIZ.laneWhite} opacity={m > model.highMidi - 0.5 || m < model.lowMidi + 0.5 ? 0 : 1}/>)}
    {lanes.filter(m => m % 12 === 0 && m > model.lowMidi && m < model.highMidi).map(m =>
      <line key={`c${m}`} x1={g.left} x2={g.right} y1={g.y(m) + semitone / 2} y2={g.y(m) + semitone / 2} stroke={VIZ.grid} strokeWidth="1"/>)}
    {lanes.filter(m => m > model.lowMidi && m < model.highMidi && (labelled.has(m) || m % 12 === 0)).map(m =>
      <text key={`l${m}`} x={g.left - 8} y={g.y(m) + 4} textAnchor="end" {...text(11, labelled.has(m) ? VIZ.ink : VIZ.ink2, labelled.has(m) ? 600 : 400)}>{midiName(m)}</text>)}
    {timeTicks(model.duration).map(t => <g key={t}>
      <line x1={g.x(t)} x2={g.x(t)} y1={g.bottom} y2={g.bottom + 5} stroke={VIZ.axis}/>
      <text x={g.x(t)} y={g.bottom + 19} textAnchor={t === 0 ? 'start' : 'middle'} {...text(11)}>{t}s</text></g>)}
    <line x1={g.left} x2={g.right} y1={g.bottom} y2={g.bottom} stroke={VIZ.axis}/>
    {hovered && <rect x={g.x(hovered.start)} y={g.top} width={g.x(hovered.end) - g.x(hovered.start)} height={g.bottom - g.top} fill="#ffffff" opacity="0.04"/>}
    {model.notes.map(n => {
      const a = g.x(n.start) + 1.5, w = Math.max(2, g.x(n.end) - g.x(n.start) - 3), h = Math.max(6, semitone * 0.72);
      return <g key={n.id}>
        <rect x={a} y={g.y(n.targetMidi) - h / 2} width={w} height={h} rx="4" fill={VIZ.target}/>
        {w > 26 && <text x={a + 5} y={g.y(n.targetMidi) - h / 2 - 5} {...text(11, VIZ.ink2, 600)}>{n.spelling}</text>}
      </g>;
    })}
    <g clipPath={`url(#${clip})`}>
    {!done && amount > 0 && <path d={curvePath(model.sungRaw, g.x, g.y)} fill="none" stroke={VIZ.sung} strokeOpacity="0.3" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"/>}
    {!done && <>
      <path d={curvePath(morphAt(model, amount), g.x, g.y)} fill="none" stroke={mix(VIZ.sung, VIZ.repaired, amount)} strokeWidth="6" strokeOpacity="0.35" filter={`url(#${glow})`}/>
      <path d={curvePath(morphAt(model, amount), g.x, g.y)} fill="none" stroke={mix(VIZ.sung, VIZ.repaired, amount)} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round"/>
    </>}
    {done && <>
      <path d={curvePath(model.sungAligned, g.x, g.y)} fill="none" stroke={VIZ.sung} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
      {model.notes.map(n => {
        if (n.beforeCents === null || n.afterCents === null || Math.abs(n.beforeCents - n.afterCents) < 30) return null;
        const cx = g.x(n.landT), y1 = g.y(n.targetMidi + n.beforeCents / 100), y2 = g.y(n.targetMidi + n.afterCents / 100);
        const room = Math.abs(y2 - y1) > 14;
        return <g key={`fix${n.id}`}>
          {room && <line x1={cx} x2={cx} y1={y1 + Math.sign(y2 - y1) * 4} y2={y2 - Math.sign(y2 - y1) * 3} stroke={VIZ.fix} strokeWidth="2" markerEnd={`url(#${arrow})`}/>}
          <circle cx={cx} cy={y1} r="4" fill={VIZ.sung} stroke={VIZ.surface} strokeWidth="2"/>
        </g>;
      })}
      <path d={curvePath(model.repaired, g.x, g.y)} fill="none" stroke={VIZ.repaired} strokeWidth="7" strokeOpacity="0.32" filter={`url(#${glow})`}/>
      <path d={curvePath(model.repaired, g.x, g.y)} fill="none" stroke={VIZ.repaired} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round"/>
      {model.notes.map(n => {
        if (n.shift === null || Math.abs(n.shift) < 0.3 || n.beforeCents === null) return null;
        const cx = g.x(n.landT), yb = g.y(n.targetMidi + n.beforeCents / 100);
        const below = n.beforeCents < 0;
        return <text key={`lab${n.id}`} x={cx + 7} y={yb + (below ? 16 : -8)} {...text(11, VIZ.ink, 600)}>{signedText(n.beforeCents)}¢</text>;
      })}
    </>}
    </g>
    {hoverT != null && hoverT >= 0 && hoverT <= model.duration && <line x1={g.x(hoverT)} x2={g.x(hoverT)} y1={g.top} y2={g.bottom} stroke={VIZ.ink2} strokeWidth="1"/>}
  </svg>;
}

/** Note-by-note miss, before (pink) and after (mint), joined by the gold correction. */
export function MissDumbbell({ model, kind, box, hoverId }: { model: TransformationModel; kind: 'pitch' | 'timing'; box: Box; hoverId?: string | null }) {
  const { width, height } = box;
  const rows = model.notes;
  const pick = (n: NoteStory) => kind === 'pitch' ? [n.beforeCents, n.afterCents] as const : [n.beforeMs, n.afterMs] as const;
  const unit = kind === 'pitch' ? '¢' : ' ms';
  const step = kind === 'pitch' ? 50 : 50;
  const peak = Math.max(kind === 'pitch' ? 100 : 100, ...rows.flatMap(n => pick(n).flatMap(v => v === null ? [] : [Math.abs(v)])));
  const domain = Math.ceil(peak * 1.12 / step) * step;
  const left = 58, right = width - 16, top = 52, bottom = height - 26;
  const x = (v: number) => left + (v + domain) / (2 * domain) * (right - left);
  const rowH = (bottom - top) / Math.max(1, rows.length);
  const y = (i: number) => top + rowH * (i + 0.5);
  const ticks = [-domain, -domain / 2, 0, domain / 2, domain];
  const labelFor = kind === 'pitch' ? ['flat', 'on pitch', 'sharp'] : ['early', 'on the beat', 'late'];
  return <svg x={box.x} y={box.y} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img"
    aria-label={kind === 'pitch' ? 'Cents off each target note, sung and repaired' : 'Milliseconds early or late for each note, sung and repaired'}>
    <rect x="0" y="0" width={width} height={height} rx="10" fill={VIZ.surface}/>
    <text x={left} y="20" {...text(12, VIZ.ink, 600)}>{kind === 'pitch' ? 'Pitch miss per note' : 'Timing miss per note'}</text>
    <text x={right} y="20" textAnchor="end" {...text(11)}>{kind === 'pitch' ? 'cents (100 = one semitone)' : 'milliseconds'}</text>
    {ticks.map(v => <g key={v}>
      <line x1={x(v)} x2={x(v)} y1={top - 4} y2={bottom} stroke={v === 0 ? VIZ.ink2 : VIZ.grid} strokeWidth="1"/>
      <text x={x(v)} y={bottom + 16} textAnchor="middle" {...text(10)}>{v === 0 ? labelFor[1] : `${signedText(v)}${v === domain || v === -domain ? unit : ''}`}</text></g>)}
    <text x={left + 2} y={top - 12} {...text(10)}>← {labelFor[0]}</text>
    <text x={right - 2} y={top - 12} textAnchor="end" {...text(10)}>{labelFor[2]} →</text>
    {rows.map((n, i) => {
      const [before, after] = pick(n), cy = y(i), hot = hoverId === n.id;
      return <g key={n.id}>
        {hot && <rect x={4} y={cy - rowH / 2} width={width - 8} height={rowH} rx="4" fill="#ffffff" opacity="0.05"/>}
        <text x={left - 10} y={cy + 4} textAnchor="end" {...text(11, VIZ.ink, 600)}><tspan fill={VIZ.ink2} fontWeight="400">{n.index} </tspan>{n.spelling}</text>
        {before === null || after === null ? <text x={x(0) + 8} y={cy + 4} {...text(10)}>not measured</text> : <>
          <line x1={x(before)} x2={x(after)} y1={cy} y2={cy} stroke={VIZ.fix} strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx={x(before)} cy={cy} r="5.5" fill={VIZ.sung} stroke={VIZ.surface} strokeWidth="2"/>
          <circle cx={x(after)} cy={cy} r="5.5" fill={VIZ.repaired} stroke={VIZ.surface} strokeWidth="2"/>
          {Math.abs(x(before) - x(after)) > 20 && <text x={x(before) + (before < after ? -10 : 10)} y={cy - 9}
            textAnchor={before < after ? 'end' : 'start'} {...text(10, VIZ.ink2)}>{signedText(before)}{unit.trim()}</text>}
        </>}
      </g>;
    })}
  </svg>;
}

/** How hard the machine pushed each note: the pitch shift in semitones, on the song clock. */
export function CorrectionStrip({ model, box, hoverT }: { model: TransformationModel; box: Box; hoverT?: number | null }) {
  const { width, height } = box;
  const g = rollGeometry(model, width, height);
  const top = 22, bottom = height - 8, mid = (top + bottom) / 2;
  const peak = Math.max(1, ...model.notes.map(n => Math.abs(n.shift ?? 0)));
  const domain = Math.ceil(peak);
  const y = (v: number) => mid - v / domain * (bottom - top) / 2;
  return <svg x={box.x} y={box.y} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img"
    aria-label="Pitch shift applied to each note, in semitones">
    <text x={g.left} y="13" {...text(11, VIZ.ink, 600)}>Correction applied</text>
    <text x={g.right} y="13" textAnchor="end" {...text(10)}>semitones raised (up) or lowered (down)</text>
    <text x={g.left - 8} y={y(domain) + 4} textAnchor="end" {...text(10)}>+{domain}</text>
    <text x={g.left - 8} y={mid + 4} textAnchor="end" {...text(10)}>0</text>
    <text x={g.left - 8} y={y(-domain) + 4} textAnchor="end" {...text(10)}>−{domain}</text>
    <line x1={g.left} x2={g.right} y1={mid} y2={mid} stroke={VIZ.axis}/>
    {model.notes.map(n => {
      if (n.shift === null) return null;
      const cx = g.x((n.start + n.end) / 2), w = Math.min(24, Math.max(4, g.x(n.end) - g.x(n.start) - 6));
      const h = Math.abs(y(n.shift) - mid), up = n.shift >= 0, r = Math.min(4, h, w / 2);
      const x0 = cx - w / 2, x1 = cx + w / 2, y0 = mid, yEnd = y(n.shift);
      const d = up
        ? `M${x0},${y0}V${yEnd + r}Q${x0},${yEnd} ${x0 + r},${yEnd}H${x1 - r}Q${x1},${yEnd} ${x1},${yEnd + r}V${y0}Z`
        : `M${x0},${y0}V${yEnd - r}Q${x0},${yEnd} ${x0 + r},${yEnd}H${x1 - r}Q${x1},${yEnd} ${x1},${yEnd - r}V${y0}Z`;
      const hot = hoverT != null && hoverT >= n.start && hoverT < n.end;
      return <g key={n.id}>
        {h > 0.5 && <path d={d} fill={VIZ.fix} opacity={hoverT == null || hot ? 1 : 0.55}/>}
        <text x={cx + w / 2 + 4} y={up ? yEnd + 9 : yEnd - 1} {...text(10, VIZ.ink2)}>{signedText(n.shift, 1)}</text>
      </g>;
    })}
  </svg>;
}

export function LegendKeys({ compact = false }: { compact?: boolean }) {
  const items = [
    { key: 'target', label: 'Target note', swatch: <span className="pw-tx-key pw-tx-key-bar" style={{ background: VIZ.target }}/> },
    { key: 'sung', label: compact ? 'Sung' : 'Sung (your take)', swatch: <span className="pw-tx-key" style={{ background: VIZ.sung }}/> },
    { key: 'fix', label: 'Correction', swatch: <span className="pw-tx-key" style={{ background: VIZ.fix }}/> },
    { key: 'out', label: compact ? 'Repaired' : 'Repaired (measured)', swatch: <span className="pw-tx-key" style={{ background: VIZ.repaired }}/> },
  ];
  return <ul className="pw-tx-legend">{items.map(i => <li key={i.key}>{i.swatch}{i.label}</li>)}</ul>;
}
