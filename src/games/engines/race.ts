/**
 * The race itself, with no drawing or sound: cars, physics, powers, laps and
 * the computer drivers. The page feeds it player inputs each step and reads
 * back the cars and a list of events (jumps, squashes, explosions...) to draw
 * and play.
 */
import { type CarDef, type CarId, carTuning, findCar } from "./cars";
import {
  FLAG_BOOST,
  FLAG_GAP,
  FLAG_ASH,
  FLAG_ICE,
  FLAG_MUD,
  FLAG_JUMP,
  FLAG_LIP,
  FLAG_POWER,
  FLAG_ROUGH,
  FLAG_WALL_L,
  FLAG_WALL_R,
  FLAG_WATER,
  FLAG_WATERFALL,
  type SpurKind,
  type Track,
  angleDiff,
  findLanding,
  findLocal,
  headingAt,
  localAt,
  wrapIndex,
} from "./track";
import { ANIMAL_SIZE, type AnimalKind, BIOME_ANIMALS } from "./critters";
import { type Terrain, groundAt, terrainOf, waterAt } from "./terrain";

export interface Input {
  throttle: number; // -1 brake/reverse .. 1 gas
  steer: number; // -1 left .. 1 right
  jump: boolean;
  boost: boolean;
  power: boolean;
}

export const NO_INPUT: Input = { throttle: 0, steer: 0, jump: false, boost: false, power: false };

export type RaceEventType =
  | "jump"
  | "land"
  | "squash"
  | "pop"
  | "explode"
  | "respawn"
  | "reset"
  | "boing"
  | "boost"
  | "peel"
  | "spin"
  | "chomp"
  | "fire"
  | "slime"
  | "bonk"
  | "wall"
  | "lap"
  | "finish"
  | "splash"
  | "hop"
  | "stomp"
  | "roar"
  | "go";

export interface RaceEvent {
  type: RaceEventType;
  car: number; // -1 when not about a car
  x: number;
  y: number;
  z: number;
}

export interface Car {
  index: number;
  def: CarDef;
  tune: ReturnType<typeof carTuning>;
  /** Player number 0-3, or -1 for a computer driver. */
  player: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Direction the car is actually moving; lags behind yaw on ice. */
  moveYaw: number;
  speed: number;
  vy: number;
  latX: number;
  latZ: number;
  grounded: boolean;
  /** Driving on the land beside the road (slower) instead of on the road. */
  offroad: boolean;
  /** A human player's car that steers and drives itself (for young drivers). */
  autoDrive: boolean;
  idx: number;
  /** Lap progress in main-loop samples (spurs map onto the stretch they skip). */
  prog: number;
  safeIdx: number;
  lastGroundY: number;
  airTime: number;
  boost: number;
  boosting: boolean;
  forcedBoost: number;
  flat: number;
  spin: number;
  exploded: number;
  ghost: number;
  /** Seconds a flea's hop keeps it safe from squashes, peels, slime and bumps. */
  hopShield: number;
  /** So one bump makes one bonk. */
  bumpCd: number;
  slow: number;
  /** The lap you're on (1 to laps; 0 on the grid). It never goes down. */
  lap: number;
  /**
   * Distance driven along the lap, in samples: it only changes by small steps
   * (forward or back), so the finish line counts only after a whole lap, and
   * backing over it and driving on again counts once.
   */
  dist: number;
  /** The furthest the car has ever got, so a lap is never taken away. */
  bestDist: number;
  finished: boolean;
  finishTime: number;
  place: number;
  powerCd: number;
  trail: number;
  trailDrop: number;
  glideTime: number;
  gliding: boolean;
  jumpCd: number;
  prevJump: boolean;
  prevPower: boolean;
  throttleIn: number;
  steerIn: number;
  ai: { lane: number; laneTimer: number; jumpCd: number; powerCd: number; choices: Record<number, { lap: number; take: boolean }> };
  lapTimes: number[];
  lapStart: number;
}

export interface Peel {
  x: number;
  y: number;
  z: number;
  owner: number;
  age: number;
}

export interface Slime {
  x: number;
  y: number;
  z: number;
  owner: number;
  age: number;
}

/** An animal on the road. Crossing animals wander from side to side. */
export interface Animal {
  kind: AnimalKind;
  move: "rest" | "cross";
  /** The road sample it lives at. */
  i: number;
  /** Where it is now and which way it faces. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Metres right of the middle, and how far it wanders either way (crossers). */
  u: number;
  range: number;
  phase: number;
  r: number;
  /** Half its length, along the way it faces (0 for round animals). */
  half: number;
  /** How tall it is: a hop or jump this high clears it. */
  h: number;
  /** Seconds left of a startled jump after a bump (for drawing). */
  startle: number;
}

export interface Stomper {
  x: number;
  y: number;
  z: number;
  offset: number;
}

export interface RaceSetup {
  track: Track;
  /** Cars picked by the human players, in player order (1 to 4). */
  players: CarId[];
  /** Cars for computer drivers to fill the field to six. */
  cpuCars: CarId[];
  seed?: number;
  /** Computer drivers speed up or ease off to keep races close to humans. */
  rubberBand?: boolean;
  /** 0 for the gentlest computer drivers (Starter Cup) up to 1 (the last cup). */
  difficulty?: number;
  /** Which human players' cars drive themselves, by player number. */
  autoDrive?: boolean[];
}

export interface Race {
  track: Track;
  cars: Car[];
  time: number;
  /** Seconds left in the 3-2-1 countdown; racing starts at 0. */
  countdown: number;
  laps: number;
  peels: Peel[];
  slimes: Slime[];
  animals: Animal[];
  stompers: Stomper[];
  events: RaceEvent[];
  finishOrder: number[];
  rng: () => number;
  rubberBand: boolean;
  difficulty: number;
  terrain: Terrain;
}

