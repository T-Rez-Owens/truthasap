// A 1600 × 900 still of one rescue, made for portfolio and thumbnail use.
// It is one self-contained SVG (no page CSS), so it can be saved as a PNG as-is.
import { forwardRef } from 'react';
import { CorrectionStrip, MissDumbbell, PianoRoll, VIZ } from './TransformationCharts';
import type { TransformationModel } from './transformation';
import type { RepairBill } from './types';

export const HERO_WIDTH = 1600;
export const HERO_HEIGHT = 900;

const t = (size: number, fill: string, weight = 400, extra: Record<string, unknown> = {}) =>
  ({ fontFamily: VIZ.font, fontSize: size, fill, fontWeight: weight, ...extra });

const cents = (v: number | null) => v === null ? '—' : `${Math.round(v)}¢`;
const ms = (v: number | null) => v === null ? '—' : `${Math.round(v)} ms`;

export const HeroCard = forwardRef<SVGSVGElement, { model: TransformationModel; bill: RepairBill; songName: string; player: string }>(
  function HeroCard({ model, bill, songName, player }, ref) {
    const k = model.kpis;
    const tiles = [
      { label: 'Average pitch miss', before: cents(k.pitchBefore), after: cents(k.pitchAfter) },
      { label: 'Average timing miss', before: ms(k.timingBefore), after: ms(k.timingAfter) },
      { label: 'Pitch Chaos score', before: bill.pitch.points === null ? 'Not scored' : `${bill.pitch.points}`, after: bill.pitch.points === null ? '' : '/ 1000' },
    ];
    const legend = [
      { label: 'Target note', color: VIZ.target, bar: true },
      { label: 'Sung', color: VIZ.sung },
      { label: 'Correction', color: VIZ.fix },
      { label: 'Repaired, measured', color: VIZ.repaired },
    ];
    let lx = 64;
    return <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={HERO_WIDTH} height={HERO_HEIGHT} viewBox={`0 0 ${HERO_WIDTH} ${HERO_HEIGHT}`}
      role="img" aria-label={`Pitch Wreck rescue of ${songName}: average pitch miss ${cents(k.pitchBefore)} before and ${cents(k.pitchAfter)} after`}>
      <defs>
        <radialGradient id="pw-hero-glow" cx="0.28" cy="0.18" r="0.9">
          <stop offset="0" stopColor="#1b2a4a"/><stop offset="0.55" stopColor="#0d1526"/><stop offset="1" stopColor="#080d18"/>
        </radialGradient>
      </defs>
      <rect width={HERO_WIDTH} height={HERO_HEIGHT} fill="url(#pw-hero-glow)"/>
      <text x="64" y="78" {...t(15, VIZ.ink2, 600, { letterSpacing: '0.22em' })}>PITCH WRECK · AUTO-TUNE, MEASURED</text>
      <text x="62" y="138" {...t(54, VIZ.ink, 700, { letterSpacing: '-0.03em' })}>From wreck to rescue</text>
      <text x="64" y="174" {...t(18, VIZ.ink2)}>{songName} · {player} · {k.matched} of {k.total} notes rescued</text>
      {tiles.map((tile, i) => {
        const x = 912 + i * 222;
        return <g key={tile.label}>
          <rect x={x} y="56" width="206" height="122" rx="14" fill="#111a2c" stroke="#26324a"/>
          <text x={x + 18} y="86" {...t(13, VIZ.ink2, 600)}>{tile.label}</text>
          {i < 2 ? <>
            <text x={x + 18} y="138" {...t(tile.before.length > 4 ? 24 : 30, VIZ.ink2, 600)}>{tile.before}</text>
            <text x={x + 18} y="162" {...t(13, VIZ.ink2)}>before</text>
            <text x={x + 188} y="138" textAnchor="end" {...t(tile.after.length > 4 ? 24 : 30, VIZ.ink, 700)}>{tile.after}</text>
            <text x={x + 188} y="162" textAnchor="end" {...t(13, VIZ.ink2)}>after</text>
          </> : <>
            <text x={x + 18} y="142" {...t(42, VIZ.ink, 700)}>{tile.before}</text>
            <text x={x + 18} y="164" {...t(13, VIZ.ink2)}>{tile.after}</text>
          </>}
        </g>;
      })}
      <rect x="48" y="206" width="1048" height="612" rx="16" fill="#0b1220" stroke="#1d2840"/>
      <text x="72" y="238" {...t(17, VIZ.ink, 600)}>Pitch, before and after</text>
      <text x="1076" y="238" textAnchor="end" {...t(13, VIZ.ink2)}>on the song clock, where the rescue placed each note</text>
      <PianoRoll model={model} amount={1} box={{ x: 64, y: 252, width: 1016, height: 430 }}/>
      <CorrectionStrip model={model} box={{ x: 64, y: 692, width: 1016, height: 112 }}/>
      <MissDumbbell model={model} kind="pitch" box={{ x: 1120, y: 206, width: 432, height: 300 }}/>
      <MissDumbbell model={model} kind="timing" box={{ x: 1120, y: 518, width: 432, height: 300 }}/>
      {legend.map(item => {
        const x = lx; lx += 40 + item.label.length * 8.4;
        return <g key={item.label}>
          {item.bar ? <rect x={x} y="851" width="22" height="10" rx="3" fill={item.color}/> : <rect x={x} y="854" width="22" height="4" rx="2" fill={item.color}/>}
          <text x={x + 30} y="861" {...t(14, VIZ.ink2)}>{item.label}</text>
        </g>;
      })}
      <text x="1552" y="861" textAnchor="end" {...t(14, VIZ.ink2, 600)}>truthasap.com/games/pitch-wreck</text>
    </svg>;
  });

/** Draws the hero SVG onto a canvas at `scale` and downloads it as a PNG. */
export async function saveHeroPng(svg: SVGSVGElement, fileName = 'pitch-wreck-hero.png', scale = 2): Promise<void> {
  const source = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('The hero image could not be drawn.')); image.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = HERO_WIDTH * scale; canvas.height = HERO_HEIGHT * scale;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot draw images.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed.')), 'image/png'));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(png); link.download = fileName; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } finally { URL.revokeObjectURL(url); }
}
