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

/** How a car's engine sounds: a muscle car rumble blended with its animal. */
export interface EngineVoice {
  /** Idle firing pitch in Hz; rises with speed. */
  base: number;
  /** How hard the idle lopes (0 to 1), like a big cam. */
  lope: number;
  /** Two vowel-like resonances in Hz that give the animal its "voice". */
  formants: [number, number];
  /** How much of the animal bellow is mixed over the motor (0 to 1). */
  bellow: number;
  /** Speed of the animal's warble in Hz. */
  warble: number;
  /** Rough growl added by distortion (0 to 1). */
  growl: number;
  /** Oscillator shape for the animal layer. */
  wave: OscillatorType;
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
    engine: { base: 62, lope: 0.25, formants: [900, 2400], bellow: 0.45, warble: 11, growl: 0.2, wave: "square" },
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
    engine: { base: 55, lope: 0.3, formants: [600, 1700], bellow: 0.5, warble: 22, growl: 0.15, wave: "sawtooth" },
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
    engine: { base: 58, lope: 0.35, formants: [500, 1100], bellow: 0.4, warble: 4, growl: 0.25, wave: "triangle" },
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
    engine: { base: 44, lope: 0.55, formants: [300, 800], bellow: 0.55, warble: 3, growl: 0.35, wave: "sine" },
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
    engine: { base: 38, lope: 0.6, formants: [250, 650], bellow: 0.7, warble: 2, growl: 0.45, wave: "sawtooth" },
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
    engine: { base: 70, lope: 0.15, formants: [1200, 3000], bellow: 0.45, warble: 7, growl: 0.05, wave: "triangle" },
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
    engine: { base: 34, lope: 0.75, formants: [350, 900], bellow: 0.3, warble: 1.5, growl: 0.6, wave: "sawtooth" },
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
    engine: { base: 36, lope: 0.65, formants: [400, 1000], bellow: 0.65, warble: 5, growl: 0.7, wave: "sawtooth" },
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
    engine: { base: 40, lope: 0.5, formants: [450, 1300], bellow: 0.6, warble: 6, growl: 0.55, wave: "sawtooth" },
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