export const FIELD_SIZE = 6;
export const GRAVITY = 30;
const CAR_RADIUS = 0.95;
export const STOMP_PERIOD = 3.6;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createRace(setup: RaceSetup): Race {
  const { track } = setup;
  const rng = mulberry32(setup.seed ?? 1);
  const ids: { id: CarId; player: number }[] = setup.players.map((id, p) => ({ id, player: p }));
  for (const id of setup.cpuCars) {
    if (ids.length >= FIELD_SIZE) break;
    ids.push({ id, player: -1 });
  }
  // Humans start at the back of the grid, like a real race.
  const order = [...ids.filter((c) => c.player < 0), ...ids.filter((c) => c.player >= 0)];
  const cars: Car[] = order.map((entry, k) => {
    const row = Math.floor(k / 2);
    const side = k % 2 === 0 ? -1 : 1;
    const idx = wrapIndex(track, -8 - row * 7);
    const hw = track.hw[idx]!;
    const u = side * hw * 0.38;
    const def = findCar(entry.id);
    const x = track.px[idx]! - track.tz[idx]! * u;
    const z = track.pz[idx]! + track.tx[idx]! * u;
    return {
      index: k,
      def,
      tune: carTuning(def),
      player: entry.player,
      x,
      y: track.py[idx]!,
      z,
      yaw: headingAt(track, idx),
      moveYaw: headingAt(track, idx),
      speed: 0,
      vy: 0,
      latX: 0,
      latZ: 0,
      grounded: true,
      idx,
      prog: idx,
      safeIdx: idx,
      offroad: false,
      autoDrive: entry.player >= 0 && !!setup.autoDrive?.[entry.player],
      lastGroundY: track.py[idx]!,
      airTime: 0,
      boost: 0.35,
      boosting: false,
      forcedBoost: 0,
      flat: 0,
      spin: 0,
      exploded: 0,
      ghost: 0,
      hopShield: 0,
      bumpCd: 0,
      slow: 0,
      lap: 0,
      dist: track.prog[idx]!,
      bestDist: track.prog[idx]!,
      finished: false,
      finishTime: 0,
      place: k + 1,
      powerCd: 0,
      trail: 0,
      trailDrop: 0,
      glideTime: 0,
      gliding: false,
      jumpCd: 0,
      prevJump: false,
      prevPower: false,
      throttleIn: 0,
      steerIn: 0,
      ai: { lane: (rng() - 0.5) * 0.7, laneTimer: rng() * 3, jumpCd: 2, powerCd: 1 + rng() * 2, choices: {} },
      lapTimes: [],
      lapStart: 0,
    };
  });

  const animals: Animal[] = track.def.rocks.map((r, k) => {
    const i = nearest(track, r.at);
    const kind = r.kind ?? BIOME_ANIMALS[track.def.theme].rest[0]!;
    const size = ANIMAL_SIZE[kind];
    const a: Animal = {
      kind,
      move: r.move ?? "rest",
      i,
      x: 0,
      y: track.py[i]!,
      z: 0,
      yaw: Math.atan2(track.tx[i]!, track.tz[i]!) + (k % 2 ? 0.5 : -0.5),
      u: r.u,
      range: Math.max(0, track.hw[i]! - 2.5),
      phase: k * 2.3,
      r: size.r,
      half: size.half,
      h: size.h,
      startle: 0,
    };
    placeAnimal(track, a, 0);
    return a;
  });
  const stompers: Stomper[] = track.def.stompers.map((s) => {
    const i = nearest(track, s.at);
    return { x: track.px[i]!, y: track.py[i]!, z: track.pz[i]!, offset: s.offset };
  });

  const race: Race = {
    track,
    cars,
    time: 0,
    countdown: 3.5,
    laps: track.def.laps,
    peels: [],
    slimes: [],
    animals,
    stompers,
    events: [],
    finishOrder: [],
    rng,
    rubberBand: setup.rubberBand ?? true,
    difficulty: setup.difficulty ?? 1,
    terrain: terrainOf(track),
  };
  updatePlaces(race);
  return race;
}

