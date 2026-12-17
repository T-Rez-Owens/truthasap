import { ISLES, townPoint } from "./geography";
import { readJourney } from "./neighbours";
import { newPals, readPals, type Pals } from "./story-friends";
import {readDerby, type Derby} from "./derby";
import { newQuarries, parseQuarries, type Quarries } from "./quarry";
import { parsePicnic, type Picnic } from "./picnic";
import { parseProvision, type Provision } from "./provision";
import { visitedMask } from "./passages";
// Saving and loading so progress survives a page reload.

import { BALLOON_SPOTS, GEM_LADDER, type BalloonSpot } from "./palette";
import { CREATURE_KINDS, OLD_MOUNTAIN_KINDS } from "./creatures";
import { clampLevel, clampRank } from "./abilities";
import { chuteRank } from "./chute";
import { readStack, readPiles, type GemPile } from "./haul";
import { readUpgrades, truckCapacity, type Upgrades } from "./upgrades";
import { CAPACITY, restoreRelief, type Contour } from "./sandbox";
import { readMix, type EffectMix } from "./effects";
import { readHeat } from "./siege";
import { freshMeadow, readMeadow, type Meadow } from "./meadow";
import { readAtlas, type Atlas } from "./atlas";
import { readPaving, type Paving } from "./paving";
import { freshTraffic, type Traffic } from "./road-traffic";
import { readCircuits, roadColors, type Circuits } from "./circuits";
import { readExpansion, type Expansion } from "./expansion";
import { buildRoad } from "./roads";
import { newSlice, parseSlice, type SliceState } from "./slice";
import { copyBelts, parseBelts, type Belt } from "./belts";
import { normalizeClothes, readOutfit, type Outfit } from "./clothes";
import { BALLOON_COSTS, MAX_EMPTY_BALLOONS, MAX_RELEASED, MONSTER_KINDS, readBalloon, type BalloonItem } from "./monsters";
import {
  BUILDINGS,
  buildingSite,
  setBuildingSite,
  serviceSite,
  structureAt,
  type Building,
  type Pos,
  COLS,
  ROWS,
  LOG_LOAD,
  MACHINE_KINDS,
  ROUTES,
  baseTile,
  clampRoad,
  emptyKinds,
  inMap,
  isGemLevel,
  isMachineKind,
  isExcavator,
  machineCanEnter,
  makeMachine,
  maxCopies,
  newWorld,
  orderMachine,
  plotAt,
  protectedTile,
  regionAt,
  restoreTree,
  setLand,
  terrainAt,
  tileAtIndex,
  indexOfTile,
  type LandTile,
  type DigSpot,
  type MachineKind,
  type PlantedTree,
  type Plot,
  type PlotStage,
  type World,
} from "./world";

export interface SavedResident {
  id: number;
  kind: string;
  level: number;
  // A secret spy for Crabby Red Belly. The only sign is the sunglasses.
  spy?: boolean;
}

export interface SavedPitGem {
  level: number;
  x: number;
  y: number;
}

export interface SavedMachine {
  bucket?: number;
  gems: number[];
  id: number;
  kind: MachineKind;
  x: number;
  y: number;
  auto: boolean;
  cargo: Record<MachineKind, number>;
  logs: number;
  delivering?: boolean;
  destination?: { x: number; y: number };
}

// The map's state: everything except who is walking where right now.
interface SavedBuildingSite { island: number; kind: Building; site: Pos | null }

export interface SavedWorld {
  buildingSites?: SavedBuildingSite[];
  activeIsland?: number;
  opened?: number;
  harvested?: number;
  meadow: Meadow | null;
  upgrades: Upgrades;
  piles: GemPile[];
  pathWidth: number;
  paving?: Paving;
  traffic?: Omit<Traffic, "colors"> & { colors: [number, number][] };
  paths: number[];
  tracks: number[];
  belts: Belt[];
  plans: number;
  plots: Plot[];
  land: LandTile[];
  sculpt?: Contour[];
  trees: PlantedTree[];
  wood: number;
  rockCarrier: number | null;
  spots: DigSpot[];
  nextSpotId: number;
  shed: Record<MachineKind, number>;
  pieces: Record<MachineKind, number>;
  cart: { t: number; load: Record<MachineKind, number> } | null;
  printing: { kind: MachineKind; t: number } | null;
  machines: SavedMachine[];
  nextMachineId: number;
  roads: Record<"meadows" | "valley", number>;
  picnic: Picnic;
  provision: Provision;
}

