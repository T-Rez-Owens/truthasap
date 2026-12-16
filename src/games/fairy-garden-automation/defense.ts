// Two trails wind around the same flower beds. Each volley takes its colour
// from the garden's best discovery. Only dew, local to this game, is spent.
import { circle, drawGem, ellipse, heart, roundRect, star } from "./draw";
import { MAX_HEAT, type SiegeKit } from "./siege";
import { sunrootFireRate } from "./upgrades";
import { TOP_GEM, gemColor } from "./palette";

interface Point {
  x: number;
  y: number;
}

interface Bed extends Point {
  level: number;
  cooldown: number;
  bloom: number;
}

const SCORCH = {
  ember: { health: 5, speed: 74 },
  spark: { health: 4, speed: 132 },
  coal: { health: 14, speed: 61 },
  queen: { health: 80, speed: 54 },
};
type BugKind = keyof typeof SCORCH;

interface Bug extends Point {
  kind: BugKind;
  lower: boolean;
  maxHealth: number;
  health: number;
  incoming: number;
  flash: number;
}

interface Shot extends Point {
  target: Bug;
  damage: number;
}

interface Burst extends Point {
  life: number;
  color: string;
}

export interface DefenseState {
  phase: "ready" | "play" | "won" | "lost";
  paused: boolean;
  pending: number;
  claimed: boolean;
  readonly scaling: ReturnType<typeof heatStats>;
  heat: number;
  kit: SiegeKit;
  damage: number;
  rainLower: boolean;
  rainTime: number;
  rainCooldown: number;
  breached: BugKind | null;
  gem: number;
  hearts: number;
  dew: number;
  dewTimer: number;
  kills: number;
  beds: Bed[];
  wave: number;
  spawned: number;
  spawnTimer: number;
  bugs: Bug[];
  shots: Shot[];
  bursts: Burst[];
  note: string;
  noteTimer: number;
}

// Read each pair of strings from left to right. Both lanes can send a
// bug on the same beat. The queen has a vanguard and fast escorts.
const KINDS: Record<string, BugKind> = { e: "ember", s: "spark", c: "coal", q: "queen" };
function wave(name: string, delay: number, upper: string, lower: string) {
  const bugs: { kind: BugKind; lower: boolean; at: number }[] = [];
  for (let at = 0; at < Math.max(upper.length, lower.length); at++) {
    for (const [lane, trail] of [upper, lower].entries()) {
      const kind = KINDS[trail[at] ?? ""];
      if (kind) bugs.push({ kind, lower: lane === 1, at });
    }
  }
  return { name, delay, bugs };
}

const WAVES = [
  wave("First sparks", 1.15, "e.e.e..s.e.", ".e.e.e.s..e"),
  wave("Pincer rush", 1.08, "s.e.c.es..ss.e", ".es.e..sec..ss"),
  wave("Coal convoy", 0.97, "c.es.c.sse.c.ss.e", ".cs.ec.e..sc.ssec"),
  wave("Queen’s guard", 0.92, "c.es.c.sce.sc.es..ss", "ec.sq.ec.se.c.ss.e.c"),
];

export function heatStats(heat: number) {
  const steps = heat - 1;
  return { health: 1 + 0.15 * steps, speed: 1 + 0.014 * steps, interval: 1 - 0.017 * steps };
}

function bed(x: number, y: number): Bed {
  return { x, y, level: 0, cooldown: 0, bloom: 0 };
}

export function createDefense(bestGem: number, heat = 1, kit: SiegeKit = {
  startingDew: 9, rainDelay: 10, colors: 0, sunroot: 0,
}): DefenseState {
  const gem = Math.min(TOP_GEM, Math.max(0, Math.floor(bestGem)));
  heat = Math.max(1, Math.min(MAX_HEAT, Math.floor(heat)));
  return {
    phase: "ready", paused: false, pending: 0, claimed: false, gem, kit,
    heat, scaling: heatStats(heat),
    damage: (1 + gem * 0.08) * (1 + kit.colors * 0.04),
    hearts: 4, dew: kit.startingDew, dewTimer: 0, kills: 0, wave: 0, spawned: 0, spawnTimer: 0,
    rainLower: false, rainTime: 0, rainCooldown: 0, breached: null,
    beds: [bed(742, 220), bed(742, 370), bed(464, 151), bed(464, 439),
      bed(272, 243), bed(272, 347), bed(612, 295)],
    bugs: [], shots: [], bursts: [], note: "", noteTimer: 0,
  };
}