function nearest(track: Track, p: [number, number, number]): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < track.n; i++) {
    const d = (track.px[i]! - p[0]) ** 2 + (track.pz[i]! - p[2]) ** 2 + 4 * (track.py[i]! - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** How high a stomper's stone is above the road (0 = slammed down). */
export function stomperHeight(race: Race, s: Stomper): number {
  const t = (race.time + s.offset) % STOMP_PERIOD;
  if (t < 2.0) return 7;
  if (t < 2.25) return 7 * (1 - ((t - 2.0) / 0.25) ** 2);
  if (t < 3.0) return 0;
  return 7 * ((t - 3.0) / (STOMP_PERIOD - 3.0));
}

function stomperDeadly(race: Race, s: Stomper): boolean {
  const t = (race.time + s.offset) % STOMP_PERIOD;
  return t > 2.12 && t < 2.4;
}

export function raceDistance(race: Race, car: Car): number {
  return car.dist;
}

function emit(race: Race, type: RaceEventType, car: Car | null, x?: number, y?: number, z?: number): void {
  race.events.push({
    type,
    car: car ? car.index : -1,
    x: x ?? car?.x ?? 0,
    y: y ?? car?.y ?? 0,
    z: z ?? car?.z ?? 0,
  });
}

function forward(car: Car): [number, number] {
  return [Math.sin(car.yaw), Math.cos(car.yaw)];
}

/** Right-hand direction of a car. */
function right(car: Car): [number, number] {
  return [-Math.cos(car.yaw), Math.sin(car.yaw)];
}

export function flatten(race: Race, car: Car): void {
  if (car.ghost > 0 || car.flat > 0 || car.exploded > 0 || car.hopShield > 0) return;
  car.flat = 1.5;
  car.speed *= 0.3;
  car.boosting = false;
  emit(race, "squash", car);
}

function explode(race: Race, car: Car): void {
  if (car.exploded > 0) return;
  emit(race, "explode", car);
  car.exploded = 1.1;
  car.speed = 0;
  car.vy = 0;
  car.flat = 0;
  car.spin = 0;
  car.boosting = false;
  car.forcedBoost = 0;
}

function respawn(race: Race, car: Car): void {
  const t = race.track;
  const i = car.safeIdx;
  car.idx = i;
  car.x = t.px[i]!;
  car.z = t.pz[i]!;
  car.y = t.py[i]!;
  car.yaw = headingAt(t, i);
  car.moveYaw = car.yaw;
  let back = t.prog[i]! - car.prog;
  if (back > t.n / 2) back -= t.n;
  else if (back < -t.n / 2) back += t.n;
  car.dist += back;
  car.prog = t.prog[i]!;
  car.speed = 16;
  car.vy = 0;
  car.latX = 0;
  car.latZ = 0;
  car.grounded = true;
  car.offroad = false;
  car.ghost = 2;
  car.exploded = 0;
  car.airTime = 0;
  emit(race, "respawn", car);
}

/** Track progress after a move; returns false if the move must count as a crash. */
function updateProgress(race: Race, car: Car, newIdx: number, landing: boolean): boolean {
  const n = race.track.n;
  const p = race.track.prog[newIdx]!;
  // The step along the lap, the short way round (across the line too).
  let delta = p - car.prog;
  if (delta < -n / 2) delta += n;
  else if (delta > n / 2) delta -= n;
  if (landing && delta > n * 0.25) return false; // landed far ahead: wrong road
  advance(race, car, delta);
  car.idx = newIdx;
  car.prog = p;
  return true;
}

/**
 * Move a car's distance along by a small step and count laps from it. A lap
 * counts the first time the car gets a whole lap further than ever before:
 * reversing over the line never takes a lap away, and crossing it again
 * doesn't count twice.
 */
function advance(race: Race, car: Car, delta: number): void {
  const n = race.track.n;
  car.dist += delta;
  if (car.dist <= car.bestDist) return;
  car.bestDist = car.dist;
  const reached = Math.floor(car.bestDist / n);
  while (car.lap < reached) {
    car.lap += 1;
    if (car.lap > 1 && !car.finished) car.lapTimes.push(race.time - car.lapStart);
    car.lapStart = race.time;
    if (car.lap > race.laps && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      race.finishOrder.push(car.index);
      emit(race, "finish", car);
    } else if (car.lap > 1) {
      emit(race, "lap", car);
    }
  }
}

export function stepRace(race: Race, humanInputs: Input[], dt: number): void {
  race.events = [];
  if (race.countdown > 0) {
    const before = race.countdown;
    race.countdown = Math.max(0, race.countdown - dt);
    for (const car of race.cars) {
      const inp = car.player >= 0 && !car.finished ? humanInputs[car.player] ?? NO_INPUT : NO_INPUT;
      car.throttleIn = inp.throttle;
      car.steerIn = 0;
      car.prevJump = inp.jump;
      car.prevPower = inp.power;
    }
    if (before > 0 && race.countdown === 0) emit(race, "go", null, 0, 0, 0);
    return;
  }
  race.time += dt;

  const inputs = race.cars.map((car) => {
    if (car.player < 0 || car.finished) return cpuInput(race, car, dt);
    const human = humanInputs[car.player] ?? NO_INPUT;
    if (!car.autoDrive) return human;
    // Auto drive: the car steers, drives and takes its jumps by itself; the
    // player still jumps, boosts and uses the power, and can brake.
    const ai = cpuInput(race, car, dt);
    return {
      throttle: human.throttle < 0 ? human.throttle : ai.throttle,
      steer: ai.steer,
      jump: human.jump || ai.jump,
      boost: human.boost || ai.boost,
      power: human.power || (ai.power && car.def.power === "glide"),
    };
  });
  for (let k = 0; k < race.cars.length; k++) stepCar(race, race.cars[k]!, inputs[k]!, dt);
  collideCars(race);
  stepHazards(race, dt);
  updatePlaces(race);
}

function stepCar(race: Race, car: Car, inp: Input, dt: number): void {
  const t = race.track;
  const jumpPressed = inp.jump && !car.prevJump;
  const powerPressed = inp.power && !car.prevPower;
  car.prevJump = inp.jump;
  car.prevPower = inp.power;
  car.throttleIn = inp.throttle;
  car.steerIn = inp.steer;

  car.ghost = Math.max(0, car.ghost - dt);
  car.hopShield = Math.max(0, car.hopShield - dt);
  car.bumpCd = Math.max(0, car.bumpCd - dt);
  car.powerCd = Math.max(0, car.powerCd - dt);
  car.jumpCd = Math.max(0, car.jumpCd - dt);
  car.slow = Math.max(0, car.slow - dt);

  if (car.exploded > 0) {
    car.exploded -= dt;
    if (car.exploded <= 0) respawn(race, car);
    return;
  }

  let throttle = inp.throttle;
  let steer = inp.steer;
  if (car.flat > 0) {
    car.flat -= dt;
    throttle = 0;
    steer = 0;
    if (car.flat <= 0) {
      car.flat = 0;
      if (car.grounded) {
        car.vy = 5;
        car.grounded = false;
      }
      emit(race, "pop", car);
    }
  }
  if (car.spin > 0) {
    car.spin -= dt;
    car.yaw += dt * 12;
    throttle = 0;
    steer = 0;
  }

  // Boost
  const wasBoosting = car.boosting;
  car.forcedBoost = Math.max(0, car.forcedBoost - dt);
  car.boosting = car.flat <= 0 && car.spin <= 0 && (car.forcedBoost > 0 || (inp.boost && car.boost > (wasBoosting ? 0.01 : 0.12)));
  if (car.boosting) {
    car.boost = Math.max(0, car.boost - 0.42 * dt);
    throttle = Math.max(throttle, 1);
    if (!wasBoosting) emit(race, "boost", car);
  } else {
    car.boost = Math.min(1, car.boost + (car.grounded ? 0.07 : 0.45) * dt);
  }

  // Powers
  // A flea can hop out of a squash or a spin; other powers wait.
  const free = car.flat <= 0 && car.spin <= 0;
  if (powerPressed && car.powerCd <= 0 && (free || car.def.power === "hop")) usePower(race, car, inp);
  if (car.trail > 0) {
    car.trail -= dt;
    car.trailDrop -= dt;
    if (car.trailDrop <= 0 && car.grounded) {
      car.trailDrop = 0.09;
      const [fx, fz] = forward(car);
      race.slimes.push({ x: car.x - fx * 1.6, y: car.y, z: car.z - fz * 1.6, owner: car.index, age: 0 });
    }
  }

  // Speed
  const scale = cpuScale(race, car);
  const here = t.flags[car.idx]!;
  let ground = 1;
  if (car.grounded && here & FLAG_WATER && car.def.id !== "hippo") ground = 0.62;
  if (car.grounded && here & FLAG_ROUGH && car.def.id !== "monster") ground = 0.6;
  if (car.grounded && here & FLAG_MUD && car.def.id !== "slug") ground = 0.6;
  if (car.grounded && here & FLAG_ASH && car.def.id !== "trex") ground = 0.62;
  // Wheels spin on ice; the dragon's claws grip.
  if (car.grounded && here & FLAG_ICE && car.def.id !== "dragon") ground = 0.82;
  if (car.grounded && car.offroad) ground = car.def.id === "monster" ? 0.9 : car.def.id === "hippo" && car.y <= waterAt(race.terrain, car.x, car.z) + 0.05 ? 0.75 : 0.62;
  const icy = car.grounded && (here & FLAG_ICE) !== 0 && car.def.id !== "dragon";
  const maxS = car.tune.maxSpeed * scale * ground * (car.slow > 0 ? 0.6 : 1) * (car.boosting ? car.tune.boostMult : 1);
  if (car.grounded) {
    if (throttle > 0) {
      if (car.speed < maxS) car.speed = Math.min(maxS, car.speed + car.tune.accel * throttle * dt * (car.boosting ? 2.4 : 1) * (car.speed < 0 ? 3 : 1));
      else car.speed = Math.max(maxS, car.speed - 16 * dt);
    } else if (throttle < 0) {
      if (car.speed > 0) car.speed = Math.max(0, car.speed + 38 * throttle * dt);
      else car.speed = Math.max(-12, car.speed + 14 * throttle * dt);
    } else {
      const drag = 9 * dt;
      car.speed = Math.abs(car.speed) < drag ? 0 : car.speed - Math.sign(car.speed) * drag;
    }
    if (car.speed > maxS) car.speed = Math.max(maxS, car.speed - 16 * dt);
  } else if (car.boosting && car.speed < maxS) {
    car.speed = Math.min(maxS, car.speed + 12 * dt);
  }

  // Steering: much weaker while boosting and in the air.
  const grip = clamp(Math.abs(car.speed) / 10, 0, 1) * (car.boosting ? 0.42 : 1) * (car.grounded ? 1 : 0.45) * (icy ? 0.8 : 1);
  car.yaw -= car.tune.steerRate * steer * grip * Math.sign(car.speed || 1) * dt;
  // On ice the car keeps sliding the way it was going.
  const hold = icy ? 1.6 : car.grounded ? 14 : 3;
  car.moveYaw += angleDiff(car.yaw, car.moveYaw) * (1 - Math.exp(-hold * dt));

  // Jump
  if (jumpPressed && car.grounded && car.jumpCd <= 0 && car.flat <= 0) {
    car.vy = car.tune.jumpV;
    car.grounded = false;
    car.jumpCd = 0.35;
    emit(race, "jump", car);
  }

  // Move
  const fx = Math.sin(car.moveYaw);
  const fz = Math.cos(car.moveYaw);
  const decay = Math.exp(-4 * dt);
  car.latX *= decay;
  car.latZ *= decay;
  const oldY = car.y;
  car.x += (fx * car.speed + car.latX) * dt;
  car.z += (fz * car.speed + car.latZ) * dt;

  if (car.grounded && car.offroad) {
    driveOnLand(race, car, oldY, dt);
  } else if (car.grounded) {
    const i = findLocal(t, car.x, car.y, car.z, car.idx);
    if (t.flags[i]! & FLAG_GAP) {
      car.grounded = false;
      car.airTime = 0;
    } else {
      let p = localAt(t, i, car.x, car.z);
      const hw = t.hw[i]!;
      const limit = hw - CAR_RADIUS;
      if (Math.abs(p.u) > limit) {
        const side = Math.sign(p.u);
        const wall = t.flags[i]! & (side > 0 ? FLAG_WALL_R : FLAG_WALL_L);
        if (wall) {
          // Push back onto the road and lose speed by how hard you hit.
          const over = Math.abs(p.u) - limit;
          const rx = -t.tz[i]! * side;
          const rz = t.tx[i]! * side;
          car.x -= rx * over;
          car.z -= rz * over;
          const into = (fx * car.speed + car.latX) * rx + (fz * car.speed + car.latZ) * rz;
          if (into > 0) {
            const loss = clamp(into / Math.max(Math.abs(car.speed), 1), 0, 1);
            car.speed *= 1 - 0.75 * loss;
            const latInto = car.latX * rx + car.latZ * rz;
            if (latInto > 0) {
              car.latX -= rx * latInto;
              car.latZ -= rz * latInto;
            }
            car.yaw += angleDiff(headingAt(t, i), car.yaw) * 0.3;
            if (into > 4) emit(race, "wall", car);
          }
          p = localAt(t, i, car.x, car.z);
        } else if (Math.abs(p.u) > hw) {
          // A neighbouring road (a fork) at the same height carries on; otherwise it's a fall.
          const other = findLanding(t, car.x, car.z, car.y + 0.6, car.y - 0.6);
          if (other) {
            p = other;
          } else if (groundAt(race.terrain, car.x, car.z) > car.y - 0.9) {
            // Onto the grass (or sand, or snow) beside the road.
            car.offroad = true;
            driveOnLand(race, car, oldY, dt);
            return;
          } else {
            car.grounded = false; // off the edge
            car.airTime = 0;
          }
        }
      }
      if (car.grounded) {
        const slopeVy = (p.y - oldY) / dt;
        if (slopeVy < car.vy - GRAVITY * dt - 1.2) {
          car.grounded = false; // over a crest
          car.airTime = 0;
        } else {
          car.y = p.y;
          car.vy = slopeVy;
          car.lastGroundY = p.y;
          if (!(t.flags[p.i]! & (FLAG_LIP | FLAG_GAP)) && Math.abs(p.u) < t.hw[p.i]! - 1.5) car.safeIdx = p.i;
          if (t.flags[p.i]! & FLAG_WATERFALL && !(t.flags[car.idx]! & FLAG_WATERFALL)) emit(race, "splash", car);
          updateProgress(race, car, p.i, false);
        }
      }
    }
  }

  if (!car.grounded) {
    car.airTime += dt;
    let g = GRAVITY;
    car.gliding = false;
    if (car.def.power === "glide" && inp.power && car.vy < 0 && car.glideTime < 2.5 && car.flat <= 0) {
      g *= 0.22;
      car.vy = Math.max(car.vy, -3.5);
      car.glideTime += dt;
      car.gliding = true;
      // The wind under its wings carries it along a little faster.
      car.speed = Math.min(car.tune.maxSpeed * 1.15, car.speed + 7 * dt);
    }
    if (car.boosting) g *= 0.72;
    car.vy -= g * dt;
    const yNew = car.y + car.vy * dt;
    const landing = car.vy <= 0 ? findLanding(t, car.x, car.z, car.y, yNew) : null;
    if (landing) {
      car.y = landing.y;
      car.grounded = true;
      car.offroad = false;
      car.gliding = false;
      const hard = car.vy < -8;
      car.vy = surfaceVy(t, landing.i, car);
      if (!updateProgress(race, car, landing.i, true)) {
        explode(race, car);
        return;
      }
      // Big air fills some boost; the winged cars (ladybug, fairy) get more.
      if (car.airTime > 0.7) car.boost = Math.min(1, car.boost + (car.def.id === "ladybug" || car.def.id === "fairy" ? 0.35 : 0.1));
      car.airTime = 0;
      car.glideTime = 0;
      car.lastGroundY = landing.y;
      if (hard) emit(race, "land", car);
    } else {
      car.y = yNew;
      const i = findLocal(t, car.x, car.y, car.z, car.idx, 4, 30, 12);
      if (i !== car.idx && !(t.flags[i]! & FLAG_GAP)) {
        const p = localAt(t, i, car.x, car.z);
        // Follow progress through the air only while above the same road.
        if (Math.abs(p.u) < t.hw[i]! + 4 && car.y > p.y - 2) updateProgress(race, car, i, false);
      } else if (i !== car.idx) {
        updateProgress(race, car, i, false);
      }
      if (car.offroad || car.airTime > 0.05) landOnLand(race, car);
      if (car.exploded > 0) return;
      if (car.y < race.terrain.low - 4 || car.y < car.lastGroundY - 40) explode(race, car);
    }
  }
}

/**
 * Driving on the land beside the road: follow the ground, bump off steep
 * banks and cliffs, fall off drops, and climb back onto the road.
 */
function driveOnLand(race: Race, car: Car, oldY: number, dt: number): void {
  const t = race.track;
  const T = race.terrain;
  // Back on the road?
  const road = findLanding(t, car.x, car.z, car.y + 1.4, car.y - 1.4);
  if (road && !(t.flags[road.i]! & FLAG_GAP) && Math.abs(road.u) < t.hw[road.i]!) {
    car.offroad = false;
    car.y = road.y;
    car.vy = 0;
    if (!updateProgress(race, car, road.i, true)) respawnSoon(race, car);
    return;
  }
  let g = groundAt(T, car.x, car.z);
  if (g - car.y > Math.max(0.9, Math.abs(car.speed) * dt * 1.1)) {
    // Too steep: a bank, a cliff or a mountain stops you like a wall.
    const [fx, fz] = forward(car);
    car.x -= (fx * car.speed + car.latX) * dt;
    car.z -= (fz * car.speed + car.latZ) * dt;
    if (Math.abs(car.speed) > 8 && car.bumpCd <= 0) {
      emit(race, "wall", car);
      car.bumpCd = 0.5;
    }
    car.speed *= -0.25;
    car.latX = -fx * 3;
    car.latZ = -fz * 3;
    g = groundAt(T, car.x, car.z);
  }
  const wl = waterAt(T, car.x, car.z);
  const surface = car.def.id === "hippo" && T.kind === "water" ? Math.max(g, wl) : g;
  if (surface < car.y - 0.8) {
    car.grounded = false; // off a drop
    car.airTime = 0;
    return;
  }
  car.vy = (surface - oldY) / dt;
  car.y = surface;
  if (wl > g && surface === g) {
    splashOut(race, car);
    return;
  }
  // Keep track of where along the lap you are; wandering far off is a reset.
  const i = findLocal(t, car.x, car.y, car.z, car.idx, 10, 24, 40);
  const p = localAt(t, i, car.x, car.z);
  if (Math.abs(p.u) > t.hw[i]! + 45) {
    respawnSoon(race, car);
    return;
  }
  if (!updateProgress(race, car, i, false)) respawnSoon(race, car);
  else if (t.prog[i]! - t.prog[car.safeIdx]! > t.n * 0.12 && t.prog[i]! > t.prog[car.safeIdx]!) respawnSoon(race, car);
}

/** A car coming down out of the air onto the land. */
function landOnLand(race: Race, car: Car): void {
  const T = race.terrain;
  const g = groundAt(T, car.x, car.z);
  const wl = waterAt(T, car.x, car.z);
  if (wl > g && car.y <= wl) {
    if (T.kind === "lava") explode(race, car);
    else if (car.def.id === "hippo") {
      car.y = wl;
      car.vy = 0;
      car.grounded = true;
      car.offroad = true;
      emit(race, "splash", car);
    } else splashOut(race, car);
    return;
  }
  if (car.y > g) return;
  // A long fall onto hard ground is still a crash.
  if (car.lastGroundY - g > 10) {
    explode(race, car);
    return;
  }
  car.y = g;
  car.vy = 0;
  car.grounded = true;
  car.offroad = true;
  car.airTime = 0;
  emit(race, "land", car);
  const t = race.track;
  const i = findLocal(t, car.x, car.y, car.z, car.idx, 6, 30, 40);
  if (!updateProgress(race, car, i, true)) respawnSoon(race, car);
}

/** In the water: a splash and back on the road in a moment, no explosion. */
function splashOut(race: Race, car: Car): void {
  emit(race, "splash", car);
  respawnSoon(race, car);
}

function respawnSoon(race: Race, car: Car): void {
  if (car.exploded > 0) return;
  car.exploded = 0.7;
  car.speed = 0;
  car.vy = 0;
  car.flat = 0;
  car.spin = 0;
  car.boosting = false;
  car.forcedBoost = 0;
  emit(race, "reset", car);
}

/** Vertical speed of a car driving along the road surface at sample i. */
function surfaceVy(t: Track, i: number, car: Car): number {
  const j = t.next[i]!;
  const slope = t.py[j]! - t.py[i]!; // samples are about a metre apart
  const [fx, fz] = forward(car);
  return slope * car.speed * (fx * t.tx[i]! + fz * t.tz[i]!);
}

function usePower(race: Race, car: Car, inp: Input): void {
  const [fx, fz] = forward(car);
  const [rx, rz] = right(car);
  switch (car.def.power) {
    case "hop": {
      // A quick, high hop: over obstacles, peels, slime and stompers, out of a
      // squash or a spin, and back onto the road if you're falling off it.
      const t = race.track;
      const p = localAt(t, car.idx, car.x, car.z);
      const off = Math.abs(p.u) > t.hw[car.idx]! - 0.5;
      let dir = Math.sign(inp.steer);
      if (dir === 0 || (off && dir === Math.sign(p.u))) dir = off || p.u !== 0 ? -Math.sign(p.u) || 1 : 0;
      car.flat = 0;
      car.spin = 0;
      car.latX += rx * dir * (off ? 15 : 11);
      car.latZ += rz * dir * (off ? 15 : 11);
      if (car.grounded || off) {
        car.vy = Math.max(car.vy, 7.5);
        car.grounded = false;
      }
      car.speed = Math.max(car.speed, 12);
      car.hopShield = 1;
      car.powerCd = 1.6;
      emit(race, "hop", car);
      break;
    }
    case "peel": {
      const mine = race.peels.filter((p) => p.owner === car.index);
      if (mine.length >= 2) race.peels.splice(race.peels.indexOf(mine[0]!), 1);
      race.peels.push({ x: car.x - fx * 2.4, y: car.y, z: car.z - fz * 2.4, owner: car.index, age: 0 });
      car.powerCd = 4;
      emit(race, "peel", car);
      break;
    }
    case "trail":
      car.trail = 3;
      car.trailDrop = 0;
      car.powerCd = 7;
      emit(race, "slime", car);
      break;
    case "chomp": {
      let target: Car | null = null;
      let best = Infinity;
      for (const o of race.cars) {
        if (o === car || o.exploded > 0 || o.ghost > 0) continue;
        const dx = o.x - car.x;
        const dz = o.z - car.z;
        const along = dx * fx + dz * fz;
        const lat = dx * rx + dz * rz;
        if (along > 0.5 && along < 10 && Math.abs(lat) < 3.2 && Math.abs(o.y - car.y) < 3 && along < best) {
          best = along;
          target = o;
        }
      }
      emit(race, "chomp", car);
      car.powerCd = target ? 5 : 1.5;
      if (target) {
        target.speed *= 0.6;
        target.latX -= fx * 5;
        target.latZ -= fz * 5;
        car.speed += 1.5;
      }
      break;
    }
    case "fire": {
      emit(race, "fire", car);
      car.powerCd = 6;
      for (const o of race.cars) {
        if (o === car || o.exploded > 0 || o.ghost > 0) continue;
        const dx = o.x - car.x;
        const dz = o.z - car.z;
        const along = dx * fx + dz * fz;
        const lat = dx * rx + dz * rz;
        if (along > 0.5 && along < 16 && Math.abs(lat) < 2 + along * 0.25 && Math.abs(o.y - car.y) < 4) {
          o.forcedBoost = 0.9;
        }
      }
      break;
    }
    default:
      break;
  }
}

function collideCars(race: Race): void {
  const cars = race.cars;
  for (let a = 0; a < cars.length; a++) {
    const A = cars[a]!;
    if (A.exploded > 0 || A.ghost > 0) continue;
    for (let b = a + 1; b < cars.length; b++) {
      const B = cars[b]!;
      if (B.exploded > 0 || B.ghost > 0) continue;
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const dy = B.y - A.y;
      const d2 = dx * dx + dz * dz;
      const r = CAR_RADIUS * 2;
      if (d2 > r * r || Math.abs(dy) > 1.6) continue;
      // Landing on a rival flattens it, whatever the size.
      if (!B.grounded && B.vy < -1 && dy > 0.35 && A.flat <= 0) {
        flatten(race, A);
        B.vy = 7;
        continue;
      }
      if (!A.grounded && A.vy < -1 && -dy > 0.35 && B.flat <= 0) {
        flatten(race, B);
        A.vy = 7;
        continue;
      }
      if (A.flat > 0 || B.flat > 0) continue; // drive over pancakes
      const d = Math.sqrt(d2) || 0.01;
      const nx = dx / d;
      const nz = dz / d;
      // T-rex squashes whoever it rams nose first.
      if (A.def.id === "trex" && trexRam(A, B, nx, nz)) {
        flatten(race, B);
        emit(race, "roar", A);
        continue;
      }
      if (B.def.id === "trex" && trexRam(B, A, -nx, -nz)) {
        flatten(race, A);
        emit(race, "roar", B);
        continue;
      }
      // Bumps push cars apart but cost no speed.
      const push = (r - d) / 2;
      A.x -= nx * push;
      A.z -= nz * push;
      B.x += nx * push;
      B.z += nz * push;
      const kick = Math.min(2.5, push * 10);
      A.latX -= nx * kick;
      A.latZ -= nz * kick;
      B.latX += nx * kick;
      B.latZ += nz * kick;
    }
  }
}

function trexRam(T: Car, O: Car, nx: number, nz: number): boolean {
  if (!T.grounded) return false;
  const [fx, fz] = forward(T);
  if (fx * nx + fz * nz < 0.6) return false;
  const [ofx, ofz] = forward(O);
  const theirs = O.speed * (ofx * fx + ofz * fz);
  return T.speed - theirs > 4;
}

function stepHazards(race: Race, dt: number): void {
  for (const a of race.animals) {
    placeAnimal(race.track, a, race.time);
    a.startle = Math.max(0, a.startle - dt);
  }
  for (const p of race.peels) p.age += dt;
  for (const s of race.slimes) s.age += dt;
  race.peels = race.peels.filter((p) => p.age < 25);
  race.slimes = race.slimes.filter((s) => s.age < 10);
  for (const car of race.cars) {
    if (car.exploded > 0 || car.ghost > 0) continue;
    const shielded = car.hopShield > 0;
    for (const a of race.animals) bumpAnimal(race, car, a, shielded);
    if (!car.grounded || shielded) continue;
    const immune = car.def.id === "monster";
    for (let k = race.peels.length - 1; k >= 0; k--) {
      const p = race.peels[k]!;
      if (p.owner === car.index && p.age < 1) continue;
      if ((p.x - car.x) ** 2 + (p.z - car.z) ** 2 < 1.6 && Math.abs(p.y - car.y) < 1.5) {
        race.peels.splice(k, 1);
        if (!immune) {
          car.spin = 0.7;
          car.speed *= 0.5;
          emit(race, "spin", car);
        }
      }
    }
    if (!immune && car.def.id !== "slug") {
      for (const s of race.slimes) {
        if ((s.x - car.x) ** 2 + (s.z - car.z) ** 2 < 2.9 && Math.abs(s.y - car.y) < 1.5) {
          car.slow = 0.4;
          break;
        }
      }
    }
    for (const s of race.stompers) {
      if (!stomperDeadly(race, s)) continue;
      if ((car.x - s.x) ** 2 + (car.z - s.z) ** 2 < 3.4 ** 2 && Math.abs(car.y - s.y) < 2) flatten(race, car);
    }
  }
  for (const s of race.stompers) {
    const t = (race.time + s.offset) % STOMP_PERIOD;
    const prev = (race.time - dt + s.offset) % STOMP_PERIOD;
    if (prev < 2.25 && t >= 2.25) emit(race, "stomp", null, s.x, s.y, s.z);
  }
}

/** Where an animal is at a moment: crossers walk side to side and pause at each edge. */
function placeAnimal(t: Track, a: Animal, time: number): void {
  const i = a.i;
  let u = a.u;
  let facing = Math.atan2(t.tx[i]!, t.tz[i]!) + Math.PI / 2;
  if (a.move === "cross") {
    const period = 9;
    const p = (((time + a.phase) % period) + period) % period / period; // 0..1
    // Walk right, pause, walk left, pause.
    const tri = p < 0.4 ? p / 0.4 : p < 0.5 ? 1 : p < 0.9 ? 1 - (p - 0.5) / 0.4 : 0;
    u = -a.range + tri * a.range * 2;
    if (p >= 0.5 && p < 0.9) facing += Math.PI;
    if (p >= 0.4 && p < 0.5) facing += Math.PI * ((p - 0.4) / 0.1);
    if (p >= 0.9) facing += Math.PI * (1 - (p - 0.9) / 0.1);
    a.yaw = facing;
  }
  a.x = t.px[i]! - t.tz[i]! * u;
  a.z = t.pz[i]! + t.tx[i]! * u;
}

/**
 * Animals are solid: a car that hits one is pushed out, bounced back and
 * slowed, with a bump you can see and hear, and the animal jumps in surprise.
 * A car that comes down on one bounces off its back. A car above it (hopping
 * or jumping) goes over.
 */
function bumpAnimal(race: Race, car: Car, a: Animal, shielded: boolean): void {
  if (car.y < a.y - 2) return;
  // Nearest point on the animal's body line.
  const hx = Math.sin(a.yaw) * a.half;
  const hz = Math.cos(a.yaw) * a.half;
  let cx = a.x;
  let cz = a.z;
  if (a.half > 0) {
    const t = clamp(((car.x - a.x) * hx + (car.z - a.z) * hz) / (a.half * a.half), -1, 1);
    cx += hx * t;
    cz += hz * t;
  }
  const dx = car.x - cx;
  const dz = car.z - cz;
  const min = a.r + CAR_RADIUS;
  const d2 = dx * dx + dz * dz;
  if (d2 >= min * min) return;
  if (car.y > a.y + a.h) return;
  // Coming down on its back: boing.
  if (!car.grounded && car.vy < 0 && car.y > a.y + a.h * 0.55) {
    car.vy = 7;
    car.y = a.y + a.h;
    a.startle = 0.6;
    emit(race, "boing", car);
    return;
  }
  const d = Math.sqrt(d2) || 0.01;
  const nx = dx / d;
  const nz = dz / d;
  car.x = cx + nx * min;
  car.z = cz + nz * min;
  if (shielded) return;
  const [fx, fz] = forward(car);
  const into = -(fx * nx + fz * nz); // 1 = head on
  if (into > 0.15 && Math.abs(car.speed) > 3) {
    if (car.bumpCd <= 0) {
      emit(race, "bonk", car);
      car.bumpCd = 0.5;
      a.startle = 0.6;
    }
    car.speed *= 1 - 0.5 * into;
    car.latX += nx * (5 + 4 * into);
    car.latZ += nz * (5 + 4 * into);
    if (car.grounded && into > 0.5) {
      car.vy = 2.6;
      car.grounded = false;
    }
  } else {
    car.speed *= 0.97;
  }
}

function updatePlaces(race: Race): void {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return raceDistance(race, b) - raceDistance(race, a);
  });
  sorted.forEach((car, k) => (car.place = k + 1));
}

