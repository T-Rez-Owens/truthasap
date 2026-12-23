import { describe, expect, it } from "vitest";

import { CARS, carTuning, statTotal } from "./cars";
import { NO_INPUT, type Input, createRace, flatten, stepRace } from "./race";
import { FLAG_GAP, buildTrack, findLanding } from "./track";
import { groundAt, terrainOf } from "./terrain";
import { generateTrack } from "./tracks/gen";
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

describe("the land beside the road", () => {
  // A plain ring with no rails on its straights, in a dry biome.
  const ring = buildTrack(
    generateTrack({ id: "test-ring", name: "Test", theme: "desert", seed: 3, shape: "ring", size: 150, wobble: 0.05, hills: 0, width: 12 }),
  );
  const T = terrainOf(ring);
  const putOn = (race: ReturnType<typeof createRace>, i: number) => {
    const car = race.cars[0]!;
    car.idx = car.safeIdx = i;
    car.prog = ring.prog[i]!;
    car.x = ring.px[i]!;
    car.z = ring.pz[i]!;
    car.y = ring.py[i]!;
    car.yaw = car.moveYaw = Math.atan2(ring.tx[i]!, ring.tz[i]!);
    return car;
  };

  it("sits right under the road, so the road lies on the ground", () => {
    for (let i = 0; i < ring.n; i += 37) {
      if (ring.flags[i]! & FLAG_GAP) continue;
      expect(Math.abs(groundAt(T, ring.px[i]!, ring.pz[i]!) - ring.py[i]!)).toBeLessThan(1);
    }
  });

  it("can be driven on, slower than the road, and you can drive back onto the road", () => {
    const race = createRace({ track: ring, players: ["flea"], cpuCars: [] });
    race.countdown = 0;
    let i = 120;
    while (ring.flags[i]! & 6 || ring.flags[i + 40]! & 6) i++;
    const car = putOn(race, i);
    let off = false;
    let topOff = 0;
    for (let s = 0; s < 60 * 6; s++) {
      stepRace(race, [{ ...NO_INPUT, throttle: 1, steer: s < 40 ? -1 : 0 }], STEP);
      if (car.offroad) {
        off = true;
        topOff = Math.max(topOff, car.speed);
      }
    }
    expect(off).toBe(true);
    expect(topOff).toBeLessThan(car.tune.maxSpeed * 0.7);
    // Steer back towards the road.
    for (let s = 0; s < 60 * 6 && car.offroad; s++) stepRace(race, [{ ...NO_INPUT, throttle: 1, steer: 1 }], STEP);
    expect(car.offroad).toBe(false);
    expect(car.exploded).toBeLessThanOrEqual(0);
  });

  it("puts you back on the road after a splash in the creek, without an explosion", () => {
    const creekTrack = buildTrack(pebbleCreek);
    const CT = terrainOf(creekTrack);
    const spot = CT.creek[10]!;
    const race = createRace({ track: creekTrack, players: ["banana"], cpuCars: [] });
    race.countdown = 0;
    const car = race.cars[0]!;
    car.x = spot.x;
    car.z = spot.z;
    car.y = spot.y + 3;
    car.grounded = false;
    car.vy = 0;
    const types = new Set<string>();
    for (let s = 0; s < 120; s++) {
      stepRace(race, [NO_INPUT], STEP);
      for (const e of race.events) types.add(e.type);
    }
    expect(types.has("reset")).toBe(true);
    expect(types.has("explode")).toBe(false);
    expect(types.has("respawn")).toBe(true);
    expect(car.grounded && !car.offroad).toBe(true);
  });

  it("lets a hippo swim instead", () => {
    const creekTrack = buildTrack(pebbleCreek);
    const spot = terrainOf(creekTrack).creek[10]!;
    const race = createRace({ track: creekTrack, players: ["hippo"], cpuCars: [] });
    race.countdown = 0;
    const car = race.cars[0]!;
    car.x = spot.x;
    car.z = spot.z;
    car.y = spot.y + 3;
    car.grounded = false;
    for (let s = 0; s < 90; s++) stepRace(race, [NO_INPUT], STEP);
    expect(car.exploded).toBeLessThanOrEqual(0);
    expect(car.offroad).toBe(true);
    expect(Math.abs(car.y - spot.y)).toBeLessThan(1);
  });
});