function note(state: DefenseState, message: string): void {
  state.note = message;
  state.noteTimer = 2;
}

const MAX_BLOOM = 3;
const price = (bed: Bed): number => 3 + bed.level;
const reach = (bed: Bed): number => 139 + 30 * bed.level;
const hasPlant = (state: DefenseState): boolean => state.beds.some((bed) => bed.level > 0);

function grow(state: DefenseState, bed: Bed): void {
  if (bed.level === MAX_BLOOM) return note(state, "Fully evolved · 3 gems per volley");
  if (state.dew < price(bed)) {
    return note(state, state.phase === "ready" ? "Start to earn more dew." : `Need ${price(bed) - state.dew} more dew. Two bugs give one.`);
  }
  state.dew -= price(bed);
  bed.level += 1;
  bed.bloom = 0.7;
  bed.cooldown = 0;
  note(state, bed.level === 1 ? "Planted! Tap again to evolve." : `Evolved · ${bed.level} gems per volley`);
}

const showers = [{ x: 477, lower: false }, { x: 626, lower: true }];
const RAIN_SECONDS = 3;

function rain(state: DefenseState, lower: boolean): void {
  if (state.phase !== "play" || state.paused || state.rainCooldown > 0) return;
  if (!state.bugs.some(b => b.lower === lower && b.x <= 1000)) {
    return note(state, "Wait for bugs on that trail.");
  }
  state.rainLower = lower;
  state.rainTime = RAIN_SECONDS;
  state.rainCooldown = state.kit.rainDelay;
  note(state, lower ? "Lower trail slowed!" : "Upper trail slowed!");
}

const button = { x: 776, y: 526, w: 206, h: 58 };

export function tapDefense(state: DefenseState, x: number, y: number): void {
  if (state.phase !== "ready" && state.phase !== "play") return;
  if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
    if (!hasPlant(state)) return note(state, "Plant on a numbered bed first.");
    if (state.phase === "ready") state.phase = "play";
    else state.paused = !state.paused;
    state.noteTimer = 0;
  } else if (!state.paused) {
    const shower = showers.find(q => x >= q.x && x < q.x + 141 && y >= button.y && y <= button.y + button.h);
    if (shower) return rain(state, shower.lower);
    const bed = state.beds.find((spot) => Math.hypot(spot.x - x, spot.y - y) <= 48);
    if (bed) grow(state, bed);
  }
}

export function keyDefense(state: DefenseState, key: string): void {
  if (key === "Enter") tapDefense(state, button.x + button.w / 2, button.y + button.h / 2);
  if (key.toLowerCase() === "q") rain(state, false);
  if (key.toLowerCase() === "e") rain(state, true);
  const bed = state.beds[Number(key) - 1];
  if (bed) tapDefense(state, bed.x, bed.y);
}

// Match both the drawn trails and bug movement with one continuous curve.
const GATE = 91;
function trail(x: number, lower: boolean): number {
  const bend = 110 + 56 * Math.cos((Math.min(920, x) - 735) * Math.PI / 250);
  const t = Math.min(1, Math.max(0, (x - GATE) / 155));
  return 295 + (lower ? 1 : -1) * bend * t * t * (3 - 2 * t);
}

// Heat changes which side receives each ambush. The preview and the
// simulation use the same assignment, including the queen's escort.
function onLowerTrail(state: DefenseState, lane: boolean): boolean {
  const flip = ((state.heat - 1) >> ((state.wave + 1) % WAVES.length)) & 1;
  return flip ? !lane : lane;
}