/** Computer drivers ease off when far ahead of every human and push when far behind. */
function cpuScale(race: Race, car: Car): number {
  if (car.player >= 0 && !car.finished) return 1;
  // Early cups have gentler computer drivers; the last cup's race flat out.
  let s = 0.86 + 0.09 * race.difficulty;
  if (!race.rubberBand) return s;
  const humans = race.cars.filter((c) => c.player >= 0 && !c.finished);
  if (humans.length === 0) return s;
  const mine = raceDistance(race, car);
  const best = Math.max(...humans.map((h) => raceDistance(race, h)));
  const gap = mine - best;
  if (gap > 120) s *= 0.9 - 0.06 * (1 - race.difficulty);
  else if (gap < -150) s *= 1.04;
  return s;
}

const TAKE: Record<SpurKind, (id: string) => number> = {
  shortcut: () => 0.5,
  highjump: (id) => (id === "fairy" ? 1 : id === "ladybug" ? 0.6 : 0),
  rough: (id) => (id === "monster" ? 1 : 0.12),
  water: (id) => (id === "hippo" ? 1 : 0.2),
  narrow: (id) => (id === "slug" ? 1 : 0.3),
};

/** The next sample along the route this computer driver has chosen at forks. */
export function routeNext(race: Race, car: Car, i: number): number {
  const t = race.track;
  const f = t.fork[i]!;
  if (f < 0) return t.next[i]!;
  const k = t.spurs.findIndex((sp) => sp.first === f);
  let c = car.ai.choices[k];
  if (!c || c.lap !== car.lap) {
    const sp = t.spurs[k]!;
    c = { lap: car.lap, take: race.rng() < TAKE[sp.kind](car.def.id) };
    car.ai.choices[k] = c;
  }
  return c.take ? f : t.next[i]!;
}

