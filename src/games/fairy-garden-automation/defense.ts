// Two trails wind around the same flower beds. Each volley takes its colour
// from the garden's best discovery. Only dew, local to this game, is spent.
import { circle, drawGem, ellipse, heart, roundRect, star } from "./draw";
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
  ember: { health: 4, speed: 69 },
  spark: { health: 4, speed: 109 },
  coal: { health: 12, speed: 58 },
  queen: { health: 46, speed: 54 },
};
type BugKind = keyof typeof SCORCH;

interface Bug extends Point {
  kind: BugKind;
  lower: boolean;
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
  gem: number;
  hearts: number;
  dew: number;
  dewTimer: number;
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

const WAVES: { delay: number; bugs: BugKind[] }[] = [
  { delay: 1.45, bugs: Array<BugKind>(9).fill("ember") },
  { delay: 1.12, bugs: [
    "spark", "ember", "spark", "coal", "ember", "spark", "ember", "coal",
    "spark", "spark", "coal", "spark", "ember", "coal",
  ] },
  { delay: 0.83, bugs: [
    "coal", "spark", "coal", "spark", "ember", "coal", "coal", "spark",
    "ember", "coal", "spark", "spark", "coal", "coal", "spark", "ember",
    "spark", "coal", "coal", "spark", "spark", "queen",
  ] },
];

function bed(x: number, y: number): Bed {
  return { x, y, level: 0, cooldown: 0, bloom: 0 };
}

export function createDefense(bestGem: number): DefenseState {
  return {
    phase: "ready", paused: false, gem: Math.min(TOP_GEM, Math.max(0, Math.floor(bestGem))),
    hearts: 4, dew: 9, dewTimer: 0, wave: 0, spawned: 0, spawnTimer: 0,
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
  if (bed.level === MAX_BLOOM) return note(state, "Fully evolved! Shoots three gems at once.");
  if (state.dew < price(bed)) {
    return note(state, state.phase === "ready" ? "Start the wave to earn more dew." : `Need ${price(bed) - state.dew} more dew. Bugs drop dew!`);
  }
  state.dew -= price(bed);
  bed.level += 1;
  bed.bloom = 0.7;
  bed.cooldown = 0;
  note(state, bed.level === 1 ? "Planted! Tap the flower to evolve it." : `Evolved! More reach and ${bed.level} gems per volley.`);
}

const button = { x: 776, y: 526, w: 206, h: 58 };

export function tapDefense(state: DefenseState, x: number, y: number): void {
  if (state.phase !== "ready" && state.phase !== "play") return;
  if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
    if (!hasPlant(state)) return note(state, "Plant a flower on a numbered bed first.");
    if (state.phase === "ready") state.phase = "play";
    else state.paused = !state.paused;
    state.noteTimer = 0;
  } else if (!state.paused) {
    const bed = state.beds.find((spot) => Math.hypot(spot.x - x, spot.y - y) <= 48);
    if (bed) grow(state, bed);
  }
}

export function keyDefense(state: DefenseState, key: string): void {
  if (key === "Enter") tapDefense(state, button.x + button.w / 2, button.y + button.h / 2);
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

function spawn(state: DefenseState, dt: number): void {
  const wave = WAVES[state.wave]!;
  const kind = wave.bugs[state.spawned];
  if (kind) {
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    const lower = (state.spawned + state.wave) % 2 === 1;
    state.bugs.push({
      kind, lower, x: 1020, y: trail(1020, lower), health: SCORCH[kind].health, incoming: 0, flash: 0,
    });
    state.spawned += 1;
    state.spawnTimer += wave.delay;
  } else if (state.bugs.length === 0) {
    if (state.wave === WAVES.length - 1) {
      state.phase = "won";
      return;
    }
    state.wave += 1;
    state.spawned = 0;
    state.spawnTimer = 4;
    note(state, "Trail clear! Spend your dew before the next wave.");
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
    const damage = 1 + state.gem * 0.06;
    target.incoming += damage;
    state.shots.push({ x: bed.x, y: bed.y - 10 + (i - (bed.level - 1) / 2) * 20, target, damage });
    bed.cooldown = 1.03 - bed.level * 0.09;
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
      state.dew += 1;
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
  spawn(state, dt);
  for (const bug of state.bugs) {
    bug.x -= SCORCH[bug.kind].speed * dt;
    bug.y = trail(bug.x, bug.lower);
    bug.flash = Math.max(0, bug.flash - dt);
    if (bug.x <= GATE) {
      bug.health = 0;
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
  if (state.paused) return;
  // Keep fast gems from crossing a whole bend in a single slow frame.
  while ((state.phase === "ready" || state.phase === "play") && dt > 0) {
    const step = Math.min(dt, 1 / 30);
    state.noteTimer = Math.max(0, state.noteTimer - step);
    for (const bed of state.beds) bed.bloom = Math.max(0, bed.bloom - step);
    for (const burst of state.bursts) burst.life -= step;
    state.bursts = state.bursts.filter((burst) => burst.life > 0);
    if (state.phase === "play") advance(state, step);
    dt -= step;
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
  roundRect(ctx, -19, -24, Math.max(0, 38 * bug.health / SCORCH[kind].health), 3, 1);
  fill(ctx, "#ffcf72");
  ctx.restore();
}

function hud(ctx: Ctx, state: DefenseState, t: number): void {
  const { hearts, wave, gem, paused, phase, spawned, spawnTimer } = state;
  const ready = phase === "ready";
  ctx.fillStyle = "#3777576b";
  ctx.fillRect(0, 5, 1000, 72);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 1000, 72);
  label(ctx, "Scorch Bug Siege", 24, 28, 24, INK, "left");
  label(ctx, "EMERALD VALLEY", 25, 53, 13, "#337555", "left");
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
  const queen = state.bugs.some((bug) => bug.kind === "queen");
  const hint = ready ? "Guard the heart through three waves."
    : !spawned ? `Wave ${wave + 1} starts in ${Math.ceil(spawnTimer)}…`
    : queen ? "Stop the queen! She burns all four hearts."
    : "Evolve your flowers for wider reach and more gems.";
  label(ctx, !queen && state.noteTimer > 0 ? state.note : hint, 23, 539, 21, CREAM, "left");
  label(ctx, "Tap beds 1–7 to plant or evolve. Flowers fire copies of your best gem.", 23, 572, 17, "#e1d5ff", "left");
  roundRect(ctx, button.x, button.y, button.w, button.h, 20);
  fill(ctx, ready && !hasPlant(state) ? "#cbc2d6" : "#ffe581", "#fffad3", 3);
  label(ctx, ready ? "Start waves" : paused ? "Resume" : "Pause", 879, 554, 22);
}

export function drawDefense(ctx: Ctx, state: DefenseState, time: number): void {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  garden(ctx);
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
      drawBug(ctx, { x: 946, y: trail(946, lower), lower, kind: "ember", flash: 0, health: 4, incoming: 0 }, time);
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
    label(ctx, state.paused ? "Tap Resume to keep playing." : won ? "All three waves cleared." : "Try evolving the middle flower first.", 500, 321, 19);
  }
  ctx.restore();
}
