import { useCallback, useEffect, useState } from "react";
import { createChallenge, starterSettings } from "../challenges";
import type { AttemptSettings } from "../types";

/** React owns playback. The engine owns time, material, work, and success. */
export function useChallengeRunner() {
  const [session, setSession] = useState(() => createChallenge("steady"));
  const [frame, setFrame] = useState(session.frame);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cursor, setCursor] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [previous, setPrevious] = useState<{ timeMs: number; status: string } | null>(null);

  const tick = useCallback(() => {
    try {
      const next = session.step();
      setFrame(next);
      if (next.status !== "running") setRunning(false);
      return next.status === "running";
    } catch (e) {
      setRunning(false); setError(e instanceof Error ? e.message : "Simulation failed");
      return false;
    }
  }, [session]);

  useEffect(() => {
    if (!running) return;
    let last: number | null = null;
    let accumulated = 0;
    let handle = 0;
    const animate = (now: number) => {
      // Hidden tabs do not earn simulated stability time or produce surprise catch-up.
      if (document.hidden) { last = null; accumulated = 0; }
      else if (last !== null) {
        accumulated += Math.min(now - last, 250) * speed;
        while (accumulated >= session.config.tickMs && session.frame.status === "running") {
          accumulated -= session.config.tickMs;
          if (!tick()) return;
        }
      }
      last = document.hidden ? null : now;
      if (session.frame.status === "running") handle = requestAnimationFrame(animate);
    };
    handle = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(handle);
  }, [running, session, speed, tick]);

  function restart(settings: AttemptSettings = session.settings, levelId = session.level.id) {
    try {
      const next = createChallenge(levelId, settings); // Validate before replacing the useful current attempt.
      setPrevious(levelId === session.level.id ? { timeMs: frame.world.timeMs, status: frame.status } : null);
      setSession(next); setFrame(next.frame);
      setRunning(false); setCursor(null); setError(null); setAttempt(n => n + 1);
    } catch (e) { setRunning(false); setError(e instanceof Error ? e.message : "Invalid settings"); }
  }
  function inspect(index: number) {
    setRunning(false);
    setCursor(Math.max(0, Math.min(session.frames.length - 1, index)));
  }
  return {
    session, frame: cursor === null ? frame : session.frames[cursor] ?? frame,
    running, speed, setSpeed, cursor, inspect, attempt, error, previous,
    play: () => { if (!error && session.frame.status === "running") { setCursor(null); setRunning(true); } },
    pause: () => setRunning(false), step: () => { setCursor(null); tick(); },
    live: () => setCursor(null), restart,
    selectLevel: (id: string) => restart(session.settings ?? starterSettings, id),
  };
}
