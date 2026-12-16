// Dwarf Metal Mountain dig game. The dwarf digs tunnels deeper and deeper.
// Critters wander the old tunnels. Pump a latex balloon up around one and it
// floats away inside the balloon, up to the sky. Sparkles in the dirt become
// balloon parts, and metal nuggets pave roads.

import { BOSS_DEPTH, BOSS_LEVEL, CRABBY, findMonsterKind, pickMonsterKinds, type BalloonItem } from "./monsters";

export type Dir = "up" | "down" | "left" | "right";

export const DIG_COLS = 11;
export const DIG_ROWS = 15;
export const DIRT = 0;
export const TUNNEL = 1;
export const ORE = 2;
export const SPARKLE = 3;
export const PUMPS_TO_BALLOON = 4;
export const HOSE_REACH = 3;
export const START_COL = 5;

export interface Mover {
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: Dir;
}

export type MonsterState = "walk" | "pumped" | "balloon" | "free";

export interface DigMonster extends Mover {
  id: number;
  kind: string;
  level: number;
  boss: boolean;
  color: string;
  inflate: number;
  // How many pumps it takes to fill the balloon around this critter.
  needed: number;
  sinceLastPump: number;
  state: MonsterState;
}

export interface DigState {
  depth: number;
  cells: number[];
  player: Mover;
  hearts: number;
  invulnerable: number;
  monsters: DigMonster[];
  hoseTarget: number | null;
  hoseFlash: number;
  ore: number;
  sparkles: number;
  balloons: BalloonItem[];
  phase: "play" | "cleared" | "over";
  time: number;
}

export interface DigInput {
  dir: Dir | null;
}

export type DigEventKind =
  | "dig"
  | "ore"
  | "sparkle"
  | "noBalloon"
  | "pump"
  | "inflated"
  | "balloon"
  | "bonk"
  | "cleared"
  | "over"
  | "miss";

export interface DigEvent {
  kind: DigEventKind;
  color?: string;
  balloon?: BalloonItem;
  boss?: boolean;
}

export interface DigOptions {
  // Which critters to hide, one per pocket. Picked for the depth when left out.
  kinds?: string[];
  // Pumps Crabby Red Belly needs, when he is waiting at this depth.
  bossPumps?: number | null;
}

const STEPS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const DIRS: readonly Dir[] = ["up", "down", "left", "right"];

const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

export function cellIndex(col: number, row: number): number {
  return row * DIG_COLS + col;
}

export function inBounds(col: number, row: number): boolean {
  return col >= 0 && col < DIG_COLS && row >= 0 && row < DIG_ROWS;
}

export function cellAt(state: DigState, col: number, row: number): number {
  if (!inBounds(col, row)) return -1;
  return state.cells[cellIndex(col, row)] ?? -1;
}

function setCell(state: DigState, col: number, row: number, value: number): void {
  if (inBounds(col, row)) state.cells[cellIndex(col, row)] = value;
}

function stepFrom(col: number, row: number, dir: Dir): [number, number] {
  const [dx, dy] = STEPS[dir];
  return [col + dx, row + dy];
}

function moveToward(mover: Mover, speed: number, dt: number): boolean {
  const dx = mover.tx - mover.x;
  const dy = mover.ty - mover.y;
  const distance = Math.abs(dx) + Math.abs(dy);
  const travel = speed * dt;
  if (distance <= travel) {
    mover.x = mover.tx;
    mover.y = mover.ty;
    return true;
  }
  mover.x += Math.sign(dx) * Math.min(Math.abs(dx), travel);
  mover.y += Math.sign(dy) * Math.min(Math.abs(dy), travel);
  return false;
}

function atTarget(mover: Mover): boolean {
  return mover.x === mover.tx && mover.y === mover.ty;
}

