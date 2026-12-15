import { useState } from "react";
import type { ChallengeFrame } from "../challenges";
import type { AttemptSettings } from "../types";

export function FactoryView({ frame, settings, moving }: { frame: ChallengeFrame; settings: AttemptSettings; moving: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const world = frame.world;
  const tankPercent = world.tankLevel / world.tankCapacity * 100;
  const selectedJob = world.jobs.find(j => j.id === selected);
  const position = (id: string) => {
    const index = world.jobs.findIndex(j => j.id === id);
    return { x: 24 + index % 4 * 178, y: 24 + Math.floor(index / 4) * 128 };
  };
  return (
    <section className="fs-plant" aria-label="Live factory" data-moving={moving}>
      <div className="fs-section-title"><h3>Discrete work</h3><span>{settings.policy === "dag" ? "Ready work backfills free workers" : "Each wave waits for its slowest job"}</span></div>
      <div className="fs-dag-scroll"><svg className="fs-dag" viewBox={`0 0 735 ${world.jobs.length > 4 ? 260 : 132}`} role="img" aria-label="Dependency graph">
        {world.jobs.flatMap(job => job.dependencies.map(dependency => {
          const start = position(dependency), end = position(job.id);
          return <path key={`${dependency}-${job.id}`} className={`fs-edge ${job.status === "running" ? "fs-edge-active" : ""}`}
            d={`M ${start.x + 144} ${start.y + 42} L ${end.x} ${end.y + 42}`} />;
        }))}
        {world.jobs.map(job => {
          const { x, y } = position(job.id);
          const status = job.starved ? "fluid-starved" : job.status;
          return <g key={job.id} transform={`translate(${x},${y})`} className={`fs-node fs-node-${status}`}>
            <rect width="144" height="86" rx="10" />
            <text x="12" y="23" className="fs-node-title">{job.label}</text>
            <text x="12" y="44">{status.toUpperCase()}</text>
            <rect x="12" y="58" width="120" height="5" rx="2" className="fs-track" />
            <rect x="12" y="58" width={120 * job.elapsedMs / job.durationMs} height="5" rx="2" className="fs-progress" />
            <text x="12" y="78">{job.workerId ? `W${job.workerId} / ` : ""}{(job.elapsedMs / 1000).toFixed(1)} / {job.durationMs / 1000}s</text>
          </g>;
        })}
      </svg></div>
      <div className="fs-node-buttons" aria-label="Inspect a job">
        {world.jobs.map(job => <button type="button" key={job.id} aria-label={`Inspect ${job.label}`} aria-pressed={selected === job.id}
          onClick={() => setSelected(job.id)}>{job.label}</button>)}
      </div>
      <p className="fs-inspector" data-testid="job-inspector">{selectedJob ? `${selectedJob.label}: ${selectedJob.reason}` : "Select a job above to see why it is waiting, running, or finished."}</p>
      <div className="fs-workers" aria-label="Worker allocation">
        {Array.from({ length: settings.workers }, (_, i) => {
          const job = world.jobs.find(j => j.workerId === i + 1);
          return <div key={i} data-busy={!!job}><strong>W{i + 1}</strong><span>{job ? `${job.label}${job.starved ? " / fluid-starved" : ""}` : "Idle"}</span></div>;
        })}
      </div>
      <div className="fs-fluid">
        <div className="fs-pump"><span className="fs-small">CONTINUOUS PRODUCER</span><strong>{world.inflowPerSecond.toFixed(2)} <small>L/s</small></strong>
          <span>PID requests {world.pid.output.toFixed(2)} L/s</span><meter min={0} max={10} value={world.pid.output} aria-label="Controller output" /></div>
        <div className={`fs-pipe ${world.inflowPerSecond > 0.01 ? "fs-flowing" : ""}`} aria-hidden="true" />
        <div className="fs-tank-wrap"><div className="fs-tank" role="meter" aria-label="Buffer tank level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tankPercent}>
          <div className="fs-liquid" style={{ height: `${tankPercent}%` }} /><div className="fs-setpoint" style={{ bottom: `${settings.setpoint}%` }} />
          <strong>{tankPercent.toFixed(1)}%</strong></div><span>100 L buffer / target {settings.setpoint}%</span></div>
        <div className={`fs-pipe ${world.outflowPerSecond > 0.01 ? "fs-flowing" : ""}`} aria-hidden="true" />
        <div className="fs-pump"><span className="fs-small">BATCH + CONTINUOUS DRAW</span><strong>{world.outflowPerSecond.toFixed(2)} <small>L/s</small></strong>
          <span>{world.completedBatches} delivered / {world.starvationVolume.toFixed(1)} L unmet demand</span></div>
      </div>
    </section>
  );
}
