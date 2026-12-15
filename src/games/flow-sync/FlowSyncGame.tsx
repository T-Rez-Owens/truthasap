import { challenges, referenceSettings } from "./challenges";
import { PidControlPanel } from "./components/PidControlPanel";
import { FactoryView } from "./components/FactoryView";
import { HistoryPanel } from "./components/HistoryPanel";
import { useChallengeRunner } from "./hooks/useChallengeRunner";
import "./flow-sync.css";

export function FlowSyncGame() {
  const runner = useChallengeRunner();
  const { session, frame } = runner;
  const { world } = frame;
  const finished = session.frame.status !== "running";
  return <div className="fs-lab">
    <nav className="fs-levels" aria-label="Challenges">
      {challenges.map(level => <button type="button" key={level.id} aria-pressed={session.level.id === level.id}
        onClick={() => runner.selectLevel(level.id)}>{level.name}</button>)}
    </nav>
    <header className="fs-mission"><div><p className="fs-small">FLOW SYNC / CONTROL ROOM</p><h2>{session.level.name}</h2><p>{session.level.brief}</p></div>
      <div className="fs-clock"><strong data-testid="simulation-time">{(world.timeMs / 1000).toFixed(1)}s</strong><span>of {session.level.limitMs / 1000}s / attempt {runner.attempt}</span></div>
    </header>
    <div className="fs-playback">
      <button type="button" className="fs-primary" onClick={runner.running ? runner.pause : runner.play} disabled={finished || !!runner.error}>{runner.running ? "Pause" : "Run"}</button>
      <button type="button" onClick={runner.step} disabled={runner.running || finished || runner.cursor !== null || !!runner.error}>Step 0.1s</button>
      <button type="button" onClick={() => runner.restart()}>Retry</button>
      <label>Playback speed<select value={runner.speed} onChange={e => runner.setSpeed(Number(e.target.value))}>
        <option value={1}>1x</option><option value={4}>4x</option><option value={8}>8x</option>
      </select></label><span className="fs-subtle">Fixed 0.1s ticks. Speed changes playback, not the physics.</span>
    </div>
    {runner.error && <p role="alert" className="fs-error">Attempt not replaced: {runner.error}. Correct the settings and apply again.</p>}
    <section className={`fs-objective fs-objective-${frame.status}`} aria-label="Objective evidence">
      <div><strong data-testid="attempt-status">{frame.status === "won" ? "Challenge cleared" : frame.status === "lost" ? "Try another tune" : runner.cursor !== null ? "Recorded state" : "Challenge in progress"}</strong>
        <p>{frame.reason}</p></div>
      <div className="fs-progress-summary"><span>{world.completedBatches}/{session.level.products} deliveries / {session.level.synchronize ? "0.5s handoff window" : `${(frame.heldMs / 1000).toFixed(1)}/${session.level.holdMs / 1000}s held`}</span>
        <progress max={1} value={frame.progress} aria-label="Challenge progress" /></div>
    </section>
    <FactoryView frame={frame} settings={session.settings} moving={runner.running && runner.cursor === null} />
    <HistoryPanel frames={session.frames} cursor={runner.cursor} inspect={runner.inspect} live={runner.live}
      band={session.level.band} setpoint={session.settings.setpoint} />
    <section className="pid-controls fs-control-panel">
      <div className="fs-section-title"><h3>PID controls</h3><span>Your component / now connected to the plant</span></div>
      <PidControlPanel key={runner.attempt} initialConfig={session.settings} onApply={settings => runner.restart(settings)} />
      <p className="fs-applied">Applied: Kp {session.settings.kp}, Ki {session.settings.ki}, Kd {session.settings.kd}, target {session.settings.setpoint}% / {session.settings.workers} workers / {session.settings.policy.toUpperCase()}</p>
      <details className="fs-hint"><summary>Need a starting point?</summary><p>{session.level.hint}</p>
        <p>This is a simplified tank-level game, not a tuning guide for real equipment.</p>
        <button type="button" onClick={() => runner.restart({ ...referenceSettings, policy: session.settings.policy, workers: session.settings.workers })}>Load example tuning</button>
      </details>
    </section>
    <footer className="fs-footer"><span>{runner.previous ? `Previous attempt: ${runner.previous.status === "running" ? "stopped" : runner.previous.status} at ${(runner.previous.timeMs / 1000).toFixed(1)}s` : "Experiment: change one setting, apply, and compare the next run."}</span>
      <span>Scrubbing is inspection, not a new simulation branch. Retry starts a fresh attempt.</span></footer>
  </div>;
}