function spawn(state: DefenseState, dt: number): void {
  const wave = WAVES[state.wave]!;
  if (state.spawned < wave.bugs.length) {
    state.spawnTimer -= dt;
    const stats = state.scaling;
    while (state.spawnTimer <= 0 && state.spawned < wave.bugs.length) {
      const { kind, lower: lane, at } = wave.bugs[state.spawned++]!;
      const lower = onLowerTrail(state, lane);
      const health = SCORCH[kind].health * stats.health * (1 + state.wave * 0.07);
      state.bugs.push({
        kind, lower, x: 1020, y: trail(1020, lower), health, maxHealth: health, incoming: 0, flash: 0,
      });
      const next = wave.bugs[state.spawned];
      if (next) state.spawnTimer += (next.at - at) * wave.delay * stats.interval;
    }
  } else if (state.bugs.length === 0) {
    if (state.wave === WAVES.length - 1) {
      state.phase = "won";
      return;
    }
    state.wave += 1;
    state.spawned = 0;
    state.spawnTimer = 4;
    state.rainCooldown = 0;
    state.rainTime = 0;
    note(state, "Trail clear! Spend your dew.");
  }
}

function fire(state: DefenseState, bed: Bed, dt: number): void {
  if (!bed.level) return;
  bed.cooldown -= dt;
  if (bed.cooldown > 0) return;
  // Reserve incoming damage so three petals can fan out to different bugs.
  for (let i = 0; i < bed.level; i += 1) {
    let target: Bug | undefined;
    for (const bug of state.bugs) {
      if (bug.health <= bug.incoming || bug.x > (target?.x ?? 1000)) continue;
      if (Math.hypot(bed.x - bug.x, bed.y - bug.y) <= reach(bed)) target = bug;
    }
    if (!target) break;
    const damage = state.damage;
    target.incoming += damage;
    state.shots.push({ x: bed.x, y: bed.y - 10 + (i - (bed.level - 1) / 2) * 20, target, damage });
    // Preserve sub-frame time between consecutive volleys, never idle time.
    if (i === 0) bed.cooldown = Math.max(-dt, bed.cooldown) + (1.03 - bed.level * 0.09) / sunrootFireRate(state.kit.sunroot);
  }
}

function stepShots(state: DefenseState, dt: number): void {
  state.shots = state.shots.filter((shot) => {
    const bug = shot.target;
    if (bug.health <= 0) return false;
    const dx = bug.x - shot.x;
    const dy = bug.y - shot.y;
    const distance = Math.hypot(dx, dy);
    const step = 405 * dt;
    if (distance > step + 6) {
      shot.x += dx * step / distance;
      shot.y += dy * step / distance;
      return true;
    }
    bug.health -= shot.damage;
    bug.incoming = Math.max(0, bug.incoming - shot.damage);
    bug.flash = 0.12;
    if (bug.health <= 0) {
      if (++state.kills % 2 === 0) state.dew += 1;
      state.bursts.push({ x: bug.x, y: bug.y, life: 0.55, color: "#b4f6ff" });
    }
    return false;
  });
}

function advance(state: DefenseState, dt: number): void {
  state.dewTimer += dt;
  if (state.dewTimer >= 3) {
    state.dew += 1;
    state.dewTimer -= 3;
  }
  state.rainTime = Math.max(0, state.rainTime - dt);
  state.rainCooldown = Math.max(0, state.rainCooldown - dt);
  spawn(state, dt);
  const speed = state.scaling.speed;
  for (const bug of state.bugs) {
    const soaked = state.rainTime > 0 && bug.lower === state.rainLower;
    bug.x -= SCORCH[bug.kind].speed * speed * dt * (soaked ? 0.25 : 1);
    bug.y = trail(bug.x, bug.lower);
    bug.flash = Math.max(0, bug.flash - dt);
    if (bug.x <= GATE) {
      bug.health = 0;
      state.breached = bug.kind;
      state.hearts = Math.max(0, state.hearts - (bug.kind === "queen" ? 4 : 1));
      state.bursts.push({ x: GATE, y: 295, life: 0.55, color: "#ff805c" });
      if (state.hearts === 0) {
        state.phase = "lost";
        return;
      }
    }
  }
  for (const bed of state.beds) fire(state, bed, dt);
  stepShots(state, dt);
  state.bugs = state.bugs.filter((bug) => bug.health > 0);
}

