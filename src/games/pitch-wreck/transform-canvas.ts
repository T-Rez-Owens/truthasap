// Canvas hero visuals of one rescue: spectrogram melt, magnet lanes and particle choir.
// Each draws a single frame from (scene, amount), so the same code animates in the
// browser and renders stills anywhere a Canvas 2D context exists. Display only.
import { pitchSpectrogram, type Spectrogram } from './spectrogram';
import { warpSourceTime, type TransformationModel } from './transformation';
import { VIZ } from './TransformationCharts';
import type { RepairResult } from './types';

export type VisualMode = 'melt' | 'magnet' | 'choir';

type Ctx = CanvasRenderingContext2D;
type Surface = { width: number; height: number; getContext(type: '2d'): unknown };
export type MakeCanvas = (width: number, height: number) => Surface;

export interface Particle {
  readonly rawT: number; readonly songT: number; readonly midi: number; readonly shift: number;
  readonly target: number | null; readonly clarity: number; readonly loud: number; readonly seed: number;
  /** Start of the repair span this frame belongs to: a whole span moves as one. */
  readonly spanStart: number;
}
export interface Scene {
  readonly model: TransformationModel;
  readonly songOffset: number;
  readonly spans: RepairResult['alignment']['program']['spans'];
  readonly particles: readonly Particle[];
  readonly wave: Float32Array; // peak envelope of the raw take, one value per 10 ms
  readonly waveDt: number;
  readonly melt: { low: number; high: number; before: Surface; beforeTint: Surface; after: Surface; spec: Spectrogram; out: Spectrogram };
}

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (u: number) => u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
const mixRgb = (a: string, b: string, t: number, alpha = 1) => {
  const p = hex(a), q = hex(b);
  return `rgba(${Math.round(lerp(p[0], q[0], t))},${Math.round(lerp(p[1], q[1], t))},${Math.round(lerp(p[2], q[2], t))},${alpha})`;
};

/** A glow ramp for one hue: surface → hue → near-white, with alpha rising out of the dark. */
function ramp(color: string, v: number): [number, number, number, number] {
  const [r, g, b] = hex(color);
  const t = Math.pow(v, 1.6);
  const hot = Math.max(0, t - 0.7) / 0.3;
  return [lerp(r, 255, hot * 0.75), lerp(g, 255, hot * 0.75), lerp(b, 255, hot * 0.75), Math.min(1, t * 1.35) * 255];
}