/** Something to hop over just ahead: an animal, a peel or slime in the car's path. */
function hazardAhead(race: Race, car: Car, dist: number): boolean {
  const [fx, fz] = forward(car);
  const hit = (x: number, z: number, r: number) => {
    const dx = x - car.x;
    const dz = z - car.z;
    const along = dx * fx + dz * fz;
    const side = Math.abs(dx * fz - dz * fx);
    return along > 2 && along < dist && side < r + 1;
  };
  for (const a of race.animals) if (Math.abs(a.y - car.y) < 3 && hit(a.x, a.z, a.r + a.half)) return true;
  for (const p of race.peels) if (p.owner !== car.index && hit(p.x, p.z, 0.8)) return true;
  for (const sl of race.slimes) if (sl.owner !== car.index && hit(sl.x, sl.z, 1)) return true;
  for (const st of race.stompers) if (hit(st.x, st.z, 3) && stomperHeight(race, st) < 2) return true;
  return false;
}

function ahead(race: Race, car: Car, steps: number): number {
  let j = car.idx;
  for (let s = 0; s < steps; s++) j = routeNext(race, car, j);
  return j;
}

/** A computer driver: follow a line around the track, boost before jumps, use powers when useful. */
export function cpuInput(race: Race, car: Car, dt: number): Input {
  const t = race.track;
  const ai = car.ai;
  ai.laneTimer -= dt;
  ai.jumpCd -= dt;
  ai.powerCd -= dt;
  if (ai.laneTimer <= 0) {
    ai.lane = (race.rng() - 0.5) * 0.8;
    ai.laneTimer = 2 + race.rng() * 3;
  }
  const look = Math.round(5 + Math.abs(car.speed) * 0.42);
  // Corners coming up, and how hard they are.
  let curv = 0;
  let iceAhead = false;
  let j = car.idx;
  let ti = car.idx;
  for (let k = 0; k < 44; k++) {
    if (k % 4 === 0) curv = Math.max(curv, Math.abs(t.curve[j]!));
    if (t.flags[j]! & FLAG_ICE && car.def.id !== "dragon") iceAhead = true;
    if (k === look) ti = j;
    j = routeNext(race, car, j);
  }
  if (look >= 44) ti = ahead(race, car, look);

  const runUp = (t.flags[car.idx]! & FLAG_BOOST) !== 0;
  let lane = runUp ? 0 : ai.lane * (curv > 0.035 ? 0.4 : 1);
  for (const r of race.animals) {
    const dx = r.x - car.x;
    const dz = r.z - car.z;
    if (dx * dx + dz * dz > 35 * 35 || Math.abs(r.y - car.y) > 3) continue;
    const ri = findLocal(t, r.x, r.y, r.z, car.idx, 0, 40);
    const d = t.prog[ri]! - car.prog;
    if (d < 0 || d > 38) continue;
    const ru = localAt(t, ri, r.x, r.z).u / (t.hw[ri]! - 1.6);
    if (Math.abs(lane - ru) < 0.55) lane = ru > 0 ? ru - 0.7 : ru + 0.7;
  }
  const u = lane * Math.max(0, t.hw[ti]! - 1.6);
  const tx = t.px[ti]! - t.tz[ti]! * u;
  const tz = t.pz[ti]! + t.tx[ti]! * u;
  const desired = Math.atan2(tx - car.x, tz - car.z);
  const diff = angleDiff(desired, car.yaw);
  const steer = clamp(-diff * 2.6, -1, 1);

  // Corner speed: as fast as this car's steering can turn (less on ice).
  const turn = car.tune.steerRate * (iceAhead ? 0.55 : 0.92);
  const cornerMax = curv > 0.001 ? turn / curv : Infinity;
  const target = Math.min(car.tune.maxSpeed * 1.6, cornerMax);
  let throttle = 1;
  if (car.speed > target + 3) throttle = -0.6;
  else if (car.speed > target) throttle = 0;
  if (Math.abs(diff) > 0.6 && car.speed > 20) throttle = -0.4;

  let boost = false;
  const flags = t.flags[car.idx]!;
  const lined = Math.abs(angleDiff(Math.atan2(t.tx[car.idx]!, t.tz[car.idx]!), car.moveYaw)) < 0.06 && Math.abs(localAt(t, car.idx, car.x, car.z).u) < 2;
  if (flags & FLAG_BOOST && car.boost > 0.25 && lined) boost = true;
  else if (car.speed * curv < turn * 0.35 && car.boost > 0.8 && Math.abs(diff) < 0.15 && !iceAhead) boost = true;
  if (!car.grounded && car.boost > 0.2 && flags & FLAG_GAP && lined) boost = true;
  if (car.speed * curv > turn * 0.6) boost = false;

  let jump = false;
  let power = false;
  if (flags & FLAG_JUMP && car.grounded) jump = true;
  const [fx, fz] = forward(car);
  const [rx, rz] = right(car);
  let near: Car | null = null;
  let nearD = Infinity;
  let behind: Car | null = null;
  for (const o of race.cars) {
    if (o === car || o.exploded > 0) continue;
    const dx = o.x - car.x;
    const dz = o.z - car.z;
    const along = dx * fx + dz * fz;
    const lat = dx * rx + dz * rz;
    if (Math.abs(o.y - car.y) > 3) continue;
    if (along > 0 && along < 10 && Math.abs(lat) < 3 && along < nearD) {
      near = o;
      nearD = along;
    }
    if (along < 0 && along > -12 && Math.abs(lat) < 4) behind = o;
  }
  if (near && ai.jumpCd <= 0 && car.grounded && !(flags & (FLAG_LIP | FLAG_BOOST))) {
    const dx = near.x - car.x;
    const dz = near.z - car.z;
    if (dx * dx + dz * dz < 25 && car.speed > near.speed + 2 && race.rng() < 0.3) jump = true;
    ai.jumpCd = 1.5;
  }
  const spot = (flags & FLAG_POWER) !== 0;
  if (ai.powerCd <= 0 && car.powerCd <= 0) {
    switch (car.def.power) {
      case "chomp":
      case "fire":
        if (near || (spot && car.def.power === "fire")) power = true;
        break;
      case "peel":
        if (behind) power = true;
        break;
      case "trail":
        if (behind || spot) power = true;
        break;
      case "hop":
        // Hop over what's just ahead in its lane, past a slow car, out of a squash or back from an edge.
        if (car.flat > 0 || car.spin > 0) power = true;
        else if (near && near.speed < car.speed - 4 && curv < 0.02) power = true;
        // Computer fleas don't always spot what's ahead in time.
        else if (race.rng() < 0.035 && hazardAhead(race, car, 11)) power = true;
        break;
      default:
        break;
    }
    if (power) ai.powerCd = 2 + race.rng() * 2;
  }
  // Glide over gaps and big drops, not over every bump.
  if (car.def.power === "glide" && !car.grounded && car.vy < 0) {
    // Over the gaps, where the wind under its wings carries it along faster.
    if (flags & FLAG_GAP) power = true;
  }
  // Don't steer off an open edge.
  const p = localAt(t, car.idx, car.x, car.z);
  const hw = t.hw[car.idx]!;
  const wallSide = p.u > 0 ? FLAG_WALL_R : FLAG_WALL_L;
  let s2 = steer;
  if (Math.abs(p.u) > hw - 2.2 && !(t.flags[car.idx]! & wallSide) && t.fork[car.idx]! < 0) {
    s2 = clamp(s2 + (p.u > 0 ? -0.8 : 0.8), -1, 1);
  }
  return { throttle, steer: s2, jump, boost, power };
}
