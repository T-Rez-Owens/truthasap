// The critters of the mine under Dwarf Metal Mountain, and the latex balloons
// you catch them in. Three balloons of the same critter at the same level can
// merge into one stronger critter, or be released so more of them turn up.

export interface MonsterKind {
  id: string;
  name: string;
  body: string;
  // The first depth where this critter shows up.
  depth: number;
}

export const MONSTER_KINDS: readonly MonsterKind[] = [
  { id: "grumpling", name: "Grumpling", body: "#ff8fab", depth: 1 },
  { id: "snorble", name: "Snorble", body: "#7fcfff", depth: 1 },
  { id: "clinker", name: "Clinker", body: "#ffcf5c", depth: 2 },
  { id: "mossbun", name: "Mossbun", body: "#a8ee7f", depth: 2 },
  { id: "glumbug", name: "Glumbug", body: "#c3a2ff", depth: 4 },
];

// The first boss: a six-legged red crab who lives at the bottom of depth 3.
export const CRABBY: MonsterKind = { id: "crabby", name: "Crabby Red Belly", body: "#e8453c", depth: 3 };
export const BOSS_DEPTH = 3;
export const BOSS_LEVEL = 5;
export const BOSSES: readonly MonsterKind[] = [
  CRABBY,
  { id: "flutterquartz", name: "Queen Flutterquartz", body: "#ca8cff", depth: 6 },
  { id: "mossback", name: "King Mossback", body: "#38d5a0", depth: 9 },
];
const BOSS_CYCLE = BOSSES.length * BOSS_DEPTH;

export function bossAtDepth(depth: number): MonsterKind | null {
  if (depth < 1 || depth % BOSS_DEPTH !== 0) return null;
  return BOSSES[(depth / BOSS_DEPTH - 1) % BOSSES.length] ?? null;
}

export function nextBossDepth(depth: number): number {
  return (Math.floor(depth / BOSS_DEPTH) + 1) * BOSS_DEPTH;
}

export function nextCrabbyDepth(depth: number): number {
  return CRABBY.depth + (Math.floor((depth - CRABBY.depth) / BOSS_CYCLE) + 1) * BOSS_CYCLE;
}

export function bossPumps(depth: number, spies: number): number {
  switch (bossAtDepth(depth)?.id) {
    case "crabby": return crabbyPumps(spies);
    case "flutterquartz": return 12;
    case "mossback": return 16;
    default: return 0;
  }
}

function isBossKind(id: string): boolean {
  return BOSSES.some((boss) => boss.id === id);
}

export const MAX_MONSTER_LEVEL = 5;
// Each release lets one more of that critter turn up in every dig, up to this many.
export const MAX_RELEASED = 3;
// Three sparkles dug out of the mine make one empty latex balloon.
export const PARTS_PER_BALLOON = 3;
export const MAX_EMPTY_BALLOONS = 20;
// The dwarfs always lend you this many balloons when you go down the mine.
export const LENT_BALLOONS = 2;
// While Crabby Red Belly is still free, some new friends are secretly his spies.
export const SPY_CHANCE = 1 / 6;

export interface BalloonItem {
  kind: string;
  level: number;
}

export function findMonsterKind(id: string): MonsterKind {
  const boss = BOSSES.find((candidate) => candidate.id === id);
  if (boss) return boss;
  return MONSTER_KINDS.find((kind) => kind.id === id) ?? (MONSTER_KINDS[0] as MonsterKind);
}

export function clampMonsterLevel(level: number): number {
  return Math.max(1, Math.min(MAX_MONSTER_LEVEL, Math.floor(Number.isFinite(level) ? level : 1)));
}

export function balloonColor(item: BalloonItem): string {
  return findMonsterKind(item.kind).body;
}

// Older saves kept balloons as plain colors. Match the color to a critter.
export function readBalloon(raw: unknown): BalloonItem | null {
  if (typeof raw === "string") {
    const boss = BOSSES.find((candidate) => candidate.body.toLowerCase() === raw.toLowerCase());
    if (boss) return { kind: boss.id, level: BOSS_LEVEL };
    const kind = MONSTER_KINDS.find((candidate) => candidate.body.toLowerCase() === raw.toLowerCase());
    return { kind: kind?.id ?? "grumpling", level: 1 };
  }
  if (typeof raw === "object" && raw !== null) {
    const record = raw as Record<string, unknown>;
    const id = typeof record.kind === "string" ? record.kind : "";
    if (isBossKind(id)) return { kind: id, level: BOSS_LEVEL };
    if (!MONSTER_KINDS.some((kind) => kind.id === id)) return null;
    const level = clampMonsterLevel(Number(record.level));
    return { kind: id, level };
  }
  return null;
}