export interface SaveData {
  derby: Derby;
  version: 2;
  atlas: Atlas;
  journey: ReturnType<typeof readJourney>;
  quarries: Quarries;
  circuits: Circuits;
  soilSpent: number[];
  expansion: Expansion;
  residents: SavedResident[];
  nextResidentId: number;
  found: string[];
  gemsToPlace: number[];
  pit: SavedPitGem[];
  wishStars: number;
  // When the save was written (ms since 1970), so the towns can catch up while you are away.
  savedAt: number;
  gemMerges: number;
  friendMerges: number;
  bestGem: number;
  basket: BalloonItem[];
  tied: Record<BalloonSpot, BalloonItem[]>;
  // Sparkles from the mine waiting to become balloons, and empty balloons ready to use.
  balloonParts: number;
  balloonRank: number;
  emptyBalloons: number;
  // How many times each kind of critter was released back into the mine.
  released: Record<string, number>;
  crabbyCaught: boolean;
  // Whether Crabby's origin story has played (it plays once, on reaching his floor).
  crabbyOriginSeen: boolean;
  // Sealed Trees' story friends beside Peka.
  pals: Pals;
  deepest: number;
  defenseWon: boolean;
  siegeHeat: number;
  clawWon: boolean;
  metal: number;
  sound: boolean;
  musicMode: "auto" | "jukebox";
  musicVolume: number;
  effectMix: EffectMix;
  tips: string[];
  // Whether the gem chute drops new gems in the pit by itself.
  autoDrop: boolean;
  chuteRank: number;
  chuteTarget: number;
  // Town ability ranks and special abilities, bought with wish stars.
  ranks: Record<BalloonSpot, number>;
  specials: BalloonSpot[];
  // Clothes unlocked per friend type and the outfit currently worn.
  clothes: Record<string, string[]>;
  wearing: Record<string, Outfit>;
  world: SavedWorld;
  // Sealed Trees: blueprints, Peka the Tinkerer, the robot mine's stock and the boat.
  slice: SliceState;
}

export const SAVE_KEY = "truthasap.fairy-garden-sealed-trees.v2";
// Saves from before the tile map, which still load.
export const OLD_SAVE_KEY = "truthasap.fairy-garden-sealed-trees.v1";

function contours(world: World): Contour[] {
  return Array.from(world.sculpt, ([index, level]) => ({ ...tileAtIndex(index), level }));
}

function savedBucket(kind: MachineKind, loads: unknown): { bucket?: number } {
  if (!isExcavator(kind)) return {};
  return { bucket: typeof loads === "number" && Number.isInteger(loads) ? Math.max(0, Math.min(CAPACITY, loads)) : 0 };
}

function saveTraffic(traffic: Traffic) {
  return { ...traffic, colors: [...traffic.colors] };
}

function readTraffic(value: unknown, paths: Set<number>): Traffic {
  const t = freshTraffic();
  if (!isRecord(value)) return t;
  if (value.mode === "strict" || value.mode === "free") t.mode = value.mode;
  t.protect = value.protect !== false;
  t.manual = value.manual === true;
  if (isGemLevel(value.color)) t.color = value.color;
  if (Array.isArray(value.colors)) {
    for (const pair of value.colors.slice(0, COLS * ROWS)) {
      if (!Array.isArray(pair) || !paths.has(pair[0]) || !isGemLevel(pair[1])) continue;
      t.colors.set(pair[0], pair[1]);
    }
  }
  return t;
}

const BUILDING_KINDS = Object.keys(BUILDINGS) as Building[];

function savedSites(world: World): SavedBuildingSite[] {
  const changes: SavedBuildingSite[] = [];
  for (let island = -1; island < ISLES.length; island++) {
    if (island >= 0 && !(world.opened & (1 << island))) continue;
    for (const kind of BUILDING_KINDS) {
      const site = buildingSite(world, kind, island);
      const original = townPoint(island, BUILDINGS[kind]);
      if (!site || site.x !== original.x || site.y !== original.y) changes.push({ island, kind, site });
    }
  }
  return changes;
}

