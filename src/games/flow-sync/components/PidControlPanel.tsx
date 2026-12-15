import { useState } from "react";
import type { AttemptSettings } from "../types";

type PidControlPanelProps = {
  initialConfig: AttemptSettings;
  onApply: (settings: AttemptSettings) => void;
};

// Built from Trezor's labeled Kp input. Draft text stays text until Apply.
// This lets you erase a field without Number("") silently turning it into zero.
export function PidControlPanel(props: PidControlPanelProps) {
  const [kp, setKp] = useState(String(props.initialConfig.kp));
  const [ki, setKi] = useState(String(props.initialConfig.ki));
  const [kd, setKd] = useState(String(props.initialConfig.kd));
  const [setpoint, setSetpoint] = useState(String(props.initialConfig.setpoint));
  const [workers, setWorkers] = useState(props.initialConfig.workers);
  const [policy, setPolicy] = useState(props.initialConfig.policy);
  const validNumber = (s: string, max: number) => s.trim() !== "" && Number.isFinite(Number(s)) && Number(s) >= 0 && Number(s) <= max;
  const valid = validNumber(kp, 20) && validNumber(ki, 5) && validNumber(kd, 10) && validNumber(setpoint, 100);
  return (
    <form className="fs-tuning" onSubmit={event => {
      event.preventDefault();
      if (valid) props.onApply({ kp: Number(kp), ki: Number(ki), kd: Number(kd), setpoint: Number(setpoint), workers, policy });
    }}>
      <div className="fs-field-grid">
        <label>Kp / response<input type="number" min="0" max="20" step="any" value={kp} onChange={e => setKp(e.target.value)} /></label>
        <label>Ki / accumulated error<input type="number" min="0" max="5" step="any" value={ki} onChange={e => setKi(e.target.value)} /></label>
        <label>Kd / damping<input type="number" min="0" max="10" step="any" value={kd} onChange={e => setKd(e.target.value)} /></label>
        <label>Setpoint / %<input type="number" min="0" max="100" step="any" value={setpoint} onChange={e => setSetpoint(e.target.value)} /></label>
        <label>Worker pool<select value={workers} onChange={e => setWorkers(Number(e.target.value))}>
          <option value={1}>1 worker</option><option value={2}>2 workers</option><option value={3}>3 workers</option>
        </select></label>
        <label>Dispatch policy<select value={policy} onChange={e => setPolicy(e.target.value as AttemptSettings["policy"])}>
          <option value="dag">DAG / backfill immediately</option><option value="batch">Batch / wait for wave</option>
        </select></label>
      </div>
      {!valid && <p role="status">Enter all four numbers. Limits: Kp 0-20, Ki 0-5, Kd 0-10, setpoint 0-100.</p>}
      <div className="fs-apply"><button className="fs-primary" type="submit" disabled={!valid}>Apply &amp; reset</button>
        <span>Draft edits do not affect the running attempt. Apply starts a fresh, comparable run.</span></div>
    </form>
  );
}