// Balloons tied to a town make that town work harder: 10% for each star of
// the critter inside, up to triple speed.
export function balloonBoost(items: readonly BalloonItem[]): number {
  const stars = items.reduce((sum, item) => sum + item.level, 0);
  return 1 + 0.1 * Math.min(20, stars);
}

export function balloonStars(items: readonly BalloonItem[]): number {
  return items.reduce((sum, item) => sum + item.level, 0);
}

export interface Triple {
  kind: string;
  level: number;
}

// Every set of three matching balloons in the basket that can merge or be released.
export function findTriples(basket: readonly BalloonItem[]): Triple[] {
  const counts = new Map<string, number>();
  for (const item of basket) {
    if (isBossKind(item.kind)) continue;
    const key = `${item.kind}:${item.level}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const triples: Triple[] = [];
  for (const [key, count] of counts) {
    if (count < 3) continue;
    const [kind = "", level = "1"] = key.split(":");
    triples.push({ kind, level: Number(level) });
  }
  return triples.sort((a, b) => a.kind.localeCompare(b.kind) || a.level - b.level);
}

function takeThree(basket: readonly BalloonItem[], triple: Triple): BalloonItem[] | null {
  if (isBossKind(triple.kind)) return null;
  let taken = 0;
  const rest: BalloonItem[] = [];
  for (const item of basket) {
    if (taken < 3 && item.kind === triple.kind && item.level === triple.level) taken += 1;
    else rest.push(item);
  }
  return taken === 3 ? rest : null;
}

export function canMergeTriple(triple: Triple): boolean {
  return !isBossKind(triple.kind) && triple.level < MAX_MONSTER_LEVEL;
}

// Three balloons become one balloon with a stronger critter inside.
export function mergeTriple(basket: readonly BalloonItem[], triple: Triple): BalloonItem[] | null {
  if (!canMergeTriple(triple)) return null;
  const rest = takeThree(basket, triple);
  if (!rest) return null;
  return [...rest, { kind: triple.kind, level: triple.level + 1 }];
}

// Three balloons are untied in the mine, and more of that critter turn up from then on.
export function releaseTriple(
  basket: readonly BalloonItem[],
  triple: Triple,
  released: Record<string, number>,
): { basket: BalloonItem[]; released: Record<string, number> } | null {
  const rest = takeThree(basket, triple);
  if (!rest) return null;
  const next = { ...released, [triple.kind]: Math.min(MAX_RELEASED, (released[triple.kind] ?? 0) + 1) };
  return { basket: rest, released: next };
}

// Which critters live at a depth: the ones found there by now, plus one more
// for every release of that critter.
export function pickMonsterKinds(
  depth: number,
  released: Record<string, number>,
  random: () => number = Math.random,
): string[] {
  const here = MONSTER_KINDS.filter((kind) => kind.depth <= depth);
  const base = Math.min(2 + depth, 7);
  const kinds: string[] = [];
  for (let i = 0; i < base; i += 1) {
    kinds.push(here[Math.floor(random() * here.length)]?.id ?? "grumpling");
  }
  for (const kind of here) {
    for (let i = 0; i < Math.min(MAX_RELEASED, released[kind.id] ?? 0); i += 1) kinds.push(kind.id);
  }
  return kinds.slice(0, 10);
}

// How many pumps it takes to get Crabby Red Belly into a balloon. Each spy
// in your towns warns him, so he puffs up slower.
export function crabbyPumps(spies: number): number {
  return Math.min(20, 10 + 2 * Math.max(0, spies));
}

export function rollSpy(crabbyCaught: boolean, random: () => number = Math.random): boolean {
  return !crabbyCaught && random() < SPY_CHANCE;
}

// Each sparkle yields one more part per upgrade. Previously collected parts
// keep their value, including overflow when all 20 slots are full.
export const BALLOON_COSTS = [4, 8, 16] as const;
export function balloonYield(rank: number): number {
  return 1 + (Number.isInteger(rank) ? Math.min(BALLOON_COSTS.length, Math.max(0, rank)) : 0);
}

// Turn sparkles from the mine into balloon parts, and parts into empty balloons.
export function craftBalloons(
  parts: number,
  empty: number,
): { parts: number; empty: number; made: number } {
  let made = 0;
  let left = parts;
  let have = empty;
  while (left >= PARTS_PER_BALLOON && have < MAX_EMPTY_BALLOONS) {
    left -= PARTS_PER_BALLOON;
    have += 1;
    made += 1;
  }
  return { parts: left, empty: have, made };
}
