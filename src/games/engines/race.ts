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
  FLAG_LIP,
  FLAG_WALL_L,
  FLAG_WALL_R,
  FLAG_WATERFALL,
  type Track,
  angleDiff,
  findLanding,
  findLocal,
  headingAt,
  localAt,
  wrapIndex,
} from "./track";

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
  speed: number;
  vy: number;
  latX: number;
  latZ: number;
  grounded: boolean;
  idx: number;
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
  slow: number;
  lap: number;
  lapMax: number;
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
  ai: { lane: number; laneTimer: number; jumpCd: number; powerCd: number };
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

export interface Rock {
  x: number;
  y: number;
  z: number;
  r: number;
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
  rocks: Rock[];
  stompers: Stomper[];
  events: RaceEvent[];
  finishOrder: number[];
  rng: () => number;
  rubberBand: boolean;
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
      speed: 0,
      vy: 0,
      latX: 0,
      latZ: 0,
      grounded: true,
      idx,
      safeIdx: idx,
      lastGroundY: track.py[idx]!,
      airTime: 0,
      boost: 0.35,
      boosting: false,
      forcedBoost: 0,
      flat: 0,
      spin: 0,
      exploded: 0,
      ghost: 0,
      slow: 0,
      lap: 0,
      lapMax: idx / track.n,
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
      ai: { lane: (rng() - 0.5) * 0.7, laneTimer: rng() * 3, jumpCd: 2, powerCd: 1 + rng() * 2 },
      lapTimes: [],
      lapStart: 0,
    };
  });

  const rocks: Rock[] = track.def.rocks.map((r) => {
    const i = nearest(track, r.at);
    return {
      x: track.px[i]! - track.tz[i]! * r.u,
      z: track.pz[i]! + track.tx[i]! * r.u,
      y: track.py[i]!,
      r: r.r,
    };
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
    rocks,
    stompers,
    events: [],
    finishOrder: [],
    rng,
    rubberBand: setup.rubberBand ?? true,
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
  return car.lap * race.track.n + car.idx;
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
  if (car.ghost > 0 || car.flat > 0 || car.exploded > 0) return;
  car.flat = 2.2;
  car.speed *= 0.15;
  car.boosting = false;
  emit(race, "squash", car);
}

function explode(race: Race, car: Car): void {
  if (car.exploded > 0) return;
  emit(race, "explode", car);
  car.exploded = 1.6;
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
  car.speed = 10;
  car.vy = 0;
  car.latX = 0;
  car.latZ = 0;
  car.grounded = true;
  car.ghost = 1.6;
  car.exploded = 0;
  car.airTime = 0;
  emit(race, "respawn", car);
}

/** Track progress after a move; returns false if the move must count as a crash. */
function updateProgress(race: Race, car: Car, newIdx: number, landing: boolean): boolean {
  const n = race.track.n;
  let delta = newIdx - car.idx;
  let wrapped = 0;
  if (delta < -n / 2) {
    delta += n;
    wrapped = 1;
  } else if (delta > n / 2) {
    delta -= n;
    wrapped = -1;
  }
  if (landing && delta > n * 0.25) return false; // landed far ahead: wrong road
  if (wrapped === 1) {
    if (car.lapMax >= 0.6) {
      car.lap += 1;
      car.lapMax = newIdx / n;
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
  } else if (wrapped === -1) {
    car.lap -= 1;
    car.lapMax = newIdx / n;
  }
  const frac = newIdx / n;
  if (frac > car.lapMax && frac - car.lapMax < 0.25) car.lapMax = frac;
  car.idx = newIdx;
  return true;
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

  const inputs = race.cars.map((car) =>
    car.player >= 0 && !car.finished ? humanInputs[car.player] ?? NO_INPUT : cpuInput(race, car, dt),
  );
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
  if (powerPressed && car.powerCd <= 0 && car.flat <= 0 && car.spin <= 0) usePower(race, car, inp);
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
  const maxS = car.tune.maxSpeed * scale * (car.slow > 0 ? 0.6 : 1) * (car.boosting ? car.tune.boostMult : 1);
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
  const grip = clamp(Math.abs(car.speed) / 10, 0, 1) * (car.boosting ? 0.42 : 1) * (car.grounded ? 1 : 0.3);
  car.yaw -= car.tune.steerRate * steer * grip * Math.sign(car.speed || 1) * dt;

  // Jump
  if (jumpPressed && car.grounded && car.jumpCd <= 0 && car.flat <= 0) {
    car.vy = car.tune.jumpV;
    car.grounded = false;
    car.jumpCd = 0.35;
    emit(race, "jump", car);
  }

  // Move
  const [fx, fz] = forward(car);
  const decay = Math.exp(-4 * dt);
  car.latX *= decay;
  car.latZ *= decay;
  const oldY = car.y;
  car.x += (fx * car.speed + car.latX) * dt;
  car.z += (fz * car.speed + car.latZ) * dt;

  if (car.grounded) {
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
          car.grounded = false; // off the edge
          car.airTime = 0;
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
          if (!(t.flags[i]! & (FLAG_LIP | FLAG_GAP)) && Math.abs(p.u) < hw - 1.5) car.safeIdx = i;
          if (t.flags[i]! & FLAG_WATERFALL && !(t.flags[car.idx]! & FLAG_WATERFALL)) emit(race, "splash", car);
          updateProgress(race, car, i, false);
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
    }
    if (car.boosting) g *= 0.72;
    car.vy -= g * dt;
    const yNew = car.y + car.vy * dt;
    const landing = car.vy <= 0 ? findLanding(t, car.x, car.z, car.y, yNew) : null;
    if (landing) {
      car.y = landing.y;
      car.grounded = true;
      const hard = car.vy < -8;
      car.vy = surfaceVy(t, landing.i, car);
      if (!updateProgress(race, car, landing.i, true)) {
        explode(race, car);
        return;
      }
      if (car.airTime > 0.7) car.boost = Math.min(1, car.boost + 0.1);
      car.airTime = 0;
      car.glideTime = 0;
      car.lastGroundY = landing.y;
      if (hard) emit(race, "land", car);
    } else {
      car.y = yNew;
      const i = findLocal(t, car.x, car.y, car.z, car.idx, 4, 24);
      if (i !== car.idx && !(t.flags[i]! & FLAG_GAP)) {
        const p = localAt(t, i, car.x, car.z);
        // Follow progress through the air only while above the same road.
        if (Math.abs(p.u) < t.hw[i]! + 4 && car.y > p.y - 2) updateProgress(race, car, i, false);
      } else if (i !== car.idx) {
        updateProgress(race, car, i, false);
      }
      if (car.y < race.track.def.floorY + 0.8 || car.y < car.lastGroundY - 32) explode(race, car);
    }
  }
}

/** Vertical speed of a car driving along the road surface at sample i. */
function surfaceVy(t: Track, i: number, car: Car): number {
  const j = wrapIndex(t, i + 1);
  const slope = t.py[j]! - t.py[i]!; // samples are about a metre apart
  const [fx, fz] = forward(car);
  return slope * car.speed * (fx * t.tx[i]! + fz * t.tz[i]!);
}

function usePower(race: Race, car: Car, inp: Input): void {
  const [fx, fz] = forward(car);
  const [rx, rz] = right(car);
  switch (car.def.power) {
    case "hop": {
      let dir = Math.sign(inp.steer);
      if (dir === 0) {
        const p = localAt(race.track, car.idx, car.x, car.z);
        dir = p.u > 0 ? -1 : 1;
      }
      car.latX += rx * dir * 13;
      car.latZ += rz * dir * 13;
      if (car.grounded) {
        car.vy = 5.5;
        car.grounded = false;
      }
      car.powerCd = 2.2;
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
        target.speed *= 0.45;
        target.latX -= fx * 5;
        target.latZ -= fz * 5;
        car.speed += 3;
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
        continue;
      }
      if (B.def.id === "trex" && trexRam(B, A, -nx, -nz)) {
        flatten(race, A);
        continue;
      }
      // Bumps push cars apart but cost no speed.
      const push = (r - d) / 2;
      A.x -= nx * push;
      A.z -= nz * push;
      B.x += nx * push;
      B.z += nz * push;
      A.latX -= nx * 2.5;
      A.latZ -= nz * 2.5;
      B.latX += nx * 2.5;
      B.latZ += nz * 2.5;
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
  for (const p of race.peels) p.age += dt;
  for (const s of race.slimes) s.age += dt;
  race.peels = race.peels.filter((p) => p.age < 25);
  race.slimes = race.slimes.filter((s) => s.age < 10);
  for (const car of race.cars) {
    if (car.exploded > 0 || car.ghost > 0 || !car.grounded) continue;
    const immune = car.def.id === "monster";
    for (let k = race.peels.length - 1; k >= 0; k--) {
      const p = race.peels[k]!;
      if (p.owner === car.index && p.age < 1) continue;
      if ((p.x - car.x) ** 2 + (p.z - car.z) ** 2 < 1.6 && Math.abs(p.y - car.y) < 1.5) {
        race.peels.splice(k, 1);
        if (!immune) {
          car.spin = 0.9;
          car.speed *= 0.35;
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
    for (const r of race.rocks) {
      const dx = car.x - r.x;
      const dz = car.z - r.z;
      const min = r.r + CAR_RADIUS;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && Math.abs(car.y - r.y) < 2) {
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const nz = dz / d;
        car.x = r.x + nx * min;
        car.z = r.z + nz * min;
        const [fx, fz] = forward(car);
        const into = -(fx * nx + fz * nz); // 1 = head on
        if (into > 0.2 && Math.abs(car.speed) > 3) {
          if (Math.abs(car.speed) > 8) emit(race, "bonk", car);
          car.speed *= 1 - 0.55 * into;
          car.latX += nx * 4;
          car.latZ += nz * 4;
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
  let s = 0.95;
  if (!race.rubberBand) return s;
  const humans = race.cars.filter((c) => c.player >= 0 && !c.finished);
  if (humans.length === 0) return s;
  const mine = raceDistance(race, car);
  const best = Math.max(...humans.map((h) => raceDistance(race, h)));
  const gap = mine - best;
  if (gap > 120) s *= 0.9;
  else if (gap < -150) s *= 1.04;
  return s;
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
  const ti = wrapIndex(t, car.idx + look);
  // Ease toward the middle in tight corners and on open (wall-free) edges.
  let curv = 0;
  for (let k = 0; k < 40; k += 4) curv = Math.max(curv, Math.abs(t.curve[wrapIndex(t, car.idx + k)]!));
  let lane = ai.lane * (curv > 0.035 ? 0.4 : 1);
  for (const r of race.rocks) {
    const dx = r.x - car.x;
    const dz = r.z - car.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 35 * 35 || Math.abs(r.y - car.y) > 3) continue;
    const ri = findLocal(t, r.x, r.y, r.z, car.idx, 0, 40);
    const ahead = ri - car.idx;
    if (ahead < 0 || ahead > 38) continue;
    const ru = localAt(t, ri, r.x, r.z).u / (t.hw[ri]! - 1.6);
    if (Math.abs(lane - ru) < 0.55) lane = ru > 0 ? ru - 0.7 : ru + 0.7;
  }
  const u = lane * (t.hw[ti]! - 1.6);
  const tx = t.px[ti]! - t.tz[ti]! * u;
  const tz = t.pz[ti]! + t.tx[ti]! * u;
  const desired = Math.atan2(tx - car.x, tz - car.z);
  const diff = angleDiff(desired, car.yaw);
  const steer = clamp(-diff * 2.6, -1, 1);

  // Slow for sharp corners ahead.
  const target = car.tune.maxSpeed * (1 - clamp((curv - 0.03) * 9, 0, 0.42));
  let throttle = 1;
  if (car.speed > target + 3) throttle = -0.6;
  else if (car.speed > target) throttle = 0;
  if (Math.abs(diff) > 0.6 && car.speed > 20) throttle = -0.4;

  let boost = false;
  const flags = t.flags[car.idx]!;
  if (flags & FLAG_BOOST && car.boost > 0.25) boost = true;
  else if (curv < 0.012 && car.boost > 0.8 && Math.abs(diff) < 0.15) boost = true;
  if (!car.grounded && car.boost > 0.2 && t.flags[car.idx]! & FLAG_GAP) boost = true;
  if (curv > 0.03) boost = false;

  // Jump onto a car just ahead, now and then.
  let jump = false;
  let power = false;
  const [fx, fz] = forward(car);
  const [rx, rz] = right(car);
  let ahead: Car | null = null;
  let aheadD = Infinity;
  let behind: Car | null = null;
  for (const o of race.cars) {
    if (o === car || o.exploded > 0) continue;
    const dx = o.x - car.x;
    const dz = o.z - car.z;
    const along = dx * fx + dz * fz;
    const lat = dx * rx + dz * rz;
    if (Math.abs(o.y - car.y) > 3) continue;
    if (along > 0 && along < 10 && Math.abs(lat) < 3 && along < aheadD) {
      ahead = o;
      aheadD = along;
    }
    if (along < 0 && along > -12 && Math.abs(lat) < 4) behind = o;
  }
  if (ahead && ai.jumpCd <= 0 && car.grounded && !(flags & (FLAG_LIP | FLAG_BOOST))) {
    const dx = ahead.x - car.x;
    const dz = ahead.z - car.z;
    if (dx * dx + dz * dz < 25 && car.speed > ahead.speed + 2 && race.rng() < 0.3) jump = true;
    ai.jumpCd = 1.5;
  }
  if (ai.powerCd <= 0 && car.powerCd <= 0) {
    switch (car.def.power) {
      case "chomp":
      case "fire":
        if (ahead) power = true;
        break;
      case "peel":
      case "trail":
        if (behind) power = true;
        break;
      case "hop":
        if (ahead && ahead.speed < car.speed - 4 && curv < 0.02) power = true;
        break;
      default:
        break;
    }
    if (power) ai.powerCd = 2 + race.rng() * 2;
  }
  if (car.def.power === "glide" && !car.grounded && car.vy < 0) power = true;
  // Don't steer off an open edge.
  const p = localAt(t, car.idx, car.x, car.z);
  const hw = t.hw[car.idx]!;
  const wallSide = p.u > 0 ? FLAG_WALL_R : FLAG_WALL_L;
  let s = steer;
  if (Math.abs(p.u) > hw - 2.2 && !(t.flags[car.idx]! & wallSide)) {
    s = clamp(s + (p.u > 0 ? -0.8 : 0.8), -1, 1);
  }
  return { throttle, steer: s, jump, boost, power };
}
