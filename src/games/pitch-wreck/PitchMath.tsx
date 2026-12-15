import { useMemo, useState } from 'react';
import { analyzePitchWindow } from './pitch-lab';
import { envelope, sampleWindow } from './rescue-timeline';
import type { Pcm } from './types';

const PLOT_WIDTH = 288;
const LEFT = 12;
const RIGHT = LEFT + PLOT_WIDTH;
const fmt = (n: number, digits = 1) => n.toFixed(digits);
function chartPath(points: readonly (readonly [number, number])[]) {
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

export function PitchMath({ pcm, start = 0, end = pcm.samples.length / pcm.sampleRate }:
  { pcm: Pcm; start?: number; end?: number }) {
  const [position, setPosition] = useState(50);
  const window = useMemo(() => sampleWindow(pcm, start + (end - start) * position / 100, { start, end }),
    [pcm, start, end, position]);
  const reading = useMemo(() => analyzePitchWindow(window.samples, pcm.sampleRate), [window, pcm.sampleRate]);
  const wave = useMemo(() => envelope(window.samples, PLOT_WIDTH), [window]);
  const peakSample = Math.max(.01, ...wave.flatMap(bin => [Math.abs(bin.min), Math.abs(bin.max)]));
  const peakBin = Math.max(.001, ...reading.spectrum.map(bin => bin.magnitude));
  const maxLag = reading.repetition.at(-1)?.lag ?? 1;
  const atLag = (lag: number) => LEFT + lag / maxLag * PLOT_WIDTH;
  const windowMs = 1000 * window.samples.length / pcm.sampleRate;
  const periodMs = reading.periodSamples === null ? null : reading.periodSamples / pcm.sampleRate * 1000;
  const pitch = reading.frequencyHz === null ? 'No reliable pitch'
    : `${fmt(reading.frequencyHz)} Hz · ${Math.round(reading.periodicity * 100)}% periodicity`;
  return <section className="pw-math" aria-label="Pitch math">
    <div className="pw-lab-top"><div><p className="pw-kicker">LOOK INSIDE A SLICE</p><h3>Pitch math</h3></div>
      <span className="pw-lab-tag">Learning estimator · not used for scoring</span></div>
    <label>Analysis window within this slice
      <input type="range" min="0" max="100" value={position} onChange={e => setPosition(Number(e.target.value))} />
    </label>
    <p className="pw-math-result"><strong>{pitch}</strong><span>
      {fmt(window.startSample / pcm.sampleRate, 3)} s · {fmt(windowMs, 0)} ms · {window.samples.length.toLocaleString()} actual samples
    </span></p>
    <div className="pw-math-grid">
      <figure><svg viewBox="0 0 312 92" role="img" aria-label="Actual selected sample waveform">
        <line x1={LEFT} x2={RIGHT} y1="44" y2="44" className="pw-math-gridline"/>
        <path d={wave.map(({ min, max }, i) => {
          const x = LEFT + (i + .5) / wave.length * PLOT_WIDTH;
          return `M${x.toFixed(2)},${(44 - max / peakSample * 30).toFixed(2)}V${(44 - min / peakSample * 30).toFixed(2)}`;
        }).join(' ')} className="pw-math-wave" strokeLinecap="round"/>
        <text x={LEFT} y="86">0 ms</text><text x={RIGHT} y="86" textAnchor="end">{fmt(windowMs, 0)} ms</text>
      </svg><figcaption><strong>1 · Samples</strong> A close-up of the recorded pressure wave.</figcaption></figure>
      <figure><svg viewBox="0 0 312 92" role="img" aria-label="FFT magnitude spectrum of the selected samples">
        <line x1={LEFT} x2={RIGHT} y1="73" y2="73" className="pw-math-gridline"/>
        <path d={reading.spectrum.filter(bin => bin.hz <= 2400).map(bin =>
          `M${(LEFT + bin.hz / 2400 * PLOT_WIDTH).toFixed(2)},73v${(-bin.magnitude / peakBin * 59).toFixed(2)}`).join(' ')} className="pw-math-spectrum"/>
        <text x={LEFT} y="86">0 Hz</text><text x={RIGHT} y="86" textAnchor="end">2,400 Hz</text>
      </svg><figcaption><strong>2 · FFT spectrum</strong> Which frequencies are present. The tallest spike isn’t always the note.</figcaption></figure>
      <figure><svg viewBox="0 0 312 92" role="img" aria-label="Repetition score by lag of the selected samples">
        <line x1={LEFT} x2={RIGHT} y1="44" y2="44" className="pw-math-gridline"/>
        <polyline points={chartPath(reading.repetition.map(({ lag, periodicity }) => [atLag(lag), 44 - periodicity * 30]))}
          className="pw-math-repeat"/>
        {reading.periodSamples !== null && <>
          <line x1={atLag(reading.periodSamples)} x2={atLag(reading.periodSamples)} y1="10" y2="76" className="pw-math-peak"/>
          <circle cx={atLag(reading.periodSamples)} cy={44 - reading.periodicity * 30} r="4" className="pw-math-dot"/>
        </>}
        <text x={LEFT} y="86">0 ms lag</text><text x={RIGHT} y="86" textAnchor="end">{fmt(maxLag / pcm.sampleRate * 1000)} ms</text>
      </svg><figcaption><strong>3 · Repetition</strong> {periodMs === null ? 'No convincing repeat in this window.'
        : `Repeats after ${fmt(periodMs, 2)} ms. 1,000 ÷ period = ${fmt(reading.frequencyHz!)} Hz.`}</figcaption></figure>
    </div>
    <details><summary>How the pitch math works</summary>
      <ol className="pw-pitch-formula">
        <li>Subtract the window's average to remove its DC offset.</li>
        <li>Apply a Hann taper and use the FFT to display the frequencies present.</li>
        <li>For autocorrelation, zero-pad the untapered window, then inverse FFT the squared spectral magnitudes.
          Divide by the energy in the overlapping samples to compare periods fairly.</li>
        <li>Pick an early, strong repetition peak. Sample rate ÷ peak lag gives the pitch in Hz.</li>
      </ol>
    </details>
    <p className="pw-muted">This estimator is separate from Pitchy, which still drives Rescue and score verification. The charts have separate scales. Periodicity measures similarity after shifting the signal; it is not a probability.</p>
  </section>;
}
