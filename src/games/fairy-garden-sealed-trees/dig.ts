// Dwarf Metal Mountain dig game. You pilot a digging robot deeper and deeper.
// Critters wander the old tunnels. Pump a latex balloon up around one and it
// floats away inside the balloon, up to the sky. A balloon is pressed from a
// helium bubble, a metal nugget and a sparkle, all dug up here.

import type { CreatureKind } from "./creatures";
import { BOSS_LEVEL, PARTS_PER_BALLOON, bossAtDepth, findMonsterKind, pickMonsterKinds, type BalloonItem } from "./monsters";

export type Dir = "up" | "down" | "left" | "right";

export const DIG_COLS = 11;
export const DIG_ROWS = 15;
export const DIRT = 0;
export const TUNNEL = 1;
export const ORE = 2;
export const SPARKLE = 3;
export const ROCK = 4;
export const CRACKED_DIRT = 5;
// A helium bubble: they float up, so most sit in the top rows.
export const HELIUM = 6;
const CRAB_HIT_SECONDS = 0.65;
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
  // The blow commits to one tile. Pumping pauses it, mining the tile cancels it.
  strike?: { x: number; y: number; progress: number };
  flying?: boolean;
}

export interface DigState {
  depth: number;
  cells: number[];
  // The miner always digs. In solo play the miner also owns the pump.
  player: Mover;
  miner: CreatureKind | null;
  fairy: Mover | null;
  dirt: number;
  carryingRock: boolean;
  hearts: number;
  invulnerable: number;
  monsters: DigMonster[];
  hoseTarget: number | null;
  hoseFlash: number;
  ore: number;
  sparkles: number;
  helium: number;
  balloons: BalloonItem[];
  phase: "play" | "cleared" | "over";
  time: number;
}

export interface DigInput {
  dir: Dir | null;
  fairyDir?: Dir | null;
}

export type DigEventKind =
  | "dig"
  | "crack"
  | "breakWall"
  | "flutter"
  | "ore"
  | "sparkle"
  | "helium"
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
  duo?: boolean;
  miner?: CreatureKind | null;
  // Which critters to hide, one per pocket. Picked for the depth when left out.
  kinds?: string[];
  // Pumps needed for the boss scheduled on this floor.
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

function spawn(x: number): Mover {
  return { x, y: 0, tx: x, ty: 0, facing: "down" };
}

export function setDuo(state: DigState, enabled: boolean): void {
  if (state.phase !== "play" || Boolean(state.fairy) === enabled) return;
  state.fairy = enabled ? spawn(START_COL - 1) : null;
  state.hoseTarget = null;
  state.hoseFlash = 0;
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
    player: spawn(START_COL),
    miner: options.miner ?? null,
    fairy: options.duo ? spawn(START_COL - 1) : null,
    dirt: 0,
    carryingRock: false,
    hearts,
    invulnerable: 0,
    monsters: [],
    hoseTarget: null,
    hoseFlash: 0,
    ore: 0,
    sparkles: 0,
    helium: 0,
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
      // Helium floats up to the top rows; metal ore sinks to the bottom.
      const ore = Math.min(0.35, 0.02 + depth * 0.004 + (row >= 9 ? 0.07 : 0));
      const helium = row <= 5 ? 0.1 : 0.015;
      if (roll < ore) setCell(state, col, row, ORE);
      else if (roll < ore + 0.07) setCell(state, col, row, SPARKLE);
      else if (roll < ore + 0.07 + helium) setCell(state, col, row, HELIUM);
    }
  }

  const kinds = options.kinds ?? pickMonsterKinds(depth, {}, random);
  const boss = options.bossPumps == null ? null : bossAtDepth(depth);
  const monsterCount = kinds.length + (boss ? 1 : 0);
  let nextId = 1;
  for (let attempt = 0; attempt < 120 && state.monsters.length < monsterCount; attempt += 1) {
    const isBoss = boss !== null && state.monsters.length === 0;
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
    const kindId = isBoss ? boss.id : (kinds[state.monsters.length - (boss ? 1 : 0)] ?? "grumpling");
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

  // The first boulder is visible beside the shaft. Leave all loot and
  // pre-existing monster tunnels intact, including on deeper levels.
  for (const [col, row] of [[START_COL + 1, 1], [1, 4], [9, 10]] as const) {
    if (cellAt(state, col, row) === DIRT) setCell(state, col, row, ROCK);
  }
  // Pocket carving can erase loot. Even without upgrades or spare balloons,
  // leave enough parts for every critter that actually fit on the board.
  let missing = state.monsters.length * PARTS_PER_BALLOON;
  const candidates: number[] = [];
  for (let i = cellIndex(0, 2); i < state.cells.length; i++) {
    if (state.cells[i] === SPARKLE) missing--;
    else if (state.cells[i] === DIRT || state.cells[i] === ORE) candidates.push(i);
  }
  while (missing-- > 0 && candidates.length) {
    const index = Math.floor(random() * candidates.length);
    const [cell] = candidates.splice(index, 1);
    if (cell !== undefined) state.cells[cell] = SPARKLE;
  }
  // A balloon also needs a helium bubble and a metal nugget. Leave at least
  // one of each per critter, turning plain dirt only so no sparkle is lost.
  guarantee(state, HELIUM, state.monsters.length, random, (row) => row <= 5);
  guarantee(state, ORE, state.monsters.length, random, (row) => row >= 9);
  return state;
}

