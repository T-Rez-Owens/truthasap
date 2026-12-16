import { TOP_GEM } from "./palette";

export const CHUTES = [
  { name: "Starter", cost: 0, interval: 0.9 },
  { name: "Quick launch", cost: 3, interval: 1 / 4 },
  { name: "Rapid launch", cost: 6, interval: 1 / 12 },
  { name: "Chute merging", cost: 12, interval: 1 / 12 },
] as const;
export const MAX_CHUTE = CHUTES.length - 1;

export function chuteRank(value: number): number {
  return Number.isInteger(value) && value >= 0 && value <= MAX_CHUTE ? value : 0;
}

export function chuteSetting(rank: number) {
  return CHUTES[chuteRank(rank)] ?? CHUTES[0];
}

export type ChuteAction = { kind: "merge" | "launch"; level: number };

// Auto (-1) resolves waiting triples first, then launches singles. A chosen
// color holds smaller gems for future matches. Zero bypasses merging.
export function chuteAction(tray: readonly number[], rank: number, target: number): ChuteAction | null {
  const goal = rank === MAX_CHUTE ? target : 0;
  if (goal !== 0) {
    const match = tray.findIndex((count, i) => count >= 3 && i <= TOP_GEM && (goal < 0 || i < goal));
    if (match >= 0) return { kind: "merge", level: match };
  }
  const level = tray.findIndex((count, i) => count > 0 && i >= goal);
  return level < 0 ? null : { kind: "launch", level };
}

// Consume exactly three on each tick. The next tick can merge the result.
export function mergeInChute(tray: number[], level: number): "wish" | "merge" | null {
  if ((tray[level] ?? 0) < 3) return null;
  tray[level] = (tray[level] ?? 0) - 3;
  if (level === TOP_GEM) return "wish";
  tray[level + 1] = (tray[level + 1] ?? 0) + 1;
  return "merge";
}