export function stepDefense(state: DefenseState, dt: number): void {
  if (state.paused || state.phase === "won" || state.phase === "lost") return;
  // Resolve movement and volleys on the same clock on fast and slow screens.
  const step = 1 / 60;
  state.pending += dt;
  while ((state.phase === "ready" || state.phase === "play") && state.pending + 1e-9 >= step) {
    state.pending -= step;
    state.noteTimer = Math.max(0, state.noteTimer - step);
    for (const bed of state.beds) bed.bloom = Math.max(0, bed.bloom - step);
    for (const burst of state.bursts) burst.life -= step;
    state.bursts = state.bursts.filter((burst) => burst.life > 0);
    if (state.phase === "play") advance(state, step);
  }
}

// Canvas artwork uses the same glass marbles as the garden's gem tray.
type Ctx = CanvasRenderingContext2D;
const INK = "#49315e";
const CREAM = "#fff9df";

function fill(ctx: Ctx, color: string, border?: string, width = 2): void {
  ctx.fillStyle = color;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function label(ctx: Ctx, text: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = "center"): void {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px ui-rounded, "Nunito", system-ui, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function dew(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - 1.45 * r);
  ctx.bezierCurveTo(x + r, y, x + 1.2 * r, y + r, x, y + r);
  ctx.bezierCurveTo(x - 1.2 * r, y + r, x - r, y, x, y - 1.45 * r);
  fill(ctx, "#72e5ff", "#2785a4", 1.6);
  circle(ctx, x - r * 0.35, y + r * 0.18, r * 0.22);
  fill(ctx, "#ffffff");
}

function leafPair(ctx: Ctx, x: number, y: number, size: number): void {
  for (const side of [-1, 1]) {
    ellipse(ctx, x + side * size * 0.7, y, size, size * 0.45, -side * 0.45);
    fill(ctx, "#6cc555", "#307d50");
    ellipse(ctx, x + side * size * 0.8, y - 3, size * 0.6, 2, -side * 0.45);
    fill(ctx, "#b8ea69");
  }
}

function garden(ctx: Ctx): void {
  const grass = ctx.createRadialGradient(490, 257, 20, 490, 265, 570);
  grass.addColorStop(0, "#c5ef83");
  grass.addColorStop(0.65, "#97da77");
  grass.addColorStop(1, "#43aa7b");
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, 1000, 600);

  // Scatter a repeatable mix of grass tufts and tiny wildflowers.
  for (let i = 1; i <= 270; i += 1) {
    const x = (i * 127) % 1000;
    const y = 65 + ((i * i * 41 + i) % 448);
    for (const side of [-1, 1]) {
      ellipse(ctx, x + side * 3, y, 2, 5, side * 0.67);
      fill(ctx, i % 2 ? "#39834f42" : "#fff5ad7a");
    }
    if (i % 7 === 0) {
      star(ctx, x, y - 5, 6, 5, 0.65);
      fill(ctx, i % 3 ? CREAM : "#ffacb6");
      circle(ctx, x, y - 5, 2);
      fill(ctx, "#ed9743");
    }
  }

  // Run the outlines for both trails together to keep the fork open.
  ctx.beginPath();
  for (const lower of [false, true]) {
    ctx.moveTo(GATE, 295);
    for (let x = GATE; x < 1028; x += 6) ctx.lineTo(x, trail(x, lower));
  }
  for (const [width, color] of [[72, "#3d995858"], [62, "#aa8055"], [58, "#ffedaa"], [49, "#f4ce8d"]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  for (const lower of [false, true]) {
    for (let x = 160; x < 1000; x += 24) {
      const y = trail(x, lower);
      ellipse(ctx, x, y + 11 * Math.sin(x), 5, 3);
      fill(ctx, "#dfaf72");
      ellipse(ctx, x + 3, y + 11 * Math.sin(x) - 2, 4, 2);
      fill(ctx, "#ffe4aa");
    }
    for (const x of [336, 528, 838, 860, 882]) {
      ctx.save();
      ctx.translate(x, trail(x, lower));
      ctx.rotate(Math.atan((trail(x + 1, lower) - trail(x - 1, lower)) / 2));
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(6, 8);
      ctx.strokeStyle = "#bd7e53";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawBed(ctx: Ctx, spot: Bed, index: number, state: DefenseState, t: number): void {
  const { x, y, level, bloom } = spot;
  const canGrow = level < MAX_BLOOM && state.dew >= price(spot);
  if (bloom > 0) {
    circle(ctx, x, y, reach(spot));
    fill(ctx, "#fffbe126", "#ffffffa0", 2);
  }
  ellipse(ctx, x, y + 6, 43, 34);
  fill(ctx, "#3d724f77");
  ellipse(ctx, x, y, 40, 32);
  fill(ctx, "#b5734d", canGrow ? "#fff9ab" : "#f5cc97", 4);
  ellipse(ctx, x, y - 4, 36, 25);
  fill(ctx, "#80503f", "#693c35");
  if (level === 0) {
    label(ctx, String(index + 1), x, y - 7, 29, CREAM);
  } else {
    leafPair(ctx, x, y + 4, 24);
    ctx.save();
    ctx.translate(x, y - 11 + 1.5 * Math.sin(3 * t + index));
    ctx.rotate(Math.sin(t * 2 + index) * 0.12);
    const scale = 0.78 + 0.12 * level + Math.sin(bloom * Math.PI / 0.7) * 0.18;
    ctx.scale(scale, scale);
    const petals = 4 + 2 * level;
    for (let i = 0; i < petals; i += 1) {
      ctx.rotate(Math.PI * 2 / petals);
      ellipse(ctx, 0, -17, 9, 14);
      fill(ctx, level === 1 ? "#fff8bd" : level === 2 ? "#ffb3cb" : "#d5bdff", "#774777", 1.5);
      ellipse(ctx, 0, -23, 4, 5);
      fill(ctx, "#ffffff91");
    }
    circle(ctx, 0, 0, 15);
    fill(ctx, "#ffdf70", "#9e6e37");
    drawGem(ctx, state.gem, 0, 0, 12, t);
    ctx.restore();
    circle(ctx, x - 32, y - 25, 12);
    fill(ctx, INK, CREAM);
    label(ctx, String(index + 1), x - 32, y - 25, 14, CREAM);
  }
  roundRect(ctx, x - 27, y + 13, 54, 26, 13);
  fill(ctx, level === MAX_BLOOM ? "#5c3a8c" : canGrow ? CREAM : "#e4d5c9", "#68446d", 1.8);
  if (level === MAX_BLOOM) label(ctx, "MAX", x, y + 26, 14, CREAM);
  else {
    dew(ctx, x - 10, y + 27, 8);
    label(ctx, String(price(spot)), x + 9, y + 26, 17);
  }
}

function drawBug(ctx: Ctx, bug: Bug, t: number): void {
  const { x, y, kind, flash } = bug;
  const armored = kind === "coal" || kind === "queen";
  const scale = kind === "queen" ? 1.65 : armored ? 1.2 : kind === "spark" ? 0.84 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ellipse(ctx, 0, 9, 21, 10);
  fill(ctx, "#773f4944");
  ctx.translate(0, Math.sin(t * 17 + x) * 1.4);
  const fire = 28 + Math.sin(t * 19) * 6;
  ctx.beginPath();
  ctx.moveTo(4, -10);
  ctx.lineTo(fire + 5, -17);
  ctx.lineTo(fire - 3, -5);
  ctx.lineTo(fire + 14, -2);
  ctx.quadraticCurveTo(fire - 7, 12, 5, 6);
  fill(ctx, "#ff7d3c", "#d74e31", 1.5);
  ellipse(ctx, 18, -3, 12, 5);
  fill(ctx, "#fff18b");
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      ellipse(ctx, i * 9 + Math.sin(t * 21 + i * 2) * 3, side * 10, 3, 7, side * i * -0.65);
      fill(ctx, "#542f49");
    }
  }
  ellipse(ctx, 3, -2, 17, 14);
  fill(ctx, flash ? CREAM : armored ? "#6a435b" : "#ed4c3b", "#6d3241");
  for (const side of [-1, 1]) {
    ellipse(ctx, 6, -2 + side * 7, 7, 3, side * -0.23);
    fill(ctx, "#ffc85d");
  }
  circle(ctx, -12, 0, 10);
  fill(ctx, "#42273f");
  for (const side of [-1, 1]) {
    ellipse(ctx, -17, side * 4, 3, 2, side * 0.55);
    fill(ctx, "#fff38a");
  }
  if (kind === "queen") {
    star(ctx, 3, -14, 10, 5, 0.55);
    fill(ctx, "#ffe677", "#893845", 1.5);
  }
  roundRect(ctx, -20, -25, 40, 5, 2);
  fill(ctx, "#612d3b");
  roundRect(ctx, -19, -24, Math.max(0, 38 * bug.health / bug.maxHealth), 3, 1);
  fill(ctx, "#ffcf72");
  ctx.restore();
}

function trailEffects(ctx: Ctx, state: DefenseState, t: number): void {
  if (state.rainTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.rainTime * 3);
    ctx.beginPath();
    for (let x = GATE; x < 1010; x += 6) ctx.lineTo(x, trail(x, state.rainLower));
    ctx.lineWidth = 50;
    ctx.strokeStyle = "#54cbfff0";
    ctx.stroke();
    for (let i = 0; i < 110; i++) {
      const x = 132 + (i * 127) % 880;
      const y = trail(x, state.rainLower) - 52 + (i * 83 + t * 145) % 74;
      ellipse(ctx, x, y, 1.6, 6, 0.28);
      fill(ctx, "#ebfbffde");
    }
    ctx.restore();
  }
  const wave = WAVES[state.wave]!;
  const next = wave.bugs[state.spawned];
  if (!next || state.phase !== "play" || state.spawnTimer > 0.8) return;
  for (let i = state.spawned; wave.bugs[i]?.at === next.at; i++) {
    const bug = wave.bugs[i]!;
    const y = trail(970, onLowerTrail(state, bug.lower));
    circle(ctx, 971, y, 16 + 2 * Math.cos(t * 13));
    fill(ctx, bug.kind === "queen" ? "#813e89" : "#b23f33", CREAM);
    label(ctx, bug.kind === "queen" ? "♛" : bug.kind === "spark" ? "»" : "!", 971, y, 21, CREAM);
  }
}

function hud(ctx: Ctx, state: DefenseState, t: number): void {
  const { hearts, wave, gem, paused, phase, spawned, spawnTimer } = state;
  const ready = phase === "ready";
  ctx.fillStyle = "#3777576b";
  ctx.fillRect(0, 5, 1000, 72);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 1000, 72);
  label(ctx, "Scorch Bug Siege", 24, 28, 24, INK, "left");
  label(ctx, `HEAT ${state.heat}   ·   ${WAVES[wave]!.name.toUpperCase()}`, 25, 53, 13, "#337555", "left");
  for (let i = 0; i < 4; i += 1) {
    heart(ctx, 279 + i * 32, 40, 18);
    fill(ctx, i < hearts ? "#fb6283" : "#d8caca", i < hearts ? "#a03961" : "#b29ba7");
  }
  dew(ctx, 445, 38, 15);
  label(ctx, `${state.dew} dew`, 465, 36, 20, INK, "left");
  drawGem(ctx, gem, 624, 36, 17, t);
  label(ctx, gemColor(gem).name + " gems", 649, 36, 18, INK, "left");
  label(ctx, `Wave ${wave + 1} / ${WAVES.length}`, 895, 26, 20);
  roundRect(ctx, 816, 45, 158, 10, 5);
  fill(ctx, "#e7d4cf");
  const progress = (spawned - state.bugs.length) / WAVES[wave]!.bugs.length;
  if (progress > 0) {
    roundRect(ctx, 816, 45, progress * 158, 10, 5);
    fill(ctx, "#3c9e78");
  }

  ctx.fillStyle = INK;
  ctx.fillRect(0, 510, 1000, 90);
  if (phase === "lost" || phase === "won") {
    label(ctx, "Choose Play again or Back to the map.", 500, 555, 21, CREAM);
    return;
  }
  const queen = state.bugs.find(bug => bug.kind === "queen");
  const bossSoon = wave === WAVES.length - 1 && WAVES[wave]!.bugs[state.spawned]?.at !== undefined &&
    WAVES[wave]!.bugs[state.spawned]!.at <= 4;
  const queenTrail = onLowerTrail(state, true) ? "Lower" : "Upper";
  const hint = ready ? "Plant across both trails."
    : queen || bossSoon ? `${queenTrail} trail · Queen burns all hearts!`
    : !spawned ? `${WAVES[wave]!.name} in ${Math.ceil(spawnTimer)}…`
    : "Rain slows one trail for 3 seconds.";
  label(ctx, !queen && !bossSoon && state.noteTimer > 0 ? state.note : hint, 20, 539, 20, CREAM, "left");
  const tip = queen ? `Queen · ${Math.ceil(100 * queen.health / queen.maxHealth)}% health`
    : ready ? "Tap beds 1–7 to plant, then tap again to evolve."
    : "Earn 1 dew every 3s and 1 for every 2 bugs.";
  label(ctx, tip, 20, 571, 17, "#e1d5ff", "left");
  for (const { x, lower } of showers) {
    const active = state.rainTime > 0 && state.rainLower === lower;
    const cooling = state.rainCooldown > 0;
    const y = button.y;
    roundRect(ctx, x, y, 141, button.h, 18);
    fill(ctx, active ? "#82f5eb" : ready || cooling ? "#d5d5e9" : "#a2e5ff", "#fffaf0", 2);
    label(ctx, lower ? "E · Lower" : "Q · Upper", x + 70, y + 18, 16);
    const action = active ? `Rain · ${Math.ceil(state.rainTime)}s` : cooling ? `Wait ${Math.ceil(state.rainCooldown)}s` : "Rain";
    label(ctx, action, x + 70, y + 40, 17, "#195374");
  }
  roundRect(ctx, button.x, button.y, button.w, button.h, 20);
  fill(ctx, ready && !hasPlant(state) ? "#cbc2d6" : "#ffe581", "#fffad3", 3);
  label(ctx, ready ? "Start waves" : paused ? "Resume" : "Pause", 879, 554, 22);
}

export function drawDefense(ctx: Ctx, state: DefenseState, time: number): void {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  garden(ctx);
  trailEffects(ctx, state, time);
  leafPair(ctx, GATE, 332, 39);
  circle(ctx, GATE, 295, 48);
  fill(ctx, "#fffdd0", "#407f50", 6);
  heart(ctx, GATE, 301, 42 + Math.sin(time * 3) * 2);
  fill(ctx, "#fb6283", "#a03961", 3);
  ellipse(ctx, GATE - 14, 286, 8, 5, -0.4);
  fill(ctx, "#ffd7d9");
  state.beds.forEach((spot, i) => drawBed(ctx, spot, i, state, time));
  if (state.phase === "ready") {
    for (const lower of [false, true]) {
      drawBug(ctx, { x: 946, y: trail(946, lower), lower, kind: "ember", flash: 0, health: 5, maxHealth: 5, incoming: 0 }, time);
    }
  }
  for (const bug of state.bugs) drawBug(ctx, bug, time);
  for (const shot of state.shots) {
    circle(ctx, shot.x, shot.y, 10);
    fill(ctx, "#ffffedad");
    drawGem(ctx, state.gem, shot.x, shot.y, 8, time);
  }
  for (const burst of state.bursts) {
    for (let i = 0; i < 8; i++) {
      const r = (0.6 - burst.life) * 72;
      star(ctx, burst.x + r * Math.cos(i * Math.PI / 4), burst.y + r * Math.sin(i * Math.PI / 4), 14 * burst.life, 4);
      fill(ctx, burst.color);
    }
  }
  hud(ctx, state, time);

  const won = state.phase === "won";
  if (state.paused || won || state.phase === "lost") {
    ctx.fillStyle = "#30234c77";
    ctx.fillRect(0, 72, 1000, 438);
    roundRect(ctx, 246, 217, 508, 146, 28);
    fill(ctx, CREAM, INK, 4);
    label(ctx, state.paused ? "Paused" : won ? "Garden saved!" : "The bugs got through!", 500, 269, 32);
    label(ctx, state.paused ? "Tap Resume to keep playing." : won ? `Heat ${state.heat} · All four waves cleared!` : `Wave ${state.wave + 1} · ${state.breached === "queen" ? "Rain slows the queen." : "Cover both trails with flowers."}`, 500, 321, 19);
  }
  ctx.restore();
}
