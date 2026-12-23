/**
 * The cars of Engines. Every car spends the same 15 points across its five
 * stats, so a car's power is what makes it different, never raw numbers.
 */
export type CarId =
  | "flea"
  | "ladybug"
  | "banana"
  | "slug"
  | "hippo"
  | "fairy"
  | "monster"
  | "trex"
  | "dragon";

export type PowerKind =
  | "hop" // flea: sideways hop
  | "glide" // ladybug: hold in the air to glide
  | "peel" // banana: drop a peel behind
  | "trail" // slug: slime trail that slows
  | "chomp" // hippo: pull back the car just ahead
  | "fire" // dragon: fire forces hit cars to boost
  | "passive";

export interface CarStats {
  speed: number;
  accel: number;
  steer: number;
  boost: number;
  jump: number;
}

export type Vowel = "oo" | "oh" | "ah" | "aw" | "uh" | "ee" | "er" | "mm";

/**
 * How a car's engine sounds: like a person doing a car noise in that
 * animal's voice. A voice-like buzz runs through vowel resonances that glide
 * from the idle vowel to the top-speed vowel as it revs ("brr-vroo-AAH"),
 * with a lip trill at idle and a soft motor hum underneath.
 */
export interface EngineVoice {
  /** Voice pitch at idle and at top speed, in Hz. */
  lo: number;
  hi: number;
  /** Vowel at idle, then at full revs. */
  vowels: [Vowel, Vowel];
  /** Lip-trill ("brrr") rate in Hz, and how strong it is at idle (0 to 1). */
  trill: number;
  trillDepth: number;
  /** Breathy air in the voice (0 to 1). */
  breath: number;
  /** The low motor hum under the voice (0 to 1). */
  hum: number;
  /** Vibrato depth (0 to 1) and rate in Hz. */
  vibrato: number;
  vibratoRate: number;
}

export interface CarDef {
  id: CarId;
  name: string;
  power: PowerKind;
  powerName: string;
  powerHelp: string;
  stats: CarStats;
  starter: boolean;
  /** The cup that unlocks this car (its "home turf"); empty for starters. */
  homeCup: string;
  colors: { body: number; accent: number; dark: number };
  engine: EngineVoice;
}

