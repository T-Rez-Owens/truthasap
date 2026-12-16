export const roster = [
  {
    id: "tinker",
    name: "Tinker",
    part: "Arch verse & high thirds",
    paint: 0,
    body: 0,
    wheels: 0,
    weight: 0,
    skill: 0.31,
    line: "I built my first arch upside down. Made a fine bowl.",
  },
  {
    id: "smelter",
    name: "Smelter",
    part: "Race verse & low harmony",
    paint: 2,
    body: 2,
    wheels: 1,
    weight: 2,
    skill: 0.46,
    line: "Feel that rumble? My wheels are cast from the old bell.",
  },
  {
    id: "lantern",
    name: "Lantern",
    part: "Chorus lead",
    paint: 3,
    body: 1,
    wheels: 2,
    weight: 1,
    skill: 0.6,
    line: "I light all seven arches. Count the flashes as you fly!",
  },
  {
    id: "gearbeard",
    name: "Gearbeard",
    part: "Derby call & countdown",
    paint: 1,
    body: 0,
    wheels: 1,
    weight: 2,
    skill: 0.73,
    line: "I wired the radar gate. Bet you can break my record.",
  },
  {
    id: "crystal",
    name: "Crystal",
    part: "High replies & octave",
    paint: 4,
    body: 1,
    wheels: 0,
    weight: 2,
    skill: 0.86,
    line: "One last run. Meet me under the arch when the echoes fade.",
  },
];
export type Car = { paint: number; body: number; wheels: number; weight: number };
export type Arch = { shape: number; stone: number; gem: number; span: number; rise: number; inlay: number[] };
export type Derby = {
  arch: Arch;
  car: Car;
  year: number;
  wins: string[];
  friends: string[];
  medals: number;
  lastArchWin: number;
  best: number;
  peak: number;
  starts: number;
};
const bounded = (x: unknown, max: number, initial = 0) =>
  typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= max ? x : initial;
export function readDerby(input: unknown): Derby {
  const d = (input ?? {}) as Partial<Derby>,
    a = d.arch,
    c = d.car;
  const ids = (arr: unknown) =>
    roster.filter((r) => Array.isArray(arr) && arr.includes(r.id)).map((r) => r.id);
  const wins = ids(d.wins);
  return {
    year: bounded(d.year, 99999) || 1,
    wins,
    friends: ids([...ids(d.friends), ...wins]),
    medals: bounded(d.medals, 99999),
    lastArchWin: bounded(d.lastArchWin, 99999),
    starts: bounded(d.starts, 9999999),
    best: bounded(d.best, 120000),
    peak: bounded(d.peak, 5000),
    arch: {
      shape: bounded(a?.shape, 2),
      stone: bounded(a?.stone, 2),
      gem: bounded(a?.gem, 3),
      span: bounded(a?.span, 4, 2),
      rise: bounded(a?.rise, 4, 2),
      inlay: Array.from({ length: 9 }, (_, i) => bounded(a?.inlay?.[i], 3, i % 2)),
    },
    car: {
      paint: bounded(c?.paint, 5, 5),
      body: bounded(c?.body, 2),
      wheels: bounded(c?.wheels, 2, 1),
      weight: bounded(c?.weight, 2, 1),
    },
  };
}
export function brief(year: number): Arch {
  return {
    shape: year % 3,
    stone: (year + 1) % 3,
    gem: year % 4,
    span: 1 + (year % 4),
    rise: 1 + ((year + 1) % 4),
    inlay: [1, 2, 1, 3, 0, 3, 1, 2, 1],
  };
}
export function judge(a: Arch, year: number) {
  const b = brief(year);
  const marks = [
    a.shape === b.shape,
    a.span >= b.span,
    a.rise >= b.rise,
    a.gem === b.gem,
    new Set(a.inlay).size >= 2 && a.inlay.every((v, i) => v === a.inlay[8 - i]),
  ];
  return { marks, score: marks.filter(Boolean).length * 20, won: marks.filter(Boolean).length >= 4 };
}
export function singers(d: Derby, found: string[]) {
  return roster.filter((r) => d.friends.includes(r.id) || found.includes(r.id));
}
export const distance = 160;
export const gates = [0, 48, 108];
export function specs(c: Car) {
  // Nose weight helps the launch. Rear ballast carries speed down the flat.
  return {
    launch: 6.4 - c.weight * 0.68 - c.wheels * 0.32 + (c.body === 0 ? 0.9 : 0),
    drag: 0.0052 - 0.00052 * c.weight - (c.body === 1 ? 0.001 : 0),
    roll: 1.16 - 0.26 * c.wheels - (c.body === 2 ? 0.34 : 0),
    window: 6 + (c.body === 2 ? 1.6 : 0) + (c.wheels === 1 ? 1 : 0),
  };
}
export function runner(car: Car) {
  return {
    spec: specs(car),
    x: 0,
    v: 0,
    time: 0,
    peak: 0,
    finish: 0,
    marks: [] as number[],
    split: [] as number[],
  };
}
export type Runner = ReturnType<typeof runner>;
export function tap(r: Runner, clock: number) {
  const i = r.marks.length;
  if (i >= 3 || r.finish) return;
  const diff = i === 0 ? clock : r.x - gates[i]!;
  const width = i === 0 ? 0.58 : r.spec.window;
  if (diff < -width || (i !== 0 && r.x < 1)) return;
  const q = Math.max(0, 1 - Math.abs(diff) / width);
  r.marks.push(q);
  r.v += q * (i === 0 ? 4.5 : 5.5);
}
export function step(r: Runner, dt: number, skill?: number) {
  if (r.finish) return;
  if (!r.time) {
    r.v += r.spec.launch;
    if (skill !== undefined) tap(r, (1 - skill) * 0.58);
  }
  const i = r.marks.length;
  if (i === 0 && r.time > 0.58) r.marks.push(0);
  if (i > 0 && i < 3) {
    const diff = r.x - gates[i]!;
    if (skill !== undefined && diff >= -(1 - skill) * r.spec.window) tap(r, r.time);
    else if (diff > r.spec.window) r.marks.push(0);
  }
  const slope = r.x < 43 ? 6.8 : r.x < 94 ? 3.4 : r.x < 130 ? 4.9 : 1;
  r.v = Math.max(1, r.v + dt * (slope - r.spec.roll - r.spec.drag * r.v * r.v));
  r.peak = Math.max(r.peak, r.v);
  r.x += r.v * dt;
  r.time += dt;
  if (r.x >= [48, 108, 160][r.split.length]!) r.split.push(r.v);
  if (r.x >= distance) r.finish = r.time - (r.x - distance) / r.v;
}
export function record(d: Derby, id: string, r: Runner, other: Runner) {
  if (!r.finish || !other.finish || !roster.some((a) => a.id === id)) return d;
  const best = Math.round(r.finish * 1000);
  return {
    ...d,
    starts: d.starts + 1,
    best: Math.min(d.best || Infinity, best),
    peak: Math.max(d.peak, Math.round(r.peak * 36)),
    wins: r.finish < other.finish && !d.wins.includes(id) ? [...d.wins, id] : d.wins,
    friends: d.friends.includes(id) ? d.friends : [...d.friends, id],
  };
}
