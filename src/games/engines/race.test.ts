import { describe, expect, it } from "vitest";

import { CARS, carTuning, statTotal } from "./cars";
import { NO_INPUT, type Input, createRace, flatten, stepRace } from "./race";
import { FLAG_GAP, buildTrack, findLanding } from "./track";
import { pebbleCreek } from "./tracks/pebble-creek";

const track = buildTrack(pebbleCreek);
const STEP = 1 / 60;

function cpuRace(seed: number, cars = CARS.slice(0, 6).map((c) => c.id)) {
  return createRace({ track, players: [], cpuCars: cars, seed, rubberBand: false });
}

function run(race: ReturnType<typeof cpuRace>, seconds: number, inputs: Input[] = []) {
  for (let s = 0; s < seconds * 60; s++) stepRace(race, inputs, STEP);
}

describe("cars", () => {
  it("gives every car the same 15-point stat budget", () => {
    for (const car of CARS) expect(statTotal(car.stats)).toBe(15);
  });

  it("has three starters: flea, ladybug and banana", () => {
    expect(CARS.filter((c) => c.starter).map((c) => c.id)).toEqual(["flea", "ladybug", "banana"]);
  });

  it("gives the fairy the biggest jump", () => {
    const best = Math.max(...CARS.map((c) => carTuning(c).jumpV));
    expect(carTuning(CARS.find((c) => c.id === "fairy")!).jumpV).toBe(best);
  });

  it("gives every car its own engine voice", () => {
    const voices = new Set(CARS.map((c) => JSON.stringify(c.engine)));
    expect(voices.size).toBe(CARS.length);
  });
});

describe("Pebble Creek Falls", () => {
  it("is a closed lap of about 1.2 km with two jumps", () => {
    expect(track.length).toBeGreaterThan(1100);
    expect(track.length).toBeLessThan(1400);
    let gaps = 0;
    for (let i = 0; i < track.n; i++) {
      if (track.flags[i]! & FLAG_GAP && !(track.flags[(i + track.n - 1) % track.n]! & FLAG_GAP)) gaps++;
    }
    expect(gaps).toBe(2);
  });

  it("jumps over the road you drive later: a lower road runs under the big jump", () => {
    let crossing = false;
    for (let i = 0; i < track.n; i++) {
      if (!(track.flags[i]! & FLAG_GAP)) continue;
      const below = findLanding(track, track.px[i]!, track.pz[i]!, track.py[i]! - 2, -100);
      if (below && track.py[i]! - below.y > 10) crossing = true;
    }
    expect(crossing).toBe(true);
  });
});

describe("a race of six computer drivers", () => {
  it("finishes all three laps for every car in a sensible time", () => {
    for (const seed of [1, 2, 3]) {
      const race = cpuRace(seed);
      let steps = 0;
      while (race.cars.some((c) => !c.finished) && steps < 60 * 240) {
        stepRace(race, [], STEP);
        steps++;
      }
      for (const car of race.cars) {
        expect(car.finished).toBe(true);
        expect(car.finishTime).toBeGreaterThan(70);
        expect(car.finishTime).toBeLessThan(200);
      }
      expect(race.finishOrder).toHaveLength(6);
    }
  });

  it("puts six cars on the grid, filling empty seats with computer drivers", () => {
    const race = createRace({ track, players: ["flea", "banana"], cpuCars: CARS.map((c) => c.id) });
    expect(race.cars).toHaveLength(6);
    expect(race.cars.filter((c) => c.player >= 0)).toHaveLength(2);
  });

  it("holds every car still during the countdown", () => {
    const race = cpuRace(4);
    const start = race.cars.map((c) => [c.x, c.z]);
    run(race, 3, [{ ...NO_INPUT, throttle: 1 }]);
    race.cars.forEach((c, k) => expect([c.x, c.z]).toEqual(start[k]));
  });
});

describe("squashing", () => {
  it("flattens a car that a rival lands on, whatever their sizes", () => {
    const race = createRace({ track, players: ["flea"], cpuCars: ["hippo"] });
    race.countdown = 0;
    const flea = race.cars.find((c) => c.def.id === "flea")!;
    const hippo = race.cars.find((c) => c.def.id === "hippo")!;
    // The little flea drops onto the big hippo.
    flea.x = hippo.x;
    flea.z = hippo.z;
    flea.y = hippo.y + 1;
    flea.grounded = false;
    flea.vy = -6;
    flea.speed = hippo.speed = 0;
    stepRace(race, [NO_INPUT], STEP);
    expect(hippo.flat).toBeGreaterThan(0);
    expect(race.events.some((e) => e.type === "squash")).toBe(true);
  });

  it("pops a flattened car back up after a couple of seconds", () => {
    const race = createRace({ track, players: ["ladybug"], cpuCars: [] });
    race.countdown = 0;
    const car = race.cars[0]!;
    flatten(race, car);
    run(race, 2.5, [NO_INPUT]);
    expect(car.flat).toBe(0);
  });
});

