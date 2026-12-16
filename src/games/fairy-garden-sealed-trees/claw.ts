// The conveyor stops at the instant the player drops the claw. The lit ring
// and the grab use the same test, so there is no hidden timing offset.
export { drawClaw } from "./claw-draw";

export interface ClawPrize {
  kindId: string;
  itemId: string;
}

export interface ClawState {
  phase: "ready" | "play" | "won" | "lost";
  prizes: (ClawPrize | null)[];
  prize: ClawPrize | null;
  triesLeft: number;
  // Conveyor travel in capsule spacings, and time into the current grab.
  belt: number;
  grab: number | null;
  caught: number | null;
}

export const CLAW_X = 640;
export const GRIP = 35;
const SPACING = 166;
const TRIES = 3;
const EMPTY_RETURN = 1.4;
const DELIVERED = 2.7;

export function createClaw(prizes: ClawPrize[]): ClawState {
  // Fill the visible belt even when only one costume remains. Once all
  // costumes are collected, each capsule contains a wish star instead.
  const belt: (ClawPrize | null)[] = prizes.length ? [...prizes] : [null];
  while (belt.length < 4) belt.push(...belt);
  return {
    phase: "ready", prizes: belt, prize: null, triesLeft: TRIES,
    belt: 0, grab: null, caught: null,
  };
}

export function capsuleX(state: ClawState, index: number): number {
  const count = state.prizes.length;
  const distance = index + 0.5 - state.belt;
  return CLAW_X + (distance - Math.round(distance / count) * count) * SPACING;
}

export function getClawTarget(state: ClawState): number | null {
  if (state.phase !== "play" || state.grab !== null) return null;
  const index = state.prizes.findIndex((_, i) => Math.abs(capsuleX(state, i) - CLAW_X) <= GRIP);
  return index < 0 ? null : index;
}

export function tapClaw(state: ClawState, _x: number, _y: number): void {
  if (state.phase === "ready") {
    state.phase = "play";
    return;
  }
  if (state.phase !== "play" || state.grab !== null) return;
  state.caught = getClawTarget(state);
  state.grab = 0;
  state.triesLeft -= 1;
}

export function keyClaw(state: ClawState, key: string): void {
  if (key === " " || key === "Enter") tapClaw(state, 0, 0);
}

export function stepClaw(state: ClawState, dt: number): void {
  if (state.phase !== "play" || dt <= 0) return;
  if (state.grab !== null) {
    state.grab += dt;
    if (state.caught !== null) {
      if (state.grab >= DELIVERED) {
        state.phase = "won";
        state.prize = state.prizes[state.caught] ?? null;
      }
      return;
    }
    if (state.grab < EMPTY_RETURN) return;
    dt = state.grab - EMPTY_RETURN;
    state.grab = null;
    if (state.triesLeft === 0) {
      state.phase = "lost";
      return;
    }
  }
  // Give a little extra aiming time after each miss.
  const secondsPerPrize = 1.8 + (TRIES - state.triesLeft) * 0.35;
  state.belt = (state.belt + dt / secondsPerPrize) % state.prizes.length;
}
