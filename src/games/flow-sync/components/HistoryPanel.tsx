import type { ChallengeFrame } from "../challenges";

export function HistoryPanel({ frames, cursor, inspect, live, band, setpoint }: {
  frames: readonly ChallengeFrame[]; cursor: number | null; inspect: (index: number) => void; live: () => void;
  band: readonly [number, number]; setpoint: number;
}) {
  const end = Math.max(1000, frames.at(-1)?.world.timeMs ?? 0);
  const x = (time: number) => 40 + time / end * 640;
  const y = (level: number) => 150 - level * 1.2;
  const path = (value: (frame: ChallengeFrame) => number) => frames.map((f, i) => `${i ? "L" : "M"}${x(f.world.timeMs).toFixed(2)},${y(value(f)).toFixed(2)}`).join(" ");
  const viewed = frames[cursor ?? frames.length - 1];
  return <section className="fs-history" aria-label="Recorded process history">
    <div className="fs-section-title"><h3>One clock. The whole factory.</h3><span>Tank % / output L/s</span></div>
    <svg viewBox="0 0 730 185" className="fs-chart" role="img" aria-label="Tank and PID output over simulated time">
      <rect x="40" y={y(band[1])} width="640" height={(band[1] - band[0]) * 1.2} className="fs-band" />
      {[0, 25, 50, 75, 100].map(n => <g key={n}><line x1="40" x2="680" y1={y(n)} y2={y(n)} className="fs-gridline" /><text x="7" y={y(n) + 4}>{n}%</text><text x="690" y={y(n) + 4}>{n / 10}</text></g>)}
      <line x1="40" x2="680" y1={y(setpoint)} y2={y(setpoint)} className="fs-setpoint-line" />
      <path d={path(f => f.world.tankLevel / f.world.tankCapacity * 100)} className="fs-tank-line" />
      <path d={path(f => f.world.pid.output * 10)} className="fs-output-line" />
      <line x1={x(viewed?.world.timeMs ?? 0)} x2={x(viewed?.world.timeMs ?? 0)} y1="25" y2="155" className="fs-cursor" />
      {[0, .25, .5, .75, 1].map(fraction => <text key={fraction} x={x(end * fraction) - 10} y="176">{(end * fraction / 1000).toFixed(1)}s</text>)}
    </svg>
    <p className="fs-chart-legend"><span>Solid teal: tank, left axis</span><span>Dashed gold: PID output, right axis</span><span>Shaded band: level objective</span></p>
    <label className="fs-scrubber">Inspect recorded time<input type="range" min={0} max={Math.max(0, frames.length - 1)} step={1}
      value={cursor ?? frames.length - 1} onChange={e => inspect(Number(e.target.value))} disabled={frames.length < 2} /></label>
    <div className="fs-section-title"><span>{cursor === null ? "Live view" : `Recorded view at ${((viewed?.world.timeMs ?? 0) / 1000).toFixed(1)}s; simulation paused. All panels show this same tick.`}</span>
      {cursor !== null && <button type="button" onClick={live}>Return to live</button>}</div>
  </section>;
}