describe("animals", () => {
  const withDeer = buildTrack(pebbleCreek);
  it("are solid: driving into one bumps you back and slows you, and it isn't hurt", () => {
    const race = createRace({ track: withDeer, players: ["banana"], cpuCars: [] });
    race.countdown = 0;
    const a = race.animals.find((x) => x.move === "rest")!;
    const car = race.cars[0]!;
    const i = a.i;
    // Line up behind it in its lane.
    car.x = a.x - withDeer.tx[i]! * 18;
    car.z = a.z - withDeer.tz[i]! * 18;
    car.y = a.y;
    car.idx = car.safeIdx = (i - 18 + withDeer.n) % withDeer.n;
    car.prog = withDeer.prog[car.idx]!;
    car.yaw = car.moveYaw = Math.atan2(withDeer.tx[i]!, withDeer.tz[i]!);
    car.speed = 25;
    let bonk = false;
    for (let s = 0; s < 90 && !bonk; s++) {
      stepRace(race, [{ ...NO_INPUT, throttle: 1 }], STEP);
      if (race.events.some((e) => e.type === "bonk")) bonk = true;
    }
    expect(bonk).toBe(true);
    expect(car.speed).toBeLessThan(20);
    expect(race.animals).toHaveLength(withDeer.def.rocks.length);
  });

  it("cross the road from side to side", () => {
    const race = createRace({ track: withDeer, players: [], cpuCars: ["flea"] });
    const deer = race.animals.find((x) => x.move === "cross")!;
    const xs: number[] = [];
    for (let s = 0; s < 60 * 9; s += 30) {
      for (let k = 0; k < 30; k++) stepRace(race, [], STEP);
      xs.push(deer.x);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5);
  });

  it("can be cleared with the flea's hop", () => {
    const race = createRace({ track: withDeer, players: ["flea"], cpuCars: [] });
    race.countdown = 0;
    const a = race.animals.find((x) => x.move === "rest")!;
    const car = race.cars[0]!;
    const i = a.i;
    car.x = a.x - withDeer.tx[i]! * 9;
    car.z = a.z - withDeer.tz[i]! * 9;
    car.y = a.y;
    car.idx = car.safeIdx = (i - 9 + withDeer.n) % withDeer.n;
    car.prog = withDeer.prog[car.idx]!;
    car.yaw = car.moveYaw = Math.atan2(withDeer.tx[i]!, withDeer.tz[i]!);
    car.speed = 22;
    let bonk = false;
    for (let s = 0; s < 60; s++) {
      stepRace(race, [{ ...NO_INPUT, throttle: 1, power: s === 2 }], STEP);
      if (race.events.some((e) => e.type === "bonk")) bonk = true;
    }
    expect(bonk).toBe(false);
  });
});

describe("laps", () => {
  it("never takes a lap away when you back over the finish line, and counts it once when you cross again", () => {
    const race = createRace({ track, players: ["banana"], cpuCars: [], seed: 5, autoDrive: [true] });
    race.countdown = 0;
    const car = race.cars[0]!;
    // Drive on until lap 3.
    for (let s = 0; s < 60 * 400 && car.lap < 3; s++) stepRace(race, [NO_INPUT], STEP);
    expect(car.lap).toBe(3);
    // Back up over the line: 60 samples back, a step at a time.
    car.autoDrive = false;
    let laps: number[] = [];
    const start = car.idx;
    let i = start;
    for (let k = 0; k < 60; k++) {
      i = track.prev[i]!;
      car.x = track.px[i]!;
      car.z = track.pz[i]!;
      car.y = track.py[i]!;
      car.yaw = car.moveYaw = Math.atan2(-track.tx[i]!, -track.tz[i]!);
      car.speed = -5;
      stepRace(race, [{ ...NO_INPUT, throttle: -1 }], STEP);
      laps.push(car.lap);
    }
    expect(Math.min(...laps)).toBe(3);
    // Forward again over the line: still lap 3, not lap 4.
    car.speed = 0;
    car.autoDrive = true;
    laps = [];
    for (let s = 0; s < 60 * 6; s++) {
      stepRace(race, [NO_INPUT], STEP);
      laps.push(car.lap);
    }
    expect(Math.max(...laps)).toBe(3);
  });
});

describe("auto drive", () => {
  it("drives a player's car round the track with no steering or gas from them", () => {
    const race = createRace({ track, players: ["ladybug", "banana"], cpuCars: [], seed: 2, autoDrive: [true, false] });
    const dist = (c: (typeof race.cars)[number]) => c.lap * track.n + c.prog;
    const start = race.cars.map(dist);
    run(race, 90, [NO_INPUT, NO_INPUT]);
    const [auto, still] = race.cars;
    expect(dist(auto!) - start[0]!).toBeGreaterThan(track.n);
    expect(dist(still!) - start[1]!).toBeLessThan(track.n * 0.05);
  });

  it("can be switched on mid-race", () => {
    const race = createRace({ track, players: ["flea"], cpuCars: [], seed: 2 });
    run(race, 10, [NO_INPUT]);
    const car = race.cars[0]!;
    const before = car.lap * track.n + car.prog;
    car.autoDrive = true;
    run(race, 15, [NO_INPUT]);
    expect(car.lap * track.n + car.prog - before).toBeGreaterThan(150);
  });
});

describe("difficulty", () => {
  it("makes early computer drivers gentler than late ones", () => {
    const times = [0, 1].map((difficulty) => {
      const race = createRace({ track, players: [], cpuCars: ["banana"], seed: 4, rubberBand: false, difficulty });
      run(race, 40);
      return race.cars.reduce((s, c) => s + c.lap * track.n + c.prog, 0);
    });
    expect(times[0]!).toBeLessThan(times[1]!);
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