describe("collisions", () => {
  it("costs no speed when cars bump each other", () => {
    const race = createRace({ track, players: ["flea", "banana"], cpuCars: [] });
    race.countdown = 0;
    const [p, q] = race.cars;
    p!.speed = q!.speed = 30;
    q!.x = p!.x + 1.2;
    q!.z = p!.z;
    stepRace(race, [{ ...NO_INPUT, throttle: 1 }, { ...NO_INPUT, throttle: 1 }], STEP);
    expect(p!.speed).toBeGreaterThanOrEqual(29.9);
    expect(q!.speed).toBeGreaterThanOrEqual(29.9);
  });

  it("slows you down when you hit a wall", () => {
    const race = createRace({ track, players: ["banana"], cpuCars: [] });
    race.countdown = 0;
    const car = race.cars[0]!;
    // A walled corner: the outside of the loop after the big jump.
    let i = 0;
    while (!(track.flags[i]! & 4)) i++;
    i += 20;
    car.idx = i;
    car.y = track.py[i]!;
    const hw = track.hw[i]!;
    car.x = track.px[i]! - track.tz[i]! * (hw - 1.2);
    car.z = track.pz[i]! + track.tx[i]! * (hw - 1.2);
    car.yaw = Math.atan2(track.tx[i]!, track.tz[i]!) - 0.9; // pointing at the right-hand wall
    car.speed = 35;
    run(race, 0.3, [{ ...NO_INPUT, throttle: 1 }]);
    expect(car.speed).toBeLessThan(30);
    expect(car.exploded).toBe(0);
  });
});

describe("leaving the road", () => {
  it("explodes a car that drives off an open edge, then puts it back on the road", () => {
    const race = createRace({ track, players: ["flea"], cpuCars: [] });
    race.countdown = 0;
    const car = race.cars[0]!;
    let saw = false;
    // Put it on an open stretch (no walls) and steer hard left until it falls off.
    let i = 150;
    while (track.flags[i]! & 6 || track.flags[i + 30]! & 6) i++;
    car.idx = car.safeIdx = i;
    car.prog = i;
    car.x = track.px[i]!;
    car.z = track.pz[i]!;
    car.y = track.py[i]!;
    car.yaw = car.moveYaw = Math.atan2(track.tx[i]!, track.tz[i]!);
    car.lapMax = i / track.n;
    for (let s = 0; s < 60 * 8; s++) {
      stepRace(race, [{ ...NO_INPUT, throttle: 1, steer: -1 }], STEP);
      if (race.events.some((e) => e.type === "explode")) saw = true;
      if (saw && race.events.some((e) => e.type === "respawn")) break;
    }
    expect(saw).toBe(true);
    expect(car.grounded).toBe(true);
    expect(car.exploded).toBeLessThanOrEqual(0);
  });
});

describe("boost", () => {
  it("makes you faster but steer less", () => {
    const a = createRace({ track, players: ["ladybug"], cpuCars: [] });
    const b = createRace({ track, players: ["ladybug"], cpuCars: [] });
    for (const r of [a, b]) {
      r.countdown = 0;
      r.cars[0]!.speed = 30;
      r.cars[0]!.boost = 1;
    }
    const y0 = a.cars[0]!.yaw;
    stepRace(a, [{ ...NO_INPUT, throttle: 1, steer: 1 }], STEP);
    stepRace(b, [{ ...NO_INPUT, throttle: 1, steer: 1, boost: true }], STEP);
    expect(b.cars[0]!.boosting).toBe(true);
    expect(Math.abs(b.cars[0]!.yaw - y0)).toBeLessThan(Math.abs(a.cars[0]!.yaw - y0) * 0.6);
    run(b, 1, [{ ...NO_INPUT, throttle: 1, boost: true }]);
    expect(b.cars[0]!.speed).toBeGreaterThan(b.cars[0]!.tune.maxSpeed);
  });

  it("forces cars hit by dragon fire to boost", () => {
    const race = createRace({ track, players: ["dragon", "flea"], cpuCars: [] });
    race.countdown = 0;
    const d = race.cars.find((c) => c.player === 0);
    const f = race.cars.find((c) => c.player === 1);
    f!.x = d!.x + Math.sin(d!.yaw) * 6;
    f!.z = d!.z + Math.cos(d!.yaw) * 6;
    f!.y = d!.y;
    stepRace(race, [{ ...NO_INPUT, power: true }, NO_INPUT], STEP);
    expect(f!.forcedBoost).toBeGreaterThan(0);
  });
});