export const CARS: readonly CarDef[] = [
  {
    id: "flea",
    name: "Flea",
    power: "hop",
    powerName: "Hop",
    powerHelp: "Hop over animals, peels and slime, out of a squash, or back from the edge.",
    stats: { speed: 3, accel: 4, steer: 3, boost: 2, jump: 3 },
    starter: true,
    homeCup: "",
    colors: { body: 0x8a5a2b, accent: 0xd9a066, dark: 0x3b2412 },
    engine: { lo: 210, hi: 520, vowels: ["er", "ee"], trill: 32, trillDepth: 0.5, breath: 0.25, hum: 0.25, vibrato: 0.3, vibratoRate: 7 },
  },
  {
    id: "ladybug",
    name: "Ladybug",
    power: "glide",
    powerName: "Wing glide",
    powerHelp: "Hold power in the air to open wings and glide farther.",
    stats: { speed: 3, accel: 3, steer: 3, boost: 3, jump: 3 },
    starter: true,
    homeCup: "",
    colors: { body: 0xe0302a, accent: 0x111111, dark: 0x1a1a1a },
    engine: { lo: 150, hi: 330, vowels: ["mm", "oo"], trill: 26, trillDepth: 0.6, breath: 0.15, hum: 0.35, vibrato: 0.25, vibratoRate: 6 },
  },
  {
    id: "banana",
    name: "Banana",
    power: "peel",
    powerName: "Banana peel",
    powerHelp: "Drop a peel behind you. Whoever drives over it spins out.",
    stats: { speed: 3, accel: 3, steer: 4, boost: 3, jump: 2 },
    starter: true,
    homeCup: "",
    colors: { body: 0xf6d743, accent: 0x6b4f1d, dark: 0x3d2e10 },
    engine: { lo: 130, hi: 300, vowels: ["oo", "ah"], trill: 22, trillDepth: 0.55, breath: 0.15, hum: 0.4, vibrato: 0.2, vibratoRate: 5.5 },
  },
  {
    id: "slug",
    name: "Slug",
    power: "trail",
    powerName: "Slime trail",
    powerHelp: "Leave a slime trail for a few seconds. It slows cars that drive through it.",
    stats: { speed: 2, accel: 3, steer: 4, boost: 3, jump: 3 },
    starter: false,
    homeCup: "Garden Paths Cup",
    colors: { body: 0x7fbf3f, accent: 0xc8e86b, dark: 0x3f6b1f },
    engine: { lo: 85, hi: 170, vowels: ["oo", "oh"], trill: 9, trillDepth: 0.35, breath: 0.35, hum: 0.35, vibrato: 0.45, vibratoRate: 3 },
  },
  {
    id: "hippo",
    name: "Hippo",
    power: "chomp",
    powerName: "Chomp",
    powerHelp: "Chomp the car just ahead to pull it back.",
    stats: { speed: 4, accel: 2, steer: 3, boost: 3, jump: 3 },
    starter: false,
    homeCup: "Swamp River Cup",
    colors: { body: 0x8e7cc3, accent: 0xf2b8c6, dark: 0x4a3d73 },
    engine: { lo: 70, hi: 150, vowels: ["oh", "aw"], trill: 14, trillDepth: 0.5, breath: 0.2, hum: 0.6, vibrato: 0.2, vibratoRate: 4 },
  },
  {
    id: "fairy",
    name: "Fairy",
    power: "passive",
    powerName: "Extra jump",
    powerHelp: "Jumps much higher than anyone else.",
    stats: { speed: 3, accel: 3, steer: 3, boost: 2, jump: 4 },
    starter: false,
    homeCup: "Jungle Waterfalls Cup",
    colors: { body: 0xf7a8d8, accent: 0xbdf3ff, dark: 0x9b3f86 },
    engine: { lo: 300, hi: 720, vowels: ["oo", "ee"], trill: 0, trillDepth: 0, breath: 0.3, hum: 0.15, vibrato: 0.5, vibratoRate: 6.5 },
  },
  {
    id: "monster",
    name: "Monster Truck",
    power: "passive",
    powerName: "Big wheels",
    powerHelp: "Drives over slime and peels without slowing down.",
    stats: { speed: 3, accel: 3, steer: 2, boost: 3, jump: 4 },
    starter: false,
    homeCup: "Desert Canyon Cup",
    colors: { body: 0x2f7fd6, accent: 0xff8a1f, dark: 0x1c2b40 },
    engine: { lo: 60, hi: 130, vowels: ["uh", "ah"], trill: 18, trillDepth: 0.8, breath: 0.15, hum: 0.8, vibrato: 0.1, vibratoRate: 4 },
  },
  {
    id: "trex",
    name: "T-Rex",
    power: "passive",
    powerName: "Front squash",
    powerHelp: "Ram a car from behind or head on to squash it flat.",
    stats: { speed: 4, accel: 3, steer: 2, boost: 3, jump: 3 },
    starter: false,
    homeCup: "Volcano Badlands Cup",
    colors: { body: 0x3f8f4f, accent: 0xe8d28a, dark: 0x1f4a27 },
    engine: { lo: 75, hi: 165, vowels: ["aw", "ah"], trill: 11, trillDepth: 0.45, breath: 0.3, hum: 0.55, vibrato: 0.35, vibratoRate: 5 },
  },
  {
    id: "dragon",
    name: "Dragon",
    power: "fire",
    powerName: "Fire breath",
    powerHelp: "Breathe fire ahead. Cars you hit are forced to boost, even into a turn.",
    stats: { speed: 3, accel: 3, steer: 3, boost: 4, jump: 2 },
    starter: false,
    homeCup: "Icy Dragon Peak Cup",
    colors: { body: 0xc0392b, accent: 0xf5b041, dark: 0x5b1a14 },
    engine: { lo: 90, hi: 210, vowels: ["er", "ah"], trill: 28, trillDepth: 0.65, breath: 0.45, hum: 0.5, vibrato: 0.25, vibratoRate: 5.5 },
  },
];

export function hasActivePower(car: CarDef): boolean {
  return car.power !== "passive";
}

export function findCar(id: CarId): CarDef {
  const car = CARS.find((c) => c.id === id);
  if (!car) throw new Error(`Unknown car ${id}`);
  return car;
}

/** What the stats mean in the physics. */
export function carTuning(car: CarDef) {
  const s = car.stats;
  return {
    maxSpeed: 33.4 + s.speed * 1.6,
    accel: 9 + s.accel * 3.2,
    steerRate: 1.45 + s.steer * 0.22,
    boostMult: 1.25 + s.boost * 0.045,
    jumpV: (6.5 + s.jump * 1.3) * (car.id === "fairy" ? 1.45 : 1),
  };
}

export function statTotal(stats: CarStats): number {
  return stats.speed + stats.accel + stats.steer + stats.boost + stats.jump;
}
