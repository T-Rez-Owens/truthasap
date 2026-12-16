// The board is disposable. Only the strongest completed shift on each
// floor and the fractional progress of its imports belong to the world.
export const WIDTH = 7;
export const HEIGHT = 5;
export const SHIFT = 12;
export type QuarryTool = "d" | "r" | "b" | ".";
type Rates = { gems: number; metal: number; helium: number; dirt: number };
const zero = (): Rates => ({ gems: 0, metal: 0, helium: 0, dirt: 0 });
const resources = ["gems", "metal", "helium", "dirt"] as const;
function cells(board: string, code: string): number[] {
  const indexes: number[] = [];
  for (let i = 0; i < board.length; i++) if (board[i] === code) indexes.push(i);
  return indexes;
}

function level(name: string, depth: number, color: number, belts: number, rows: string[], scale: number) {
  const board = rows.join("");
  const seams = cells(board, "G");
  return { name, depth, color, belts, board, seams, lift: board.indexOf("L"), max: 4 * seams.length,
    rates: { gems: 12 * scale, metal: 3 * scale, helium: scale, dirt: 6 * scale } };
}

export const QUARRIES = [
  level("Peach Hollow", 1, 1, 5, [
    ".......",
    "G......",
    "..##..L",
    "..#....",
    "...G...",
  ], 1),
  level("Honeycomb", 2, 2, 6, [
    "G.....G",
    ".##.##.",
    ".......",
    "..#.#..",
    "...L...",
  ], 1.5),
  level("Jade Falls", 4, 3, 6, [
    "G.....G",
    "..#.#..",
    "L...#..",
    ".##....",
    "...G...",
  ], 2),
  level("Blue Chasm", 6, 4, 13, [
    "..L....",
    ".###.#.",
    "....#..",
    "....#..",
    "G..G..G",
  ], 3),
  level("Violet Fault", 9, 5, 10, [
    "G..G...",
    ".....#.",
    ".##...L",
    ".....#.",
    "G..G...",
  ], 4),
];
export type Quarry = typeof QUARRIES[number];

const adjacent = Array.from({ length: WIDTH * HEIGHT }, (_, i) => [
  i - WIDTH, i + WIDTH, ...(i % WIDTH ? [i - 1] : []), ...(i % WIDTH < WIDTH - 1 ? [i + 1] : []),
].filter(n => n >= 0 && n < WIDTH * HEIGHT));

export function spotName(i: number): string {
  return String.fromCharCode(65 + i % WIDTH) + (Math.floor(i / WIDTH) + 1);
}

export function drillSpot(q: Quarry, i: number): boolean {
  return q.board[i] === "." && adjacent[i]!.some(n => q.board[n] === "G");
}

export interface Trip {
  digger: number;
  seam: number;
  path: number[];
  belt: boolean;
  period: number;
  loads: number;
}

// Each seam has one crew, and its truck or belt must run continuously to
// the lift. Shared trunks are allowed. A turn costs the same as a straight.
function route(q: Quarry, board: string, digger: number, seam: number, belt: boolean): Trip | null {
  const code = belt ? "b" : "r";
  const visited = new Set([digger]);
  const jobs = [[digger]];
  for (const path of jobs) {
    for (const n of adjacent[path.at(-1)!]!) {
      if (visited.has(n)) continue;
      if (n === q.lift) {
        const period = Math.max(3, 1 + path.length * (belt ? 0.25 : 0.4));
        return { digger, seam, path: [...path, n], belt, period, loads: Math.floor(SHIFT / period) };
      }
      if (board[n] !== code) continue;
      visited.add(n);
      jobs.push([...path, n]);
    }
  }
  return null;
}

// The first lesson contrasts a short haul with a six-step haul on the same floor.
export const lessonBoard = [".......", "G.rrrrr", "..##..L", "..#drrr", "...G..."].join("");
export const lessonDigger = 8; // B2
export const lessonLane = [9, 10, 11, 12, 13]; // C2 through G2

