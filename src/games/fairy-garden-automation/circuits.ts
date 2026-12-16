import { TRAY_MAX } from "./economy";
import { GEM_LADDER } from "./palette";

export const FILL_KINDS = ["grass", "field", "mud"] as const;
export type FillKind = typeof FILL_KINDS[number];
export const FILL_LIMIT = 1_000_000;
export const RECIPES: readonly { kind: FillKind; yield: number }[] = [
  { kind: "grass", yield: 1 }, // Pink
  { kind: "field", yield: 1 }, // Peach
  { kind: "grass", yield: 2 }, // Lemon
  { kind: "field", yield: 2 }, // Mint
  { kind: "mud", yield: 3 },   // Sky
  { kind: "mud", yield: 4 },   // Lilac
  { kind: "field", yield: 8 }, // Rainbow
];

export const SHARES = [0, 25, 50, 75, 100] as const;
export const SIGNALS = ["always", "stock", "room", "fill"] as const;
export const OPERATORS = ["<", "<=", "=", ">=", ">"] as const;
export interface CircuitRule {
  share: typeof SHARES[number];
  signal: typeof SIGNALS[number];
  op: typeof OPERATORS[number];
  threshold: number;
  // Progress toward the next grinder slot, in quarter-gem steps.
  phase: number;
  sent: number;
  ground: number;
}

export interface Circuits {
  fill: Record<FillKind, number>;
  rules: CircuitRule[];
  ground: number;
}