// Validate as one layout so two buildings may trade plots, but a broken
// record can never overwrite another service or leave half a move behind.
function restoreBuildingSites(world: World, raw: unknown): void {
  if (!Array.isArray(raw) || !raw.length || raw.length > BUILDING_KINDS.length * (ISLES.length + 1)) return;
  const staged: World = {
    // Dig spots are restored from the save after terrain. Ignore the new
    // garden's starter spots on land a player may since have reclaimed.
    ...world, spots: [], structures: new Map(world.structures), land: new Map(world.land),
    plots: new Map(world.plots), trees: new Map(world.trees), sculpt: new Map(world.sculpt),
  };
  const moves: SavedBuildingSite[] = [];
  for (const change of raw) {
    if (!isRecord(change)) return;
    const { island, site } = change;
    const kind = BUILDING_KINDS.find(k => k === change.kind);
    if (!kind || typeof island !== "number" || !setBuildingSite(staged, kind, null, island)) return;
    if (site === null) continue;
    if (!isRecord(site) || typeof site.x !== "number" || typeof site.y !== "number" || !inMap(site.x, site.y)) return;
    moves.push({ island, kind, site: { x: site.x, y: site.y } });
  }
  for (const { island, kind, site } of moves) {
    if (!setBuildingSite(staged, kind, site, island)) return;
  }
  world.structures = staged.structures;
  world.land = staged.land;
  world.plots = staged.plots;
}

export function saveWorld(world: World): SavedWorld {
  return {
    buildingSites: savedSites(world),
    meadow: readMeadow(world.meadow, world),
    activeIsland: world.activeIsland, opened: world.opened, harvested: world.harvested,
    upgrades: { ...world.upgrades },
    pathWidth: COLS,
    paths: [...world.paths],
    traffic: saveTraffic(world.traffic),
    paving: readPaving(world.paving, world),
    tracks: [...world.tracks],
    belts: copyBelts(world.belts),
    plans: world.plans,
    plots: [...world.plots.values()].map((plot) => ({ ...plot })),
    sculpt: contours(world),
    land: [...world.land.values()].map((tile) => ({ ...tile })),
    trees: [...world.trees.values()].map((tree) => ({ ...tree })),
    wood: world.wood,
    piles: world.piles.map(p => ({ ...p, gems: [...p.gems] })),
    rockCarrier: world.rockCarrier,
    spots: world.spots.map((spot) => ({ ...spot })),
    nextSpotId: world.nextSpotId,
    shed: { ...world.shed },
    pieces: { ...world.pieces },
    cart: world.cart ? { t: world.cart.t, load: { ...world.cart.load } } : null,
    printing: world.printing ? { ...world.printing } : null,
    machines: world.machines.map((machine) => ({
      id: machine.id,
      kind: machine.kind,
      // Save the tile actually reached. Reloading must not skip a crossing.
      x: Math.round(machine.x),
      y: Math.round(machine.y),
      ...(!machine.auto && machine.path.length ? { destination: machine.job
        ? { x: machine.job.tx, y: machine.job.ty } : { ...machine.path.at(-1)! } } : {}),
      auto: machine.auto,
      cargo: { ...machine.cargo },
      gems: [...machine.gems],
      logs: machine.logs,
      ...savedBucket(machine.kind, machine.bucket),
      ...(machine.logs && machine.job?.kind === "deliver" && machine.job.manual ? { delivering: true } : {}),
    })),
    nextMachineId: world.nextMachineId,
    roads: { ...world.roads },
    picnic: parsePicnic(world.picnic, world),
    provision: { ...world.provision },
  };
}