export function createDigRound(
  depth: number,
  random: () => number = Math.random,
  hearts = 3,
  options: DigOptions = {},
): DigState {
  const state: DigState = {
    depth,
    cells: new Array<number>(DIG_COLS * DIG_ROWS).fill(DIRT),
    player: { x: START_COL, y: 0, tx: START_COL, ty: 0, facing: "down" },
    hearts,
    invulnerable: 0,
    monsters: [],
    hoseTarget: null,
    hoseFlash: 0,
    ore: 0,
    sparkles: 0,
    balloons: [],
    phase: "play",
    time: 0,
  };

  for (let col = 0; col < DIG_COLS; col += 1) setCell(state, col, 0, TUNNEL);
  for (let row = 1; row <= 2; row += 1) setCell(state, START_COL, row, TUNNEL);

  for (let row = 2; row < DIG_ROWS; row += 1) {
    for (let col = 0; col < DIG_COLS; col += 1) {
      if (cellAt(state, col, row) !== DIRT) continue;
      const roll = random();
      if (roll < 0.05 + depth * 0.004) setCell(state, col, row, ORE);
      else if (roll < 0.12 + depth * 0.004) setCell(state, col, row, SPARKLE);
    }
  }

  const kinds = options.kinds ?? pickMonsterKinds(depth, {}, random);
  const boss = options.bossPumps != null && depth === BOSS_DEPTH;
  const monsterCount = kinds.length + (boss ? 1 : 0);
  let nextId = 1;
  for (let attempt = 0; attempt < 120 && state.monsters.length < monsterCount; attempt += 1) {
    const isBoss = boss && state.monsters.length === 0;
    const horizontal = isBoss || random() < 0.5;
    const length = isBoss ? 5 : 3 + Math.floor(random() * 2);
    const col = 1 + Math.floor(random() * (DIG_COLS - 2 - (horizontal ? length - 1 : 0)));
    const row = 5 + Math.floor(random() * (DIG_ROWS - 6 - (horizontal ? 0 : length - 1)));
    const cells: [number, number][] = [];
    for (let k = 0; k < length; k += 1) {
      cells.push(horizontal ? [col + k, row] : [col, row + k]);
    }
    // Keep pockets apart from each other so every Grumpling has its own home.
    const crowded = cells.some(([c, r]) => {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (cellAt(state, c + dc, r + dr) === TUNNEL) return true;
        }
      }
      return false;
    });
    if (crowded) continue;
    for (const [c, r] of cells) setCell(state, c, r, TUNNEL);
    const [mc, mr] = cells[Math.floor(length / 2)] ?? [col, row];
    const kindId = isBoss ? CRABBY.id : (kinds[state.monsters.length - (boss ? 1 : 0)] ?? "grumpling");
    state.monsters.push({
      id: nextId,
      x: mc,
      y: mr,
      tx: mc,
      ty: mr,
      facing: horizontal ? "left" : "up",
      kind: kindId,
      level: isBoss ? BOSS_LEVEL : 1,
      boss: isBoss,
      color: findMonsterKind(kindId).body,
      inflate: 0,
      needed: isBoss ? Math.max(PUMPS_TO_BALLOON, options.bossPumps ?? PUMPS_TO_BALLOON) : PUMPS_TO_BALLOON,
      sinceLastPump: 0,
      state: "walk",
    });
    nextId += 1;
  }

  return state;
}

function roundedCell(mover: Mover): [number, number] {
  return [Math.round(mover.x), Math.round(mover.y)];
}

function distance(a: Mover, bx: number, by: number): number {
  return Math.hypot(a.x - bx, a.y - by);
}

// The Grumpling the hose would reach: straight ahead, through open tunnel,
// up to HOSE_REACH cells away.
export function findHoseTarget(state: DigState): DigMonster | undefined {
  const [pc, pr] = roundedCell(state.player);
  const [dx, dy] = STEPS[state.player.facing];
  for (let k = 1; k <= HOSE_REACH; k += 1) {
    const c = pc + dx * k;
    const r = pr + dy * k;
    if (cellAt(state, c, r) !== TUNNEL) return undefined;
    const hit = state.monsters.find(
      (monster) =>
        (monster.state === "walk" || monster.state === "pumped") &&
        distance(monster, c, r) < (monster.boss ? 0.9 : 0.6),
    );
    if (hit) return hit;
  }
  return undefined;
}

// power is how much one press inflates: 1 alone, more when friends help.
// balloons is how many empty balloons you carry; a new catch needs one.
export function pumpDig(state: DigState, power = 1, balloons = Number.POSITIVE_INFINITY): DigEvent[] {
  if (state.phase !== "play") return [];
  state.hoseFlash = 0.25;
  const held = state.monsters.find((monster) => monster.id === state.hoseTarget);
  const target =
    held && (held.state === "walk" || held.state === "pumped") ? held : findHoseTarget(state);
  if (!target) {
    state.hoseTarget = null;
    return [{ kind: "miss" }];
  }
  if (target.state === "walk" && balloons < 1) {
    state.hoseTarget = null;
    return [{ kind: "noBalloon", color: target.color }];
  }
  state.hoseTarget = target.id;
  target.inflate = Math.min(target.needed, target.inflate + Math.max(1, power));
  target.sinceLastPump = 0;
  target.state = "pumped";
  if (target.inflate >= target.needed) {
    target.state = "balloon";
    state.hoseTarget = null;
    return [{ kind: "inflated", color: target.color, boss: target.boss }];
  }
  return [{ kind: "pump", color: target.color, boss: target.boss }];
}