// Road pigments are permanent discoveries. Spending fill never removes a color.
export function roadColors(circuits: Circuits): number[] {
  return [-1, ...circuits.rules.flatMap((rule, i) => rule.ground > 0 ? [i] : [])];
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function count(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  return typeof value === "number" && Number.isSafeInteger(value) ? Math.max(0, Math.min(value, max)) : 0;
}

function readRule(raw: unknown): CircuitRule {
  const r = record(raw);
  const signal = SIGNALS.find(x => x === r.signal);
  const op = OPERATORS.find(x => x === r.op);
  const threshold = count(r.threshold, signal === "fill" ? FILL_LIMIT : TRAY_MAX);
  // A damaged condition must never turn conditional grinding into an unconditional order.
  const valid = signal === "always" || (signal && op && threshold === r.threshold);
  const share = valid ? SHARES.find(x => x === r.share) ?? 0 : 0;
  return {
    share, signal: signal ?? "always", op: op ?? ">=", threshold,
    phase: count(r.phase, 3), sent: count(r.sent), ground: count(r.ground),
  };
}

export function readCircuits(raw?: unknown): Circuits {
  const data = record(raw);
  const materials = record(data.fill);
  const fill = { grass: 0, field: 0, mud: 0 };
  for (const kind of FILL_KINDS) fill[kind] = count(materials[kind], FILL_LIMIT);
  const configs = Array.isArray(data.rules) ? data.rules : [];
  const rules = GEM_LADDER.map((_, level) => readRule(configs[level]));
  return { fill, rules, ground: rules.reduce((sum, rule) => sum + rule.ground, 0) };
}

function matches(value: number, rule: CircuitRule): boolean {
  switch (rule.op) {
    case "<": return value < rule.threshold;
    case "<=": return value <= rule.threshold;
    case "=": return value === rule.threshold;
    case ">=": return value >= rule.threshold;
    case ">": return value > rule.threshold;
  }
}

type Output = "tray" | "ground" | "blocked";

// A closed gate or a full bin bypasses the splitter, preserving its place.
function gate(rule: CircuitRule, stock: number, room: number, stored: number, amount: number) {
  const signal = rule.signal === "room" ? room : rule.signal === "fill" ? stored : stock;
  const open = rule.signal === "always" || matches(signal, rule);
  const full = stored + amount > FILL_LIMIT;
  const share = open && !full ? rule.share : 0;
  return { signal, open, full, share };
}

// Read-only preview, also used by the live panel.
export function circuitStatus(state: Circuits, tray: readonly number[], level: number, room: number) {
  const rule = state.rules[level]!;
  const recipe = RECIPES[level]!;
  const { signal, open, full, share } = gate(rule, tray[level] ?? 0, room, state.fill[recipe.kind], recipe.yield);
  const phase = rule.phase + share / 25;
  const next: Output = phase >= 4 ? "ground" : room > 0 ? "tray" : "blocked";
  return { signal, open, full, share, phase: phase % 4, next };
}

function grind(state: Circuits, level: number, amount = 1): void {
  const recipe = RECIPES[level]!;
  state.fill[recipe.kind] += amount * recipe.yield;
  state.rules[level]!.ground += amount;
  state.ground += amount;
}

// The caller owns the input, reserves one tray slot for a tray result and
// keeps a blocked gem at its source. Retrying never advances the split.
export function routeGem(state: Circuits, tray: readonly number[], level: number, room: number): Output {
  if (!Number.isInteger(level) || !RECIPES[level]) return "blocked";
  const { next, phase } = circuitStatus(state, tray, level, room);
  if (next === "blocked") return next;
  const rule = state.rules[level]!;
  rule.phase = phase;
  if (next === "ground") grind(state, level);
  else rule.sent++;
  return next;
}

// Process a homogeneous cargo in runs, splitting only at changes in the
// circuit's inputs. For a run of n gems at a constant step s, the grinder
// receives floor((phase + n*s) / 4), the rest go to the tray. When permitted,
// the condenser accepts excess tray outputs without changing stock or room.
export function routeBatch(state: Circuits, tray: readonly number[], level: number, room: number,
  quantity: number, overflow = false): { ground: number; tray: number; blocked: number } {
  let left = count(quantity);
  const recipe = RECIPES[level];
  if (!Number.isInteger(level) || !recipe) return { ground: 0, tray: 0, blocked: left };
  const rule = state.rules[level]!;
  let stock = tray[level] ?? 0;
  let ground = 0;
  let sent = 0;
  while (left > 0) {
    const stored = state.fill[recipe.kind];
    const { signal, share } = gate(rule, stock, room, stored, recipe.yield);
    const step = share / 25;
    const phase = rule.phase;
    let n = left;

    // Stock and fill only rise, room only falls. Stop on reaching the
    // threshold and again on leaving it to cover strict and exact matches.
    const delta = rule.signal === "fill" ? recipe.yield
      : rule.signal === "always" || !room ? 0 : rule.signal === "room" ? -1 : 1;
    const distance = delta ? (rule.threshold - signal) / delta : -1;
    const boundary = distance < 0 ? Infinity : Math.max(1, Math.ceil(distance));
    if (step > 0) {
      const space = Math.floor((FILL_LIMIT - stored) / recipe.yield);
      const limit = rule.signal === "fill" ? Math.min(space, boundary) : space;
      n = Math.min(n, Math.ceil((4 * limit - phase) / step));
    }
    if (step < 4) {
      // Number of inputs that fit BEFORE the first unaccepted tray gem.
      if (!overflow) n = Math.min(n, Math.floor((4 * room + phase) / (4 - step)));
      if (rule.signal !== "fill" && boundary !== Infinity) {
        n = Math.min(n, Math.floor((4 * (boundary - 1) + phase) / (4 - step)) + 1);
      }
    }
    if (n <= 0) break;
    const total = phase + n * step;
    const crushed = Math.floor(total / 4);
    const delivered = Math.min(room, n - crushed);
    stock += delivered;
    room -= delivered;
    rule.phase = total % 4;
    grind(state, level, crushed);
    ground += crushed;
    sent += n - crushed;
    left -= n;
  }
  rule.sent += sent;
  return { ground, tray: sent, blocked: left };
}

// Explicit manual actions use existing tray stock, independent of Auto.
export function grindOne(state: Circuits, tray: number[], level: number): boolean {
  const recipe = RECIPES[level];
  const available = tray[level] ?? 0;
  if (!Number.isInteger(level) || !recipe || available < 1 || state.fill[recipe.kind] + recipe.yield > FILL_LIMIT) return false;
  tray[level] = available - 1;
  grind(state, level);
  return true;
}