function paintSpectrogram(spec: Spectrogram, color: string, make: MakeCanvas): Surface {
  const canvas = make(spec.cols, spec.rows);
  const ctx = canvas.getContext('2d') as Ctx;
  const image = ctx.createImageData(spec.cols, spec.rows);
  for (let c = 0; c < spec.cols; c++) for (let r = 0; r < spec.rows; r++) {
    const [R, G, B, A] = ramp(color, spec.level[c * spec.rows + r]!);
    const at = ((spec.rows - 1 - r) * spec.cols + c) * 4;
    image.data[at] = R; image.data[at + 1] = G; image.data[at + 2] = B; image.data[at + 3] = A;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function buildScene(result: RepairResult, model: TransformationModel, make: MakeCanvas): Scene {
  const program = result.alignment.program, songOffset = program.songOffsetSeconds ?? 0;
  const low = model.lowMidi - 2, high = model.highMidi + 20; // fundamentals plus two harmonics
  const opts = { lowMidi: low, highMidi: high, hopSeconds: 0.012 };
  const spec = pitchSpectrogram(result.take.pcm, opts);
  const out = pitchSpectrogram(result.rendered.pcm, opts);
  const notes = model.notes;
  const particles: Particle[] = [];
  let seed = 1;
  for (const f of result.original.frames) {
    if (f.midi === null) continue;
    const at = (f.start + f.end) / 2, w = warpSourceTime(program.spans, at);
    if (!w) continue;
    const songT = w.t - songOffset;
    seed = (seed * 16807) % 2147483647;
    const span = program.spans.find(sp => at >= sp.sourceStart && at < sp.sourceEnd);
    // The note this frame is being corrected toward is its span's note, wherever the span lands.
    const note = span && !span.preserve ? notes.find(n => n.id === span.id) : undefined;
    particles.push({ rawT: at, songT, midi: f.midi, shift: w.shift, target: note?.targetMidi ?? null, spanStart: span?.sourceStart ?? at,
      clarity: f.clarity, loud: f.rms, seed: seed / 2147483647 });
  }
  const loudest = Math.max(1e-6, ...particles.map(p => p.loud));
  const scaled = particles.map(p => ({ ...p, loud: Math.sqrt(p.loud / loudest) }));
  const rate = result.take.pcm.sampleRate, step = Math.round(rate * 0.01), samples = result.take.pcm.samples;
  const wave = new Float32Array(Math.ceil(samples.length / step));
  let wavePeak = 1e-6;
  for (let i = 0; i < wave.length; i++) {
    let m = 0;
    for (let j = i * step, e = Math.min(samples.length, j + step); j < e; j++) m = Math.max(m, Math.abs(samples[j]!));
    wave[i] = m; wavePeak = Math.max(wavePeak, m);
  }
  for (let i = 0; i < wave.length; i++) wave[i] = wave[i]! / wavePeak;
  return {
    model, songOffset, spans: program.spans, particles: scaled, wave, waveDt: 0.01,
    melt: { low, high, spec, out, before: paintSpectrogram(spec, VIZ.sung, make), beforeTint: paintSpectrogram(spec, VIZ.repaired, make), after: paintSpectrogram(out, VIZ.repaired, make) },
  };
}

interface Frame { left: number; right: number; top: number; bottom: number; x: (t: number) => number; y: (m: number) => number }
function frame(scene: Scene, w: number, h: number, low: number, high: number, compact: boolean): Frame {
  const left = compact ? 40 : 58, right = w - (compact ? 10 : 22), top = compact ? 14 : 22, bottom = h - (compact ? 26 : 34);
  return { left, right, top, bottom,
    x: t => left + t / scene.model.duration * (right - left),
    y: m => top + (high - m) / (high - low) * (bottom - top) };
}

function backdrop(ctx: Ctx, scene: Scene, f: Frame, low: number, high: number, w: number, h: number, compact: boolean) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0d1628'); g.addColorStop(1, '#070b14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const step = (f.bottom - f.top) / (high - low);
  const targets = new Set(scene.model.notes.map(n => n.targetMidi));
  ctx.font = `${compact ? 600 : 600} ${compact ? 10 : 12}px ${VIZ.font}`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let m = Math.ceil(low); m <= Math.floor(high); m++) {
    const black = [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
    if (black) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(f.left, f.y(m) - step / 2, f.right - f.left, step); }
    if (m % 12 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(f.left, f.y(m) + step / 2, f.right - f.left, 1); }
    if ((targets.has(m) || m % 12 === 0) && step >= 7) {
      ctx.fillStyle = targets.has(m) ? VIZ.ink : VIZ.ink2;
      const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      ctx.fillText(`${names[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`, f.left - 8, f.y(m));
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = VIZ.ink2;
  ctx.font = `400 ${compact ? 10 : 12}px ${VIZ.font}`;
  const dur = scene.model.duration, tick = dur > 12 ? 2 : 1;
  for (let t = 0; t <= dur; t += tick) ctx.fillText(`${t}s`, f.x(t), f.bottom + (compact ? 17 : 23));
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(f.left, f.bottom, f.right - f.left, 1);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function targets(ctx: Ctx, scene: Scene, f: Frame, style: 'outline' | 'bar', glow = 0) {
  const step = Math.abs(f.y(0) - f.y(1));
  for (const n of scene.model.notes) {
    const x = f.x(n.start) + 2, w = f.x(n.end) - f.x(n.start) - 4, hgt = Math.max(5, step * 0.7), y = f.y(n.targetMidi) - hgt / 2;
    roundRect(ctx, x, y, w, hgt, Math.min(4, hgt / 2));
    if (style === 'bar') {
      ctx.fillStyle = VIZ.target; ctx.fill();
      if (glow > 0) { ctx.save(); ctx.shadowColor = VIZ.repaired; ctx.shadowBlur = 18 * glow; ctx.strokeStyle = mixRgb(VIZ.target, VIZ.repaired, glow, 0.9); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
    } else {
      ctx.strokeStyle = 'rgba(242,245,250,0.55)'; ctx.lineWidth = 1.25; ctx.setLineDash([]); ctx.stroke();
    }
  }
}

function caption(ctx: Ctx, f: Frame, text: string, compact: boolean) {
  ctx.font = `600 ${compact ? 11 : 13}px ${VIZ.font}`; ctx.textAlign = 'left'; ctx.fillStyle = VIZ.ink;
  ctx.fillText(text, f.left + 10, f.top + (compact ? 16 : 20));
}

/** The raw spectrogram slides and shifts, span by span, into the repair; it lands on the measured output. */
function drawMelt(ctx: Ctx, scene: Scene, amount: number, w: number, h: number, compact: boolean) {
  const { low, high, spec } = scene.melt, f = frame(scene, w, h, low, high, compact);
  backdrop(ctx, scene, f, low, high, w, h, compact);
  const s = ease(clamp01(amount)), land = clamp01((amount - 0.85) / 0.15);
  const pxPerSemi = (f.bottom - f.top) / (high - low);
  ctx.save();
  ctx.beginPath(); ctx.rect(f.left, f.top, f.right - f.left, f.bottom - f.top); ctx.clip();
  const colOf = (t: number) => (t - spec.t0) / spec.dt;
  const layer = (source: Surface, alpha: number, blur: number) => {
    if (alpha <= 0.001) return;
    ctx.globalAlpha = alpha;
    if (blur) ctx.filter = `blur(${blur}px)`;
    for (const span of scene.spans) {
      const c0 = Math.max(0, colOf(span.sourceStart)), c1 = Math.min(spec.cols, colOf(span.sourceEnd));
      if (c1 - c0 < 0.5) continue;
      const a = lerp(span.sourceStart, span.targetStart - scene.songOffset, s), b = lerp(span.sourceEnd, span.targetEnd - scene.songOffset, s);
      const dy = -span.semitones * s * pxPerSemi;
      ctx.drawImage(source as CanvasImageSource, c0, 0, c1 - c0, spec.rows, f.x(a), f.top + dy, f.x(b) - f.x(a), f.bottom - f.top);
    }
    ctx.filter = 'none';
  };
  ctx.globalCompositeOperation = 'lighter';
  const fade = 1 - land;
  layer(scene.melt.before, (1 - s) * fade * 0.55, 7);
  layer(scene.melt.beforeTint, s * fade * 0.55, 7);
  layer(scene.melt.before, (1 - s) * fade, 0);
  layer(scene.melt.beforeTint, s * fade, 0);
  if (land > 0) {
    const out = scene.melt.out, oc0 = Math.max(0, (scene.songOffset - out.t0) / out.dt);
    const oc1 = Math.min(out.cols, (scene.model.duration + scene.songOffset - out.t0) / out.dt);
    for (const [alpha, blur] of [[0.55, 7], [1, 0]] as const) {
      ctx.globalAlpha = alpha * land; if (blur) ctx.filter = `blur(${blur}px)`;
      ctx.drawImage(scene.melt.after as CanvasImageSource, oc0, 0, oc1 - oc0, out.rows, f.x(out.t0 + oc0 * out.dt - scene.songOffset), f.top, f.x(out.t0 + oc1 * out.dt - scene.songOffset) - f.x(out.t0 + oc0 * out.dt - scene.songOffset), f.bottom - f.top);
      ctx.filter = 'none';
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  targets(ctx, scene, f, 'outline');
  caption(ctx, f, amount >= 1 ? 'Spectrogram · repaired audio, measured' : amount <= 0 ? 'Spectrogram · your take' : `Spectrogram · melting into the repair ${Math.round(amount * 100)}%`, compact);
}

function particleAt(p: Particle, s: number) { return { t: lerp(p.rawT, p.songT, s), m: p.midi + p.shift * s }; }

/** Each measured 10 ms frame is a bead that springs onto its repaired pitch, trailing where it came from. */
function drawMagnet(ctx: Ctx, scene: Scene, amount: number, w: number, h: number, compact: boolean) {
  const low = scene.model.lowMidi, high = scene.model.highMidi, f = frame(scene, w, h, low, high, compact);
  backdrop(ctx, scene, f, low, high, w, h, compact);
  const dur = scene.model.duration;
  const local = (p: Particle, a: number) => {
    // Correction is per note span, so every bead of a span moves together; spans start left to right.
    const u = clamp01(a * 1.35 - (p.spanStart / dur) * 0.35);
    return u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(9 * u) * (1 - u) ** 0.5;
  };
  const settled = scene.particles.length ? scene.particles.filter(p => p.target !== null && Math.abs(particleAt(p, local(p, amount)).m - p.target) < 0.3).length / scene.particles.length : 0;
  targets(ctx, scene, f, 'bar', settled);
  ctx.save();
  ctx.beginPath(); ctx.rect(f.left, f.top, f.right - f.left, f.bottom - f.top); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const r = compact ? 2.2 : 3;
  for (const p of scene.particles) {
    const off = p.target === null ? 0 : Math.min(1, Math.abs(particleAt(p, local(p, amount)).m - p.target) / 1.5);
    const color = (alpha: number) => mixRgb(VIZ.repaired, VIZ.sung, off, alpha);
    for (let k = 5; k >= 1; k--) {
      const q = particleAt(p, local(p, Math.max(0, amount - k * 0.035)));
      ctx.fillStyle = color(0.035 * (6 - k) / 5);
      ctx.beginPath(); ctx.arc(f.x(q.t), f.y(q.m), r * (1 - k * 0.08), 0, Math.PI * 2); ctx.fill();
    }
    const q = particleAt(p, local(p, amount));
    ctx.fillStyle = color(0.07); ctx.beginPath(); ctx.arc(f.x(q.t), f.y(q.m), r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color(0.6); ctx.beginPath(); ctx.arc(f.x(q.t), f.y(q.m), r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  caption(ctx, f, `Magnet lanes · ${scene.particles.length} measured moments · ${Math.round(settled * 100)}% within 30 cents`, compact);
}

/** Particles rise out of the waveform at their detected pitch, then glide to the repair. Bright = clear pitch, big = loud. */
function drawChoir(ctx: Ctx, scene: Scene, amount: number, w: number, h: number, compact: boolean) {
  const low = scene.model.lowMidi, high = scene.model.highMidi, f = frame(scene, w, h, low, high, compact);
  backdrop(ctx, scene, f, low, high, w, h, compact);
  targets(ctx, scene, f, 'outline');
  const detect = ease(clamp01(amount / 0.4)), fix = ease(clamp01((amount - 0.45) / 0.55));
  const base = f.bottom - (f.bottom - f.top) * 0.08;
  // The raw waveform the particles come out of.
  ctx.save();
  ctx.beginPath(); ctx.rect(f.left, f.top, f.right - f.left, f.bottom - f.top); ctx.clip();
  ctx.globalAlpha = 0.55 * (1 - detect * 0.6);
  ctx.fillStyle = VIZ.sung;
  const amp = (f.bottom - f.top) * 0.07;
  for (let i = 0; i < scene.wave.length; i++) {
    const t = i * scene.waveDt; if (t > scene.model.duration) break;
    const v = scene.wave[i]! * amp;
    ctx.fillRect(f.x(t), base - v, Math.max(1, f.x(scene.waveDt) - f.x(0) - 0.5), v * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
  for (const p of scene.particles) {
    const rise = clamp01(detect * 1.25 - p.seed * 0.25);
    const q = particleAt(p, fix);
    const x = f.x(q.t), y = lerp(base, f.y(q.m), rise);
    const off = p.target === null ? 0.6 : Math.min(1, Math.abs(q.m - p.target) / 1.5);
    const size = (compact ? 0.9 : 1.2) + p.loud * (compact ? 1.2 : 1.8);
    const bright = 0.35 + 0.65 * clamp01((p.clarity - 0.85) / 0.15);
    const color = (alpha: number) => mixRgb(VIZ.repaired, VIZ.sung, off, alpha);
    if (rise <= 0) continue;
    ctx.fillStyle = color(0.05 * bright * rise); ctx.beginPath(); ctx.arc(x, y, size * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color(0.8 * bright * rise); ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  caption(ctx, f, amount < 0.45 ? `Particle choir · detecting pitch in ${scene.particles.length} slices of 10 ms`
    : amount < 1 ? 'Particle choir · auto-tune pulling each slice onto its note' : 'Particle choir · every measured slice, repaired', compact);
}

export function drawVisual(mode: VisualMode, ctx: Ctx, scene: Scene, amount: number, w: number, h: number) {
  const compact = w < 560;
  ctx.save();
  if (mode === 'melt') drawMelt(ctx, scene, amount, w, h, compact);
  else if (mode === 'magnet') drawMagnet(ctx, scene, amount, w, h, compact);
  else drawChoir(ctx, scene, amount, w, h, compact);
  ctx.restore();
}