function stepPlayer(state: DigState, input: DigInput, dt: number, events: DigEvent[]): void {
  const player = state.player;
  if (input.dir) player.facing = input.dir;

  if (atTarget(player)) {
    if (!input.dir) return;
    const [nc, nr] = stepFrom(player.tx, player.ty, input.dir);
    if (!inBounds(nc, nr)) return;
    const cell = cellAt(state, nc, nr);
    if (cell !== TUNNEL) {
      setCell(state, nc, nr, TUNNEL);
      if (cell === ORE) {
        state.ore += 1;
        events.push({ kind: "ore" });
      } else if (cell === SPARKLE) {
        state.sparkles += 1;
        events.push({ kind: "sparkle" });
      } else {
        events.push({ kind: "dig" });
      }
    }
    player.tx = nc;
    player.ty = nr;
    state.hoseTarget = null;
  } else if (input.dir) {
    // Turning around in the middle of a step is allowed.
    const sx = Math.sign(player.tx - player.x);
    const sy = Math.sign(player.ty - player.y);
    const [dx, dy] = STEPS[input.dir];
    if (dx === -sx && dy === -sy) {
      player.tx -= sx;
      player.ty -= sy;
    }
  }
  moveToward(player, 3.4, dt);
}

function chooseMonsterDir(
  state: DigState,
  monster: DigMonster,
  random: () => number,
): Dir | null {
  const open = DIRS.filter((dir) => {
    const [c, r] = stepFrom(monster.tx, monster.ty, dir);
    return r >= 1 && cellAt(state, c, r) === TUNNEL;
  });
  const forward = open.filter((dir) => dir !== OPPOSITE[monster.facing]);
  const pool = forward.length > 0 ? forward : open;
  if (pool.length === 0) return null;
  if (random() < 0.55) {
    let best = pool[0] ?? null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const dir of pool) {
      const [c, r] = stepFrom(monster.tx, monster.ty, dir);
      const d = Math.hypot(c - state.player.x, r - state.player.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = dir;
      }
    }
    return best;
  }
  return pool[Math.floor(random() * pool.length)] ?? null;
}

function stepMonster(
  state: DigState,
  monster: DigMonster,
  dt: number,
  random: () => number,
  events: DigEvent[],
): void {
  if (monster.state === "balloon") {
    monster.y -= 2.4 * dt;
    monster.ty = monster.y;
    if (monster.y < -1.3) {
      monster.state = "free";
      const balloon = { kind: monster.kind, level: monster.level };
      state.balloons.push(balloon);
      events.push({ kind: "balloon", color: monster.color, balloon, boss: monster.boss });
    }
    return;
  }
  if (monster.state === "free") return;

  if (monster.state === "pumped") {
    monster.sinceLastPump += dt;
    if (monster.sinceLastPump > (monster.boss ? 0.8 : 1.1)) {
      monster.inflate -= 1;
      monster.sinceLastPump = 0;
      if (monster.inflate <= 0) {
        monster.inflate = 0;
        monster.state = "walk";
        if (state.hoseTarget === monster.id) state.hoseTarget = null;
      }
    }
    return;
  }

  if (atTarget(monster)) {
    const dir = chooseMonsterDir(state, monster, random);
    if (dir) {
      const [c, r] = stepFrom(monster.tx, monster.ty, dir);
      monster.facing = dir;
      monster.tx = c;
      monster.ty = r;
    }
  }
  moveToward(monster, monster.boss ? 0.9 : Math.min(1.2 + state.depth * 0.08, 2.1), dt);
}

export function stepDig(
  state: DigState,
  input: DigInput,
  dt: number,
  random: () => number = Math.random,
): DigEvent[] {
  const events: DigEvent[] = [];
  const step = Math.min(dt, 1 / 20);
  state.time += step;
  state.hoseFlash = Math.max(0, state.hoseFlash - step);
  state.invulnerable = Math.max(0, state.invulnerable - step);

  for (const monster of state.monsters) {
    stepMonster(state, monster, step, random, events);
  }

  if (state.phase !== "play") return events;

  stepPlayer(state, input, step, events);

  if (state.invulnerable <= 0) {
    const bumped = state.monsters.some(
      (monster) =>
        monster.state === "walk" && distance(monster, state.player.x, state.player.y) < (monster.boss ? 0.85 : 0.6),
    );
    if (bumped) {
      state.hearts -= 1;
      state.invulnerable = 2;
      state.hoseTarget = null;
      state.player = { x: START_COL, y: 0, tx: START_COL, ty: 0, facing: "down" };
      events.push({ kind: "bonk" });
      if (state.hearts <= 0) {
        state.phase = "over";
        events.push({ kind: "over" });
        return events;
      }
    }
  }

  if (state.monsters.length > 0 && state.monsters.every((monster) => monster.state === "free")) {
    state.phase = "cleared";
    events.push({ kind: "cleared" });
  }

  return events;
}