function guarantee(state: DigState, kind: number, wanted: number, random: () => number, near: (row: number) => boolean): void {
  let missing = wanted;
  const close: number[] = [];
  const far: number[] = [];
  for (let i = cellIndex(0, 2); i < state.cells.length; i++) {
    if (state.cells[i] === kind) missing--;
    else if (state.cells[i] === DIRT) (near(Math.floor(i / DIG_COLS)) ? close : far).push(i);
  }
  while (missing-- > 0) {
    const pool = close.length ? close : far;
    if (!pool.length) return;
    const [cell] = pool.splice(Math.floor(random() * pool.length), 1);
    if (cell !== undefined) state.cells[cell] = kind;
  }
}

function roundedCell(mover: Mover): [number, number] {
  return [Math.round(mover.x), Math.round(mover.y)];
}

function distance(a: Mover, bx: number, by: number): number {
  return Math.hypot(a.x - bx, a.y - by);
}

// A moving actor occupies both ends of its step, even while turning back.
function occupies(mover: Mover, col: number, row: number): boolean {
  return (mover.tx === col && mover.ty === row) ||
    (mover.tx - Math.sign(mover.tx - mover.x) === col &&
     mover.ty - Math.sign(mover.ty - mover.y) === row);
}

function openForFill(state: DigState, col: number, row: number): boolean {
  return row > 0 && cellAt(state, col, row) === TUNNEL &&
    !occupies(state.player, col, row) && !(state.fairy && occupies(state.fairy, col, row)) &&
    !state.monsters.some((m) => (m.state === "walk" || m.state === "pumped") && occupies(m, col, row));
}

function behind(player: Mover): [number, number] {
  const x = player.tx - Math.sign(player.tx - player.x);
  const y = player.ty - Math.sign(player.ty - player.y);
  return stepFrom(x, y, OPPOSITE[player.facing]);
}

export function placeDirt(state: DigState): boolean {
  if (state.phase !== "play" || state.dirt < 1) return false;
  const [x, y] = behind(state.player);
  if (!openForFill(state, x, y)) return false;
  setCell(state, x, y, DIRT);
  state.dirt -= 1;
  checkHose(state);
  return true;
}

// Only a garden creature can be a miner. No machines enter the mine.
export function moveRock(state: DigState): boolean {
  if (state.phase !== "play" || state.miner?.id !== "unicorn") return false;
  const { player } = state;
  const [x, y] = roundedCell(player);
  const first = state.carryingRock ? OPPOSITE[player.facing] : player.facing;
  for (const dir of [first, ...DIRS.filter((d) => d !== first)]) {
    const [c, r] = stepFrom(x, y, dir);
    if (state.carryingRock ? !openForFill(state, c, r) : cellAt(state, c, r) !== ROCK) continue;
    setCell(state, c, r, state.carryingRock ? ROCK : TUNNEL);
    state.carryingRock = !state.carryingRock;
    checkHose(state);
    return true;
  }
  return false;
}

// A miner can seal a live hose line while the fairy is pumping.
function checkHose(state: DigState): void {
  if (state.hoseTarget !== null && findHoseTarget(state)?.id !== state.hoseTarget) {
    state.hoseTarget = null;
    state.hoseFlash = 0;
  }
}