export function survey(q: Quarry, board: string) {
  const trips: Trip[] = [];
  const broken: number[] = [];
  const diggers = cells(board, "d");
  const assignments = diggers.map(digger => ({
    digger, seam: adjacent[digger]?.find(n => q.board[n] === "G"),
  }));
  const belts = cells(board, "b").length;
  const invalid = board.length !== q.board.length || belts > q.belts || diggers.length > q.seams.length ||
    [...board].some((tile, i) => q.board[i] === "." ? !".drb".includes(tile) : tile !== q.board[i]);
  if (!invalid) {
    for (const { digger, seam } of assignments) {
      if (seam === undefined) { broken.push(digger); continue; }
      const truck = route(q, board, digger, seam, false);
      const belt = route(q, board, digger, seam, true);
      const trip = belt && (!truck || belt.period < truck.period) ? belt : truck;
      if (!trip) { broken.push(digger); continue; }
      const existing = trips.findIndex(t => t.seam === seam);
      if (existing < 0) trips.push(trip);
      else {
        if (trip.period < trips[existing]!.period) {
          broken.push(trips[existing]!.digger);
          trips[existing] = trip;
        } else broken.push(digger);
      }
    }
  }
  const loads = trips.reduce((sum, t) => sum + t.loads, 0);
  const rank = loads === q.max ? "Gold" : loads * 4 >= q.max * 3 ? "Silver" : loads ? "Bronze" : "Unranked";
  const conflicts = q.seams.flatMap(seam => {
    const crew = assignments.filter(a => a.seam === seam).map(a => a.digger);
    return crew.length > 1 ? [{ seam, crew }] : [];
  });
  return { diggers, belts, trips, broken, invalid, loads, rank, assignments, conflicts };
}

export function miningIssue(q: Quarry, result: ReturnType<typeof survey>) {
  const clash = result.conflicts[0];
  if (clash) {
    const spare = q.seams.find(i => !result.assignments.some(a => a.seam === i));
    const move = clash.crew.find(i => result.broken.includes(i)) ?? clash.crew[0]!;
    const target = spare === undefined ? "" : " beside the unused seam at " + spotName(spare);
    return clash.crew.map(spotName).join(" and ") + " both dig " + spotName(clash.seam) +
      ". One machine per seam. Choose Excavator, tap " + spotName(move) + ", then tap a gold +" + target + ".";
  }
  if (result.broken.length) return spotName(result.broken[0]!) +
    " has no continuous route to the lift. Join edges with only truck lanes or only conveyors. No diagonals.";
  return "";
}

export function delivered(trip: Trip, time: number): number {
  return Math.floor(Math.min(SHIFT, Math.max(0, time)) / trip.period);
}

export function output(q: Quarry, loads: number): Rates {
  const rates = zero();
  for (const key of resources) rates[key] = q.rates[key] * loads / q.max;
  return rates;
}

interface Best { board: string; loads: number; progress: Rates }
export interface Quarries { best: (Best | null)[] }

export function newQuarries(): Quarries {
  return { best: QUARRIES.map(() => null) };
}

export function recordShift(state: Quarries, index: number, board: string, depth: number, elapsed: number): boolean {
  const q = QUARRIES[index];
  if (!q || typeof board !== "string" || board.length !== WIDTH * HEIGHT ||
      !Number.isFinite(depth) || q.depth > Math.max(1, depth) || !Number.isFinite(elapsed) || elapsed < SHIFT) return false;
  const { loads, broken, invalid } = survey(q, board);
  const previous = state.best[index];
  if (invalid || broken.length || loads <= (previous?.loads ?? 0)) return false;
  state.best[index] = { board, loads, progress: previous?.progress ?? zero() };
  return true;
}

export function parseQuarries(raw: unknown): Quarries {
  const state = newQuarries();
  const saved = (raw as Partial<Quarries> | null)?.best;
  if (!Array.isArray(saved)) return state;
  QUARRIES.forEach((q, index) => {
    const entry = saved[index];
    // Recompute output from the actual layout. Scores and capacities in an
    // imported save are not authoritative.
    if (!entry || !recordShift(state, index, entry.board, q.depth, SHIFT)) return;
    for (const key of resources) {
      const part = entry.progress?.[key];
      if (Number.isFinite(part) && part >= 0 && part < 1) state.best[index]!.progress[key] = part;
    }
  });
  return state;
}

export function quarryRates(state: Quarries): Rates {
  const totals = zero();
  QUARRIES.forEach((q, i) => {
    const best = state.best[i];
    if (!best) return;
    const rates = output(q, best.loads);
    for (const key of resources) totals[key] += rates[key];
  });
  return totals;
}

// A report is a delta. No production from the practice shift itself.
// Carry fractional units across saves and layout improvements.
export function stepQuarries(state: Quarries, dt: number) {
  const result = { gems: [] as number[], metal: 0, helium: 0, dirt: 0 };
  if (!Number.isFinite(dt) || dt <= 0) return result;
  const minutes = Math.min(dt, 7200) / 60;
  for (let i = 0; i < QUARRIES.length; i++) {
    const best = state.best[i];
    if (!best) continue;
    const q = QUARRIES[i]!;
    const ratio = minutes * best.loads / q.max;
    for (const key of resources) {
      const units = best.progress[key] + q.rates[key] * ratio;
      const whole = Math.floor(units + 1e-9);
      best.progress[key] = Math.max(0, units - whole);
      if (key === "gems") {
        for (let n = 0; n < whole; n++) result.gems.push(q.color);
      } else result[key] += whole;
    }
  }
  return result;
}