export function newSave(): SaveData {
  return {
    version: 2,
    atlas: readAtlas(undefined, true),
    journey: readJourney(),
    quarries: newQuarries(),
    circuits: readCircuits(),
    soilSpent: GEM_LADDER.map(() => 0),
    expansion: readExpansion(),
    residents: [
      { id: 1, kind: "bunny", level: 1 },
      { id: 2, kind: "piglet", level: 1 },
      { id: 3, kind: "tinker", level: 1 },
    ],
    nextResidentId: 4,
    found: ["bunny", "piglet", "tinker"],
    gemsToPlace: [6, 0, 0, 0, 0, 0, 0],
    pit: [],
    wishStars: 0,
    savedAt: 0,
    gemMerges: 0,
    friendMerges: 0,
    bestGem: 0,
    basket: [],
    tied: { mountain: [], emerald: [], muddy: [] },
    balloonParts: 0,
    balloonRank: 0,
    emptyBalloons: 3,
    released: {},
    crabbyCaught: false,
    crabbyOriginSeen: false,
    pals: newPals(),
    deepest: 0,
    derby: readDerby(null),
    defenseWon: false,
    siegeHeat: 0,
    clawWon: false,
    metal: 6,
    sound: true,
    musicMode: "auto",
    musicVolume: 0.55,
    effectMix: readMix(),
    tips: [],
    autoDrop: false,
    chuteRank: 0,
    chuteTarget: -1,
    ranks: { mountain: 1, emerald: 1, muddy: 1 },
    specials: [],
    clothes: {},
    wearing: {},
    world: saveWorld(newWorld(freshMeadow())),
    slice: newSlice(),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toNumber = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const toCount = (value: unknown): number => Math.max(0, Math.floor(toNumber(value, 0)));

const toStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const toBalloons = (value: unknown): BalloonItem[] =>
  Array.isArray(value)
    ? value.map(readBalloon).filter((item): item is BalloonItem => item !== null)
    : [];

const knownKind = (id: string): boolean => CREATURE_KINDS.some((kind) => kind.id === id);

// Friends from older saves: mountain animals become pewter dwarfs.
const newKindId = (id: string): string => OLD_MOUNTAIN_KINDS[id] ?? id;

const toKinds = (value: unknown, limit = 99): Record<MachineKind, number> => {
  const source = isRecord(value) ? value : {};
  const result = emptyKinds();
  for (const kind of MACHINE_KINDS) result[kind] = Math.min(limit, toCount(source[kind]));
  return result;
};

const STAGES: readonly PlotStage[] = ["wild", "tilled", "growing", "ripe"];

// Restore the island before crops, dig sites or machine positions are checked.
// Earlier v2 saves represented changes only as a list of cleared obstacles.
function restoreIsland(raw: Record<string, unknown>): World {
  const world = newWorld(readMeadow(raw.meadow));
  world.picnic.blankets = [];
  world.opened = toCount(raw.opened) & 31;
  const active = toNumber(raw.activeIsland, -1);
  world.activeIsland = Number.isInteger(active) && active >= 0 && active < 5 && (world.opened & (1 << active)) ? active : -1;
  world.harvested = toCount(raw.harvested) & world.opened;
  world.upgrades = readUpgrades(raw.upgrades);
  const formerSites: LandTile[] = [];
  if (Array.isArray(raw.land)) {
    for (const tile of raw.land) {
      if (!isRecord(tile)) continue;
      const x = toNumber(tile.x, NaN);
      const y = toNumber(tile.y, NaN);
      const { terrain, height } = tile;
      if (!inMap(x, y) || (height !== 0 && height !== 1)) continue;
      if (terrain !== "grass" && terrain !== "dirt" && terrain !== "mud" && terrain !== "field" && terrain !== "boulder" && terrain !== "rock") continue;
      if (baseTile(x, y).building) formerSites.push({ x, y, terrain, height });
      else if (!protectedTile(x, y, world)) setLand(world, { x, y, terrain, height });
    }
  } else {
    for (const item of toStrings(raw.cleared)) {
      const [x, y] = item.split(",").map(Number);
      if (x === undefined || y === undefined || !inMap(x, y)) continue;
      const base = baseTile(x, y).terrain;
      if (base !== "boulder" && base !== "bramble") continue;
      const region = regionAt(x, y);
      const terrain = region === "emerald" ? "field" : region === "muddy" ? "mud" : "dirt";
      setLand(world, { x, y, terrain, height: 0 });
    }
  }
  restoreBuildingSites(world, raw.buildingSites);
  for (const tile of formerSites) if (!protectedTile(tile.x, tile.y, world)) setLand(world, tile);
  if (world.meadow) world.meadow = readMeadow(raw.meadow, world);
  if (world.meadow) world.meadow.pit = world.meadow.pit.filter(p => world.land.get(indexOfTile(p.x, p.y))?.terrain === "mud");
  restoreRelief(world, raw.sculpt);
  const carrier = toCount(raw.rockCarrier);
  if (Array.isArray(raw.trees)) {
    for (const tree of raw.trees) {
      if (!isRecord(tree)) continue;
      restoreTree(world, {
        x: toNumber(tree.x, NaN),
        y: toNumber(tree.y, NaN),
        grow: Math.min(1, Math.max(0, toNumber(tree.grow, 0))),
      });
    }
  }
  world.rockCarrier = carrier > 0 ? carrier : null;
  for (const plot of world.plots.values()) {
    plot.stage = "wild";
    plot.grow = 0;
  }
  if (Array.isArray(raw.plots)) {
    for (const item of raw.plots) {
      if (!isRecord(item)) continue;
      const plot = plotAt(world, toNumber(item.x, NaN), toNumber(item.y, NaN));
      if (!plot) continue;
      plot.stage = STAGES.find((value) => value === item.stage) ?? "wild";
      plot.grow = Math.max(0, Math.min(1, toNumber(item.grow, 0)));
      plot.fed = item.fed === true;
      if (isGemLevel(item.soil)) plot.soil = item.soil;
    }
  }
  return world;
}

// Read the map's state, keeping what looks right and starting the rest fresh.
export function parseWorld(raw: unknown): SavedWorld {
  if (!isRecord(raw)) return saveWorld(newWorld());
  const island = restoreIsland(raw);
  const spots: DigSpot[] = (Array.isArray(raw.spots) ? raw.spots.filter(isRecord) : [])
    .map((item) => ({
      id: toCount(item.id),
      x: toNumber(item.x, NaN),
      y: toNumber(item.y, NaN),
      size: (item.size === 2 ? 2 : 1) as 1 | 2,
      dug: Math.max(0, Math.min(0.99, toNumber(item.dug, 0))),
    }))
    .filter((spot) => spot.id > 0 && terrainAt(island, spot.x, spot.y) === "mud" && !structureAt(island, spot.x, spot.y))
    .slice(0, 6);
  island.spots = spots;
  // Roads, rails and pigments share packed indices. Decode them against
  // their original grid before validating any tiles in this version.
  const width = raw.pathWidth ?? 32;
  const moved = new Map<number, number>();
  if (Array.isArray(raw.paths) && (width === 32 || width === 48 || width === COLS)) {
    const tracks = new Set(width !== 32 && Array.isArray(raw.tracks) ? raw.tracks : []);
    const offset = width === 32 ? 0 : (16 - width) / 2;
    for (const index of raw.paths) {
      if (!Number.isInteger(index) || index < 0 || index >= width * width) continue;
      const x = index % width + offset, y = Math.floor(index / width) + offset;
      const now = indexOfTile(x, y);
      buildRoad(island, x, y);
      if (!island.paths.has(now)) continue;
      moved.set(index, now);
      if (tracks.has(index)) island.tracks.add(now);
    }
  }
  const traffic = isRecord(raw.traffic) ? raw.traffic : {};
  const colors = width !== 32 && Array.isArray(traffic.colors) ? traffic.colors.filter(Array.isArray)
    .map(pair => [moved.get(pair[0]), pair[1]]) : [];
  const cartSource = isRecord(raw.cart) ? raw.cart : null;
  const printSource = isRecord(raw.printing) ? raw.printing : null;
  const machines: SavedMachine[] = (Array.isArray(raw.machines) ? raw.machines.filter(isRecord) : [])
    .filter((item) => isMachineKind(item.kind))
    .map((item) => ({
      id: toCount(item.id),
      kind: item.kind as MachineKind,
      ...savedBucket(item.kind as MachineKind, item.bucket),
      x: Math.round(toNumber(item.x, 5)),
      y: Math.round(toNumber(item.y, 4)),
      auto: item.auto !== false,
      ...(item.auto === false && isRecord(item.destination) && typeof item.destination.x === "number" &&
        typeof item.destination.y === "number" && inMap(item.destination.x, item.destination.y)
        ? { destination: { x: item.destination.x, y: item.destination.y } } : {}),
      cargo: toKinds(item.cargo),
      gems: item.kind === "truck" ? readStack(item.gems, truckCapacity(island)) : [],
      logs: item.kind === "logger" ? Math.min(LOG_LOAD, toCount(item.logs)) : 0,
      ...(item.kind === "logger" && item.delivering === true ? { delivering: true } : {}),
    }))
    .filter((machine) => machine.id > 0 && machineCanEnter(island, machine.x, machine.y))
    .slice(0, MACHINE_KINDS.reduce((n, kind) => n + maxCopies(kind, island), 0));
  const roadsSource = isRecord(raw.roads) ? raw.roads : {};
  const roads = { meadows: 0, valley: 0 };
  for (const route of ROUTES) roads[route] = clampRoad(toNumber(roadsSource[route], 0));
  return {
    meadow: island.meadow,
    buildingSites: savedSites(island),
    activeIsland: island.activeIsland, opened: island.opened, harvested: island.harvested,
    upgrades: island.upgrades,
    plots: [...island.plots.values()],
    pathWidth: COLS,
    paths: [...island.paths],
    traffic: saveTraffic(readTraffic({ ...traffic, colors }, island.paths)),
    paving: readPaving(raw.paving, island),
    tracks: [...island.tracks],
    belts: parseBelts(island, raw.belts),
    plans: toCount(raw.plans),
    sculpt: contours(island),
    land: [...island.land.values()],
    trees: [...island.trees.values()],
    wood: toCount(raw.wood),
    rockCarrier: island.rockCarrier,
    piles: readPiles(island, raw.piles),
    spots,
    nextSpotId: Math.max(toCount(raw.nextSpotId), ...spots.map((spot) => spot.id + 1), 1),
    shed: toKinds(raw.shed),
    pieces: toKinds(raw.pieces),
    cart: cartSource ? { t: Math.max(0, Math.min(0.999, toNumber(cartSource.t, 0))), load: toKinds(cartSource.load) } : null,
    printing:
      printSource && isMachineKind(printSource.kind)
        ? { kind: printSource.kind, t: Math.max(0, Math.min(0.999, toNumber(printSource.t, 0))) }
        : null,
    machines,
    nextMachineId: Math.max(toCount(raw.nextMachineId), ...machines.map((machine) => machine.id + 1), 1),
    roads,
    picnic: parsePicnic(raw.picnic, island),
    provision: parseProvision(raw.provision ?? { progress: raw.metalT }),
  };
}

// Turn a saved map back into a live one.
export function loadWorld(saved: SavedWorld): World {
  const world = newWorld(readMeadow(saved.meadow));
  world.picnic.blankets = [];
  world.opened = saved.opened ?? 0;
  world.activeIsland = saved.activeIsland ?? -1;
  world.harvested = saved.harvested ?? 0;
  world.upgrades = readUpgrades(saved.upgrades);
  for (const tile of saved.land) if (!baseTile(tile.x, tile.y).building) setLand(world, tile);
  restoreBuildingSites(world, saved.buildingSites);
  for (const tile of saved.land) {
    if (baseTile(tile.x, tile.y).building && !protectedTile(tile.x, tile.y, world)) setLand(world, tile);
  }
  if (world.meadow) world.meadow = readMeadow(saved.meadow, world);
  restoreRelief(world, saved.sculpt);
  for (const tree of saved.trees) restoreTree(world, tree);
  world.wood = saved.wood;
  world.plans = saved.plans;
  world.paths = new Set(saved.paths);
  world.traffic = readTraffic(saved.traffic, world.paths);
  world.paving = readPaving(saved.paving, world);
  world.tracks = new Set(saved.tracks?.filter(index => world.paths.has(index)));
  world.belts = copyBelts(saved.belts);
  for (const plot of saved.plots) {
    const target = plotAt(world, plot.x, plot.y);
    if (target) Object.assign(target, plot);
  }
  world.rockCarrier = saved.rockCarrier;
  world.piles = saved.piles.map(p => ({ ...p, gems: [...p.gems] }));
  world.spots = saved.spots.map((spot) => ({ ...spot }));
  world.nextSpotId = saved.nextSpotId;
  world.shed = { ...saved.shed };
  world.pieces = { ...saved.pieces };
  world.cart = saved.cart ? { t: saved.cart.t, load: { ...saved.cart.load } } : null;
  world.printing = saved.printing ? { ...saved.printing } : null;
  world.roads = { ...saved.roads };
  world.picnic = parsePicnic(saved.picnic, world);
  world.provision = parseProvision(saved.provision);
  world.machines = [];
  world.nextMachineId = 1;
  for (const item of saved.machines) {
    const machine = makeMachine(world, item.kind, item.x, item.y);
    machine.id = item.id;
    machine.auto = item.auto;
    machine.cargo = { ...item.cargo };
    machine.gems = [...item.gems];
    machine.logs = item.logs;
    Object.assign(machine, savedBucket(item.kind, item.bucket));
    if (item.delivering && machine.logs > 0 && !machine.auto) {
      const workshop = serviceSite(world, "workshop");
      orderMachine(world, machine, workshop.x, workshop.y, 0);
    } else if (item.destination && !machine.auto) {
      orderMachine(world, machine, item.destination.x, item.destination.y, 1);
    }
  }
  world.nextMachineId = saved.nextMachineId;
  return world;
}

// Read a save, keeping whatever parts look right and filling the rest with
// a fresh game. A broken save never stops the game from starting. Saves
// from before the tile map (version 1, and the original Fairy Garden) keep
// friends, gems, balloons, wish stars and metal, and start a fresh map.
export function parseSave(raw: string | null): SaveData {
  const fresh = newSave();
  if (!raw) return fresh;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!isRecord(data) || (data.version !== 1 && data.version !== 2)) return fresh;
  const old = data.version === 1;

  const residents = Array.isArray(data.residents)
    ? data.residents
        .filter(isRecord)
        .map((item) => ({
          id: toNumber(item.id, 0),
          kind: newKindId(String(item.kind ?? "")),
          level: clampLevel(toNumber(item.level, 1)),
          ...(item.spy === true ? { spy: true } : {}),
        }))
        .filter((item) => item.id > 0 && knownKind(item.kind))
    : fresh.residents;

  const gemsToPlace = GEM_LADDER.map((_, level) => {
    const counts = Array.isArray(data.gemsToPlace) ? data.gemsToPlace : [];
    return toCount(counts[level]);
  });

  const pitSource = Array.isArray(data.pit) ? data.pit.filter(isRecord) : [];
  const pitLevel = (item: Record<string, unknown>): number => Math.max(0, Math.min(GEM_LADDER.length - 1, Math.floor(toNumber(item.level, 0))));
  // Old saves had a smaller gem pit, so their pit gems go back in the tray.
  const pit = old ? [] : pitSource.map((item) => ({ level: pitLevel(item), x: toNumber(item.x, 100), y: toNumber(item.y, 0) }));
  if (old) for (const item of pitSource) gemsToPlace[pitLevel(item)] = (gemsToPlace[pitLevel(item)] ?? 0) + 1;

  const tiedSource = isRecord(data.tied) ? data.tied : {};
  const tied = { mountain: [], emerald: [], muddy: [] } as Record<BalloonSpot, BalloonItem[]>;
  for (const spot of BALLOON_SPOTS) tied[spot] = toBalloons(tiedSource[spot]);
  const releasedSource = isRecord(data.released) ? data.released : {};
  const released: Record<string, number> = {};
  for (const kind of MONSTER_KINDS) {
    const count = Math.min(MAX_RELEASED, toCount(releasedSource[kind.id]));
    if (count > 0) released[kind.id] = count;
  }

  const found = [...new Set(toStrings(data.found).map(newKindId).filter(knownKind))];

  const ranksSource = isRecord(data.ranks) ? data.ranks : {};
  const ranks = { mountain: 1, emerald: 1, muddy: 1 } as Record<BalloonSpot, number>;
  for (const spot of BALLOON_SPOTS) ranks[spot] = clampRank(toNumber(ranksSource[spot], 1));
  const specials = BALLOON_SPOTS.filter((spot) => toStrings(data.specials).includes(spot));

  const clothes: Record<string, string[]> = {};
  const wearing: Record<string, Outfit> = {};
  // Saves through v3.0.0 used a different key. Only write the current field.
  const clothesSource = isRecord(data.clothes) ? data.clothes : isRecord(data.skins) ? data.skins : {};
  const wearingSource = isRecord(data.wearing) ? data.wearing : {};
  for (const [oldId, rawOwned] of Object.entries(clothesSource)) {
    const id = newKindId(oldId);
    if (!knownKind(id)) continue;
    const owned = normalizeClothes([...(clothes[id] ?? []), ...toStrings(rawOwned)]);
    if (owned.length > 0) clothes[id] = owned;
  }
  for (const [oldId, worn] of Object.entries(wearingSource)) {
    const id = newKindId(oldId);
    if (!knownKind(id)) continue;
    const outfit = readOutfit(worn, clothes[id] ?? []);
    if (Object.keys(outfit).length > 0) wearing[id] = outfit;
  }

  const siegeHeat = readHeat(data.siegeHeat, data.defenseWon === true);
  const atlas = readAtlas(data.atlas, !old && isRecord(data.world) && !!data.world.meadow);
  const world = old ? saveWorld(newWorld()) : parseWorld(data.world);
  // A route is authoritative. A legacy return seeds its garden on first load.
  const opened = (world.opened ?? 0) & visitedMask(atlas);
  world.opened = opened;
  world.buildingSites = world.buildingSites?.filter(move => move.island < 0 || (opened & (1 << move.island)));
  world.harvested = (world.harvested ?? 0) & world.opened;
  if (!(world.opened & (1 << (world.activeIsland ?? -1)))) world.activeIsland = -1;
  const circuits = readCircuits(data.circuits);
  if (world.traffic) {
    const unlocked = new Set(roadColors(circuits));
    if (!unlocked.has(world.traffic.color)) world.traffic.color = -1;
    world.traffic.colors = world.traffic.colors.filter(([, color]) => unlocked.has(color));
    if (world.paving) {
      world.paving.plan = world.paving.plan.filter(p => unlocked.has(p.color));
      if (world.paving.job && !unlocked.has(world.paving.job.site.color)) delete world.paving.job;
    }
  }
  if (!residents.some((friend) => friend.id === world.rockCarrier && friend.kind === "unicorn")) world.rockCarrier = null;
  if (old) {
    // Roads paved before the tile map stay paved.
    const economy = isRecord(data.economy) ? data.economy : {};
    const roads = isRecord(economy.roads) ? economy.roads : {};
    world.roads = { meadows: clampRoad(toNumber(roads.meadows, 0)), valley: clampRoad(toNumber(roads.mountain, 0)) };
  }

  return {
    version: 2,
    atlas,
    journey: readJourney(data.journey),
    quarries: parseQuarries(data.quarries),
    circuits,
    soilSpent: GEM_LADDER.map((_, i) => Array.isArray(data.soilSpent) ? toCount(data.soilSpent[i]) : 0),
    expansion: readExpansion(data.expansion, world.buildingSites?.length ? loadWorld(world) : undefined),
    residents,
    nextResidentId: Math.max(toNumber(data.nextResidentId, 1), ...residents.map((resident) => resident.id + 1), 1),
    found: found.length > 0 ? found : fresh.found,
    gemsToPlace,
    pit,
    wishStars: toCount(data.wishStars),
    savedAt: Math.max(0, toNumber(data.savedAt, 0)),
    gemMerges: toCount(data.gemMerges),
    friendMerges: toCount(data.friendMerges),
    bestGem: Math.max(0, Math.min(GEM_LADDER.length - 1, toNumber(data.bestGem, 0))),
    basket: toBalloons(data.basket),
    tied,
    balloonParts: toCount(data.balloonParts),
    balloonRank: Math.min(BALLOON_COSTS.length, toCount(data.balloonRank)),
    emptyBalloons: Math.min(MAX_EMPTY_BALLOONS, Math.floor(toNumber(data.emptyBalloons, fresh.emptyBalloons))),
    released,
    crabbyCaught: data.crabbyCaught === true,
    derby: readDerby(data.derby),
    crabbyOriginSeen: data.crabbyOriginSeen === true,
    pals: readPals(data.pals),
    deepest: Math.max(0, toNumber(data.deepest, 0)),
    defenseWon: siegeHeat > 0,
    siegeHeat,
    clawWon: data.clawWon === true,
    metal: Math.max(0, toNumber(data.metal, old ? 0 : fresh.metal)) + (old ? fresh.metal : 0),
    sound: typeof data.sound === "boolean" ? data.sound : true,
    musicMode: data.musicMode === "jukebox" ? "jukebox" : "auto",
    musicVolume: Math.max(0, Math.min(1, toNumber(data.musicVolume, 0.55))),
    effectMix: readMix(data.effectMix),
    tips: old ? [] : toStrings(data.tips),
    autoDrop: typeof data.autoDrop === "boolean" ? data.autoDrop : !world.meadow,
    chuteRank: chuteRank(toNumber(data.chuteRank, 0)),
    chuteTarget: Math.max(-1, Math.min(GEM_LADDER.length, Math.floor(toNumber(data.chuteTarget, -1)))),
    ranks,
    specials,
    clothes,
    wearing,
    world,
    slice: parseSliceWithOldSparkles(data),
  };
}

// Saves from before the robot mine kept sparkles as balloon parts. Those
// sparkles move into the robot's stock the first time the save loads.
function parseSliceWithOldSparkles(data: Record<string, unknown>): SliceState {
  const slice = parseSlice(data.slice);
  if (!isRecord(data.slice)) slice.sparkles += toCount(data.balloonParts);
  return slice;
}

export function loadSave(): SaveData {
  try {
    const storage = globalThis.localStorage;
    const raw = storage?.getItem(SAVE_KEY) ?? storage?.getItem(OLD_SAVE_KEY) ?? null;
    return parseSave(raw);
  } catch {
    return newSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Saving is a nice-to-have; private browsing can block it.
  }
}

// Save text you can copy somewhere safe and paste back later, like a
// save code. It is the save as JSON, turned into letters and numbers.
const EXPORT_PREFIX = "FairyGardenSealedTrees2:";
// Sealed Trees 1.x codes, and codes from Fairy Garden Automation and the original game, load too.
const OLD_PREFIXES: readonly string[] = ["FairyGardenSealedTrees1:", "FairyGardenAutomation2:", "FairyGardenAutomation1:", "FairyGarden1:"];

export function exportSave(data: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return EXPORT_PREFIX + btoa(binary);
}

// Read save text from exportSave (or a plain JSON save). Returns null when
// the text is not a Fairy Garden Sealed Trees save, so a bad paste never wipes a game.
export function importSave(text: string): SaveData | null {
  const trimmed = text.trim();
  let json = trimmed;
  const prefix = [EXPORT_PREFIX, ...OLD_PREFIXES].find((candidate) => trimmed.startsWith(candidate));
  if (prefix) {
    try {
      const binary = atob(trimmed.slice(prefix.length).replace(/\s+/g, ""));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    } catch {
      return null;
    }
  }
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(data) || (data.version !== 1 && data.version !== 2) || !Array.isArray(data.residents)) return null;
  return parseSave(json);
}