// The Grumpling the hose would reach: straight ahead, through open tunnel,
// up to HOSE_REACH cells away.
export function findHoseTarget(state: DigState): DigMonster | undefined {
  const pumper = state.fairy ?? state.player;
  const [pc, pr] = roundedCell(pumper);
  const [dx, dy] = STEPS[pumper.facing];
  for (let k = 1; k <= HOSE_REACH; k += 1) {
    const c = pc + dx * k;
    const r = pr + dy * k;
    if (cellAt(state, c, r) !== TUNNEL) return undefined;
    const hit = state.monsters.find(
      (monster) =>
        (monster.state === "walk" || monster.state === "pumped") && !monster.flying &&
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

function stepPlayer(state: DigState, player: Mover, dir: Dir | null, dt: number, events: DigEvent[]): void {
  if (dir) player.facing = dir;

  if (atTarget(player)) {
    if (!dir) return;
    const [nc, nr] = stepFrom(player.tx, player.ty, dir);
    if (!inBounds(nc, nr)) return;
    const cell = cellAt(state, nc, nr);
    if (cell !== TUNNEL) {
      if (player === state.fairy || cell === ROCK) return;
      setCell(state, nc, nr, TUNNEL);
      state.dirt += 1;
      if (cell === ORE) {
        state.ore += 1;
        events.push({ kind: "ore" });
      } else if (cell === SPARKLE) {
        state.sparkles += 1;
        events.push({ kind: "sparkle" });
      } else if (cell === HELIUM) {
        state.helium += 1;
        events.push({ kind: "helium" });
      } else {
        events.push({ kind: "dig" });
      }
    }
    player.tx = nc;
    player.ty = nr;
    if (player === (state.fairy ?? state.player)) state.hoseTarget = null;
  } else if (dir) {
    // Turning around in the middle of a step is allowed.
    const sx = Math.sign(player.tx - player.x);
    const sy = Math.sign(player.ty - player.y);
    const [dx, dy] = STEPS[dir];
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

// Consider shortcuts toward the closest player, including a fairy in co-op.
// Walk an open tunnel in preference to an equally short wall maneuver.
function bossShortcut(state: DigState, boss: DigMonster): void {
  if (!boss.boss || (boss.kind !== "crabby" && boss.kind !== "flutterquartz")) return;
  const range = (m: Mover) => Math.hypot(m.x - boss.x, m.y - boss.y);
  const target = state.fairy && range(state.fairy) < range(state.player) ? state.fairy : state.player;
  let best = range(target);
  let choice: { dir: Dir; x: number; y: number; open: boolean } | undefined;
  for (const dir of DIRS) {
    let [x, y] = stepFrom(boss.tx, boss.ty, dir);
    if (y < 1 || !inBounds(x, y)) continue;
    const cell = cellAt(state, x, y);
    const open = cell === TUNNEL;
    if (!open) {
      if (boss.kind === "crabby") {
        if (cell !== DIRT && cell !== CRACKED_DIRT) continue;
      } else {
        // A single intact wall, including a boulder, can be flown over.
        [x, y] = stepFrom(x, y, dir);
        if (y < 1 || cellAt(state, x, y) !== TUNNEL) continue;
      }
    }
    const d = Math.hypot(target.x - x, target.y - y);
    if (d < best || (d === best && open && choice && !choice.open)) {
      best = d;
      choice = { dir, x, y, open };
    }
  }
  if (!choice || choice.open) return;
  boss.facing = choice.dir;
  if (boss.kind === "crabby") {
    boss.strike = { x: choice.x, y: choice.y, progress: 0 };
  } else {
    boss.flying = true;
    boss.tx = choice.x;
    boss.ty = choice.y;
  }
}

function strikeDirt(state: DigState, crab: DigMonster, dt: number, events: DigEvent[]): void {
  const hit = crab.strike!;
  const cell = cellAt(state, hit.x, hit.y);
  if (cell !== DIRT && cell !== CRACKED_DIRT) {
    crab.strike = undefined;
    return;
  }
  hit.progress += dt / CRAB_HIT_SECONDS;
  if (hit.progress < 1 - 1e-9) return;
  if (cell === DIRT) {
    setCell(state, hit.x, hit.y, CRACKED_DIRT);
    hit.progress = 0;
    events.push({ kind: "crack" });
  } else {
    setCell(state, hit.x, hit.y, TUNNEL);
    crab.tx = hit.x;
    crab.ty = hit.y;
    crab.strike = undefined;
    events.push({ kind: "breakWall" });
  }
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
  if (monster.state === "free" || state.phase !== "play") return;

  if (monster.state === "pumped") {
    monster.sinceLastPump += dt;
    if (monster.sinceLastPump > (monster.boss ? 0.8 : 1.1)) {
      // Mossback's heavy shell squeezes out two pumps when you pause.
      monster.inflate -= monster.kind === "mossback" ? 2 : 1;
      monster.sinceLastPump = 0;
      if (monster.inflate <= 0) {
        monster.inflate = 0;
        monster.state = "walk";
        if (state.hoseTarget === monster.id) state.hoseTarget = null;
      }
    }
    return;
  }

  if (atTarget(monster) && !monster.strike) {
    bossShortcut(state, monster);
    if (monster.flying) events.push({ kind: "flutter" });
  }
  if (monster.strike) return strikeDirt(state, monster, dt, events);
  if (monster.flying) {
    if (moveToward(monster, 3.6, dt)) monster.flying = false;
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
  let speed = Math.min(1.2 + state.depth * 0.08, 2.1);
  if (monster.boss) {
    speed = 0.9;
    if (monster.kind === "mossback") speed = 0.65;
    // The moth pauses between short bursts, leaving a window to aim.
    if (monster.kind === "flutterquartz") speed = state.time % 1.6 < 0.65 ? 2.5 : 0.4;
  }
  moveToward(monster, speed, dt);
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

  stepPlayer(state, state.player, input.dir, step, events);
  if (state.fairy) stepPlayer(state, state.fairy, input.fairyDir ?? null, step, events);

  if (state.invulnerable <= 0) {
    const bumped = state.monsters.some((monster) => {
      if (monster.state !== "walk" || monster.flying) return false;
      const reach = monster.boss ? 0.85 : 0.6;
      return distance(monster, state.player.x, state.player.y) < reach ||
        (state.fairy && distance(monster, state.fairy.x, state.fairy.y) < reach);
    });
    if (bumped) {
      state.hearts -= 1;
      state.invulnerable = 2;
      state.hoseTarget = null;
      state.player = spawn(START_COL);
      if (state.fairy) state.fairy = spawn(START_COL - 1);
      state.hoseFlash = 0;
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
