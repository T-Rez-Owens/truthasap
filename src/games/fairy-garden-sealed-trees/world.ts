import { newPicnic, blanketAt, type Picnic } from "./picnic";
import { newProvision, stepMiners, type Provision } from "./provision";
import { GRASS } from "./cargo";
// The tile map with all three towns, and the busy work that happens on it.
//
// Miners supply the pit, muddy animals work the soil and spies leave
// designs. Legacy deliveries can still finish at the printer.
// Construction vehicles clear new fields, scoop dig spots and haul pieces,
// and you can drive any machine yourself.
//
// Plain TypeScript with no drawing, so the rules can be tested.

import { mudFriend } from "./creatures";
import { ISLES, ORIGINS, STATIONS, buildableZone, growthReserve, isDarkOcean, landing, regionIndex, station, townPoint, transit, type Passenger } from "./geography";
import { atPit, summitLift, advanceMinute, collectMud, recordPeaches, rollMud, stepSplashes, type Meadow } from "./meadow";
import { stepTending } from "./tending";
import { STEP, facingFor, type Facing } from "./iso";
import { GEM_LADDER, type BalloonSpot } from "./palette";
import { TRAY_MAX } from "./economy";
import { BASE_FARM_LIMIT, readUpgrades, sunrootGrowthRate, tillWidth, type Upgrades } from "./upgrades";
import { construct } from "./construction";
import { truckStep, transferGems, stackHarvest, looseGems, needsBlueprintPickup, type GemPile } from "./haul";
import { machinePath, roadAt, tileSpeed, vehicleSpeed } from "./roads";
import { readPaving, type Paving } from "./paving";
import { canStep, freshTraffic, type Traffic } from "./road-traffic";
import { BELT_INTERVAL, advanceBelts, availableArm, beltReady, collectFreight, inReach, loadBelt, onBelt, type Belt } from "./belts";

// The original 16 × 16 towns keep their coordinates. Thirty-two tiles of sea
// surround them on every side. Only internal array indices are zero-based.
export const MIN_TILE = -72;
export const MAX_TILE = 87;
export const COLS = MAX_TILE - MIN_TILE + 1;
export const ROWS = COLS;

export function indexOfTile(x: number, y: number): number {
  return (y - MIN_TILE) * COLS + (x - MIN_TILE);
}

export function tileAtIndex(index: number): Pos {
  return { x: index % COLS + MIN_TILE, y: Math.floor(index / COLS) + MIN_TILE };
}

// The map, one row of tiles per line (y), one letter per tile (x).
// ^ high rock, r rock, . grass, m mud, ~ water, f field plot, o boulder,
// * bramble, = road, t tree. Buildings: M mine door, W 3D printer workshop,
// S blueprint shed, G machine garage, P gem pit, $ shop.
const MAP: readonly string[] = [
  "^^^^^rr...t.o*.t",
  "^^^^rrr.g.fff*..",
  "^^^Mrrr..*fff.o.",
  "^^rrrWr...o*o*..",
  "^rrrr=r..*g*o...",
  "rrrrr=====G.o*..",
  "rrrrr=r..*..o*.t",
  "....r=....o..*..",
  "t....=..........",
  "mmmm.=...P....t.",
  "mmmS==..........",
  "mm~mm..t...$....",
  "m~~mmm..........",
  "mmmmmm.t........",
  "mmm*mm......t...",
  "tmmmmt..........",
];

export type Terrain = "dirt" | "grass" | "mud" | "water" | "rock" | "peak" | "road" | "field" | "boulder" | "bramble" | "tree";
export type Building = "workshop" | "mine" | "shed" | "garage" | "pit" | "shop";
export type Region = BalloonSpot | "village";

export interface Pos {
  x: number;
  y: number;
}

export const BUILDING_NAMES: Record<Building, string> = {
  workshop: "3D printer workshop",
  mine: "Mine door",
  shed: "Mud pit",
  garage: "Machine garage",
  pit: "Gem pit",
  shop: "Fairy shop",
};

interface BaseTile {
  terrain: Terrain;
  height: number;
  building: Building | null;
}

function readTile(letter: string): BaseTile {
  switch (letter) {
    case "^":
      return { terrain: "peak", height: 2, building: null };
    case "r":
      return { terrain: "rock", height: 1, building: null };
    case "m":
      return { terrain: "mud", height: 0, building: null };
    case "~":
      return { terrain: "water", height: 0, building: null };
    case "f":
      return { terrain: "field", height: 0, building: null };
    case "o":
      return { terrain: "boulder", height: 0, building: null };
    case "*":
      return { terrain: "bramble", height: 0, building: null };
    case "=":
      return { terrain: "road", height: 0, building: null };
    case "t":
      return { terrain: "tree", height: 0, building: null };
    case "M":
      return { terrain: "rock", height: 1, building: "mine" };
    case "W":
      return { terrain: "rock", height: 1, building: "workshop" };
    case "S":
      return { terrain: "mud", height: 0, building: "shed" };
    case "G":
      return { terrain: "dirt", height: 0, building: "garage" };
    case "P":
      return { terrain: "dirt", height: 0, building: "pit" };
    case "$":
      return { terrain: "dirt", height: 0, building: "shop" };
    case "g":
      return { terrain: "grass", height: 0, building: null };
    default:
      return { terrain: "dirt", height: 0, building: null };
  }
}

const BASE: readonly BaseTile[] = Array.from({ length: COLS * ROWS }, (_, index) => {
  const { x, y } = tileAtIndex(index);
  // A pair of shoreline rocks outside the automatic dozer's territory.
  if ((x === 16 && y === 12) || (x === 9 && y === 16)) return readTile("o");
  return readTile(MAP[y]?.[x] ?? "~");
});

export function inMap(x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= MIN_TILE && y >= MIN_TILE && x <= MAX_TILE && y <= MAX_TILE;
}

export function baseTile(x: number, y: number): BaseTile {
  if (!inMap(x, y)) return { terrain: "water", height: 0, building: null };
  const id = indexOfTile(x, y);
  return TOWN_BRANCHES.get(id) ?? BASE[id]!;
}

export function regionAt(x: number, y: number): Region {
  if (x <= 6) return y <= 7 ? "mountain" : "muddy";
  if (x >= 8 && y <= 8) return "emerald";
  return "village";
}

function findBuilding(building: Building): Pos {
  const index = BASE.findIndex((tile) => tile.building === building);
  return tileAtIndex(index);
}

export const BUILDINGS: Record<Building, Pos> = {
  workshop: findBuilding("workshop"),
  mine: findBuilding("mine"),
  shed: findBuilding("shed"),
  garage: findBuilding("garage"),
  pit: findBuilding("pit"),
  shop: findBuilding("shop"),
};

// New gardens reserve these public squares. Older gardens may have
// player-built roads, fields or trees here, and keep the original rights.
export const TOWN_SQUARES = {
  defense: { x: 8, y: 3 },
  friends: { x: 7, y: 7 },
  music: { x: 3, y: 8 },
};

export const BALLOON_POSTS: Record<BalloonSpot, Pos> = {
  mountain: { x: 2, y: 6 },
  emerald: { x: 14, y: 7 },
  muddy: { x: 5, y: 13 },
};

// Default town terrain on each shore. Public squares stay fixed when buildings move.
const TOWN_BRANCHES = new Map<number, BaseTile>();
for (let i = 0; i < ISLES.length; i++) {
  for (const spot of [...Object.values(BUILDINGS), ...Object.values(TOWN_SQUARES), ...Object.values(BALLOON_POSTS)]) {
    const { x, y } = townPoint(i, spot);
    const original = BASE[indexOfTile(spot.x, spot.y)]!;
    TOWN_BRANCHES.set(indexOfTile(x, y), original.building ? original : readTile("."));
  }
}

const DEFAULT_STRUCTURES = new Map<number, Building>();
for (let island = -1; island < ISLES.length; island++) {
  for (const kind of Object.keys(BUILDINGS) as Building[]) {
    const { x, y } = townPoint(island, BUILDINGS[kind]);
    DEFAULT_STRUCTURES.set(indexOfTile(x, y), kind);
  }
}

export function structureAt(world: World, x: number, y: number): Building | null {
  if (!inMap(x, y)) return null;
  const kind = world.structures.get(indexOfTile(x, y));
  return kind && buildableZone(world, x, y) ? kind : null;
}

export function buildingSite(world: World, kind: Building, island = -1): Pos | null {
  const anchor = townPoint(island, BUILDINGS[kind]);
  if (world.structures.get(indexOfTile(anchor.x, anchor.y)) === kind) return { ...anchor };
  for (const [index, building] of world.structures) {
    if (building !== kind) continue;
    const p = tileAtIndex(index);
    if (regionIndex(p.x, p.y) === island) return p;
  }
  return null;
}

// A cleared building gives up its tile. Existing deliveries and town services
// still have a meeting point until the player places that building again.
export function serviceSite(world: World, kind: Building, island = -1): Pos {
  return buildingSite(world, kind, island) ?? { ...townPoint(island, BUILDINGS[kind]) };
}

function atService(world: World, kind: Building, x: number, y: number): boolean {
  const site = serviceSite(world, kind);
  return site.x === x && site.y === y;
}

// Both the map preview and commit check the same physical constraints.
export function buildingGround(world: World, { x, y }: Pos, island: number, kind?: Building): boolean {
  if (!inMap(x, y) || regionIndex(x, y) !== island || protectedTile(x, y, world)) return false;
  const id = indexOfTile(x, y);
  const terrain = terrainAt(world, x, y);
  const home = kind && townPoint(island, BUILDINGS[kind]);
  return (terrain === "dirt" || terrain === "grass") && heightAt(world, x, y) === 0 &&
    station(x, y) < 0 && !growthReserve(x, y) && !isMudPit(world, x, y) && !occupied(world, x, y) &&
    !world.paths.has(id) && !world.planned.has(id) && !world.sculpt.has(id) && !onBelt(world, x, y) &&
    !world.paving.plan.some(p => p.x === x && p.y === y) &&
    ((home?.x === x && home.y === y) || !ORIGINS.some(p => p.x === x && p.y === y));
}

export function setBuildingSite(world: World, kind: Building, site: Pos | null, island = -1): boolean {
  if (!Object.prototype.hasOwnProperty.call(BUILDINGS, kind) || !Number.isInteger(island) || island < -1 ||
      island >= ISLES.length || (island >= 0 && !(world.opened & (1 << island)))) return false;
  const from = buildingSite(world, kind, island);
  if (!from && !site) return false;
  const home = townPoint(island, BUILDINGS[kind]);
  if (site && !buildingGround(world, site, island, kind)) return false;
  if (from) {
    const id = indexOfTile(from.x, from.y);
    world.structures.delete(id);
    world.sculpt.delete(id);
    setLand(world, { ...from, terrain: "dirt", height: 0 });
  }
  if (site) {
    const { x, y } = site;
    const id = indexOfTile(x, y);
    world.structures.set(id, kind);
    setLand(world, { x, y, terrain: "dirt", height: 0 });
    if (home.x === x && home.y === y) world.land.delete(id);
  }
  if (island === -1) {
    const target = site ?? home;
    for (const machine of world.machines) {
      const job = machine.job;
      if (!job || !((kind === "shed" && job.kind === "load") ||
          (kind === "workshop" && (job.kind === "unload" || job.kind === "deliver")) ||
          (kind === "garage" && job.kind === "park"))) continue;
      machine.path = [];
      machine.job = null;
      delete machine.aboard;
      machine.x = Math.round(machine.x);
      machine.y = Math.round(machine.y);
      if (job.manual) orderMachine(world, machine, target.x, target.y, 0);
    }
  }
  return true;
}

export type Route = "meadows" | "valley";
export const ROUTES: readonly Route[] = ["meadows", "valley"];
export const ROUTE_NAMES: Record<Route, string> = {
  meadows: "Meadows road (shed to printer)",
  valley: "Valley road (printer to garage)",
};

// The tiles each road runs along, from one building to the other.
export const ROUTE_TILES: Record<Route, readonly Pos[]> = {
  meadows: [
    { x: 3, y: 10 },
    { x: 4, y: 10 },
    { x: 5, y: 10 },
    { x: 5, y: 9 },
    { x: 5, y: 8 },
    { x: 5, y: 7 },
    { x: 5, y: 6 },
    { x: 5, y: 5 },
    { x: 5, y: 4 },
    { x: 5, y: 3 },
  ],
  valley: [
    { x: 5, y: 3 },
    { x: 5, y: 4 },
    { x: 5, y: 5 },
    { x: 6, y: 5 },
    { x: 7, y: 5 },
    { x: 8, y: 5 },
    { x: 9, y: 5 },
    { x: 10, y: 5 },
  ],
};

export const MAX_ROAD = 4;
export const ROAD_NAMES: readonly string[] = ["Dirt path", "Gravel road", "Cobblestones", "Stone road", "Golden bricks"];
const ROAD_COSTS: readonly number[] = [4, 8, 14, 22];

export function clampRoad(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MAX_ROAD, Math.floor(level)));
}

// Metal bits for the next road level, or null when the road is golden already.
export function nextRoadCost(level: number): number | null {
  const current = clampRoad(level);
  if (current >= MAX_ROAD) return null;
  return ROAD_COSTS[current] ?? null;
}

const CART_SECONDS = 30;

export function cartSeconds(roadLevel: number): number {
  return CART_SECONDS / (1 + 0.5 * clampRoad(roadLevel));
}

// ---------- machines and their blueprints ----------

export type MachineKind = "tiller" | "spreader" | "harvester" | "dozer" | "digger" | "truck" | "unicorn" | "logger";

export interface Design {
  kind: MachineKind;
  name: string;
  // Construction vehicles: one of each, and more fun to drive.
  vehicle: boolean;
  pieces: number;
  metal: number;
  seconds: number;
  job: string;
  color: string;
}

// In the order their blueprints turn up in the mud.
export const DESIGNS: readonly Design[] = [
  { kind: "tiller", name: "Tumble Tiller", vehicle: false, pieces: 3, metal: 2, seconds: 12, color: "#ff9f6e", job: "tills wild plots so they can be planted" },
  { kind: "logger", name: "Pinecone Logging Truck", vehicle: true, pieces: 3, metal: 3, seconds: 10, color: "#ce6939", job: "brings 3 wood per tree to the workshop. Auto harvests planted trees. Send it to a scenery tree to log that one too" },
  { kind: "spreader", name: "Sprinkle Spreader", vehicle: false, pieces: 4, metal: 4, seconds: 18, color: "#6fc7ff", job: "plants gem seeds and feeds them, so crops grow twice as fast and give two better gems" },
  { kind: "harvester", name: "Grass Gobbler", vehicle: false, pieces: 4, metal: 5, seconds: 22, color: "#b48cff", job: "leaves piles with one extra grass per harvest. Collect them by hand or send the Dumpling Truck" },
  { kind: "dozer", name: "Bumble Dozer", vehicle: true, pieces: 5, metal: 8, seconds: 35, color: "#ffd23f", job: "pushes boulders and brambles away to make new field plots" },
  { kind: "digger", name: "Scoop Doodle", vehicle: true, pieces: 5, metal: 10, seconds: 40, color: "#ff8a3d", job: "scoops mined dirt from Mud Valley, recovering extra construction supplies" },
  { kind: "truck", name: "Dumpling Truck", vehicle: true, pieces: 6, metal: 12, seconds: 45, color: "#5fd69a", job: "hauls harvest piles from the garden to the gem pool on Auto" },
  { kind: "unicorn", name: "Unicorn Excavator", vehicle: true, pieces: 7, metal: 16, seconds: 55, color: "#f4e8ff", job: "excavates mud for building supplies and pushes boulders and brambles" },
];

export const MACHINE_KINDS: readonly MachineKind[] = DESIGNS.map((design) => design.kind);
export const MAX_FARM_MACHINES = BASE_FARM_LIMIT;

export function findDesign(kind: MachineKind): Design {
  return DESIGNS.find((design) => design.kind === kind) ?? (DESIGNS[0] as Design);
}

export function isMachineKind(value: unknown): value is MachineKind {
  return typeof value === "string" && (MACHINE_KINDS as readonly string[]).includes(value);
}

export function emptyKinds(): Record<MachineKind, number> {
  return { tiller: 0, spreader: 0, harvester: 0, dozer: 0, digger: 0, truck: 0, unicorn: 0, logger: 0 };
}

// ---------- state ----------

export type PlotStage = "wild" | "tilled" | "growing" | "ripe";

export function isGemLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < GEM_LADDER.length;
}

export interface Plot {
  x: number;
  y: number;
  stage: PlotStage;
  // How far a crop has grown, 0 to 1.
  grow: number;
  // Feeding raises yield. Colored soil fixes the color through every harvest.
  fed: boolean;
  soil?: number;
}

export interface DigSpot {
  id: number;
  x: number;
  y: number;
  // Big spots hold two pieces.
  size: 1 | 2;
  // How much of it has been dug, 0 to 1.
  dug: number;
}

export type JobKind = "till" | "plant" | "harvest" | "clear" | "dig" | "load" | "unload" | "park" | "log" | "deliver";

export interface Job {
  kind: JobKind;
  // The tile the job is done to.
  tx: number;
  ty: number;
  // Seconds of work done so far.
  done: number;
  manual: boolean;
}

export interface Machine extends Passenger {
  bucket?: number;
  gems: number[];
  id: number;
  kind: MachineKind;
  x: number;
  y: number;
  facing: Facing;
  // Tiles still to drive through, next one first.
  path: Pos[];
  job: Job | null;
  // Works on its own with a driver from the appropriate town.
  auto: boolean;
  // Blueprint pieces in the Dumpling Truck.
  cargo: Record<MachineKind, number>;
  logs: number;
  // Seconds since it last did any work, for the "needs a driver" note.
  idle: number;
  // The level of the friend driving it on Auto, 0 for none.
  driver: number;
}

export interface Walker extends Passenger {
  hauling?: boolean;
  project?: number;
  kind?: string;
  roll?: number;
  site?: Belt;
  // The friend's id, so the map and the friend list stay matched.
  id: number;
  home: BalloonSpot;
  level: number;
  x: number;
  y: number;
  facing: Facing;
  path: Pos[];
  // The dig spot this friend is digging or walking to.
  spot: number | null;
  wait: number;
  digging: boolean;
}

export type LandTool = "extend" | "field" | "dirt" | "mud" | "raise" | "lower";
export interface LandTile extends Pos {
  terrain: "dirt" | "grass" | "field" | "mud" | "boulder" | "rock";
  height: 0 | 1;
}

export interface World {
  activeIsland: number;
  opened: number;
  harvested: number;
  meadow: Meadow | null;
  // Loose soil moved by hand-driven excavators, relative to the terrace.
  sculpt: Map<number, number>;
  upgrades: Upgrades;
  piles: GemPile[];
  // Only changes to the original island are stored, indexed by tile.
  land: Map<number, LandTile>;
  structures: Map<number, Building>;
  // Only planted trees need growth records. Original trees live on the map.
  trees: Map<number, PlantedTree>;
  belts: Belt[];
  wood: number;
  plots: Map<number, Plot>;
  rockCarrier: number | null;
  spots: DigSpot[];
  nextSpotId: number;
  spotTimer: number;
  // Construction plans can replace metal when building roads and belts.
  plans: number;
  // Blueprint pieces waiting at the shed, and pieces that reached the printer.
  shed: Record<MachineKind, number>;
  pieces: Record<MachineKind, number>;
  cart: { t: number; load: Record<MachineKind, number> } | null;
  printing: { kind: MachineKind; t: number } | null;
  machines: Machine[];
  nextMachineId: number;
  roads: Record<Route, number>;
  // Player-built roads overlay the ground and inherit the highest road upgrade.
  paving: Paving;
  traffic: Traffic;
  planned: Set<number>;
  paths: Set<number>;
  /** Rails upgrade a player-built path and share its ground protection. */
  tracks: Set<number>;
  // Bits of metal the dwarfs have mined that are not a whole bit yet.
  picnic: Picnic;
  provision: Provision;
  walkers: Walker[];
}

// What friends in each town add up to.
export interface Crew {
  // Driver levels, strongest first in each town. One seat per friend.
  drivers: number[];
  excavators?: number[];
  // Sum of the pewter dwarfs' levels.
  dwarfs: number;
}

export interface Boosts {
  emerald: number;
  muddy: number;
  mountain: number;
  twinGems: boolean;
  luckyDigs: boolean;
  speedyPrinter: boolean;
}

export const NO_BOOSTS: Boosts = { emerald: 1, muddy: 1, mountain: 1, twinGems: false, luckyDigs: false, speedyPrinter: false };

export const MAX_SPOTS = 3;
const SPOT_SECONDS = 18;
const DIG_SECONDS = 14;
const GROW_SECONDS = 40;
export function cropSeconds(world: World, plot: Plot): number {
  return GROW_SECONDS / (sunrootGrowthRate(world.upgrades.sunroot) * (plot.fed ? 2 : 1) *
    (hasTurf(world, plot.x, plot.y) ? 1.25 : 1));
}
export const TREE_SECONDS = 30;
export const LOG_LOAD = 3;
// Seconds of dwarf work for one metal bit, for each dwarf level.

export const WORK_SECONDS: Record<JobKind, number> = {
  till: 3,
  plant: 3,
  harvest: 3,
  clear: 6,
  dig: 5,
  load: 1.5,
  unload: 1.5,
  log: 3,
  deliver: 1,
  park: 0,
};

// In new gardens the same three towns sit on a smaller shore. Only the
// contour changes, so building positions and the original saves stay valid.
const MEADOW_SHORE: readonly [number, number][] = [
  [0, 10], [0, 12], [0, 12], [0, 10], [0, 11], [0, 12], [0, 12], [2, 14],
  [2, 15], [1, 12], [1, 11], [1, 11], [2, 9], [2, 7], [3, 5], [4, 5],
];

function startingTerrain(meadow: Meadow | null, x: number, y: number): Terrain {
  const row = MEADOW_SHORE[y];
  if (meadow && (!row || x < row[0] || x > row[1])) return "water";
  return baseTile(x, y).terrain;
}

export function newWorld(meadow: Meadow | null = null): World {
  const plots = new Map<number, Plot>();
  for (let y = 0; y < MAP.length; y += 1) {
    for (let x = 0; x < MAP[y]!.length; x += 1) {
      if (startingTerrain(meadow, x, y) === "field") plots.set(indexOfTile(x, y), { x, y, stage: "wild", grow: 0, fed: false });
    }
  }
  // Two crops are already growing, so the first gems come quickly.
  for (const plot of [...plots.values()].slice(0, 2)) {
    plot.stage = "growing";
    plot.grow = 0.6;
  }
  const pieces = emptyKinds();

  return {
    meadow, activeIsland: -1, opened: 0, harvested: 0,
    upgrades: readUpgrades(),
    plots,
    piles: [],
    land: new Map(),
    structures: new Map(DEFAULT_STRUCTURES),
    sculpt: new Map(),
    trees: new Map(),
    belts: [],
    wood: 0,
    rockCarrier: null,
    spots: [
      { id: 1, x: 1, y: 10, size: 1, dug: 0 },
      { id: 2, x: 4, y: 13, size: 1, dug: 0 },
    ],
    nextSpotId: 3,
    spotTimer: SPOT_SECONDS,
    plans: 0,
    shed: emptyKinds(),
    pieces,
    cart: null,
    printing: null,
    machines: [],
    nextMachineId: 1,
    roads: { meadows: 0, valley: 0 },
    paving: readPaving(),
    traffic: freshTraffic(),
    planned: new Set(),
    paths: new Set(),
    tracks: new Set(),
    picnic: newPicnic(), provision: newProvision(),
    walkers: [],
  };
}

export function plotAt(world: World, x: number, y: number): Plot | undefined {
  return inMap(x, y) ? world.plots.get(indexOfTile(x, y)) : undefined;
}

export function spotAt(world: World, x: number, y: number): DigSpot | undefined {
  return world.spots.find((spot) => spot.x === x && spot.y === y);
}

export function machineAt(world: World, x: number, y: number): Machine | undefined {
  return world.machines.find((machine) => Math.round(machine.x) === x && Math.round(machine.y) === y);
}

// Shared by the live tools, machine clearing and save restoration. A field
// always has exactly one plot, including when its elevation changes.
export function setLand(world: World, tile: LandTile): void {
  const { x, y, terrain } = tile;
  if (!inMap(x, y) || !buildableZone(world, x, y)) return;
  const index = indexOfTile(x, y);
  coverage.delete(world);
  sites.delete(world);
  world.trees.delete(index);
  world.land.set(index, { ...tile });
  // Keep the excavated contour through terrace and soil changes. Field and
  // boulder surfaces cannot contain loose soil.
  if (terrain !== "grass" && terrain !== "dirt" && terrain !== "mud") world.sculpt.delete(index);
  if (terrain !== "field") world.plots.delete(index);
  else if (!world.plots.has(index)) world.plots.set(index, { x, y, stage: "wild", grow: 0, fed: false });
}

interface GemFields {
  count: number;
  arms: Belt[];
  byArm: Map<Belt, Plot[]>;
  covered: Set<Plot>;
  outside: Plot[];
}

// Wiring and land edits change reach. Growth, cooldown and cargo don't.
// Keep live Plot references in their original harvest order so overlapping
// arms retain the same priority while surveying only their own fields.
const coverage = new WeakMap<World, GemFields>();
export function gemFields(world: World): GemFields {
  const saved = coverage.get(world);
  if (saved && saved.count === world.plots.size) {
    let i = 0;
    for (const belt of world.belts) {
      if (belt.kind !== "gem" || !beltReady(belt)) continue;
      if (saved.arms[i++] !== belt) { i = -1; break; }
    }
    if (i === saved.arms.length) return saved;
  }
  const arms = world.belts.filter(b => b.kind === "gem" && beltReady(b));
  const byArm = new Map<Belt, Plot[]>();
  const covered = new Set<Plot>();
  for (const arm of arms) {
    const nearby: Plot[] = [];
    for (const plot of world.plots.values()) {
      if (!inReach(arm, plot)) continue;
      nearby.push(plot);
      covered.add(plot);
    }
    byArm.set(arm, nearby);
  }
  const outside = [...world.plots.values()].filter(p => !covered.has(p));
  const fields = { count: world.plots.size, arms, byArm, covered, outside };
  coverage.set(world, fields);
  return fields;
}

export function terrainAt(world: World, x: number, y: number): Terrain {
  if (!inMap(x, y)) return "water";
  if (world.trees.has(indexOfTile(x, y))) return "tree";
  const branch = TOWN_BRANCHES.get(indexOfTile(x, y));
  if (branch && (!branch.building || !world.land.has(indexOfTile(x, y)))) return buildableZone(world, x, y) ? branch.terrain : "water";
  if (landing(x, y) >= 0 && buildableZone(world, x, y)) return "dirt";
  return world.land.get(indexOfTile(x, y))?.terrain ?? startingTerrain(world.meadow, x, y);
}

export function heightAt(world: World, x: number, y: number): number {
  if (!inMap(x, y)) return 0;
  const base = world.land.get(indexOfTile(x, y)) ?? baseTile(x, y);
  return base.height + ((base.terrain === "rock" || base.terrain === "peak") ? summitLift(world.meadow, x, y) : 0);
}

export function isObstacle(world: World, x: number, y: number): boolean {
  const terrain = terrainAt(world, x, y);
  return terrain === "boulder" || terrain === "bramble";
}

// Machines drive on flat open ground. Friends can also climb the rocks.
export function machineCanEnter(world: World, x: number, y: number): boolean {
  if (!inMap(x, y)) return false;
  if (structureAt(world, x, y) || blanketAt(world, x, y)) return false;
  const terrain = terrainAt(world, x, y);
  return terrain === "dirt" || terrain === "grass" || terrain === "mud" || terrain === "road" || terrain === "field";
}

export function walkerCanEnter(world: World, x: number, y: number): boolean {
  if (!inMap(x, y)) return false;
  if (structureAt(world, x, y)) return false;
  const terrain = terrainAt(world, x, y);
  return terrain !== "water" && terrain !== "peak" && terrain !== "tree" && terrain !== "boulder" && terrain !== "bramble";
}

const NEIGHBORS: readonly Pos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function neighbors(x: number, y: number): Pos[] {
  return NEIGHBORS.map((step) => ({ x: x + step.x, y: y + step.y })).filter((pos) => inMap(pos.x, pos.y));
}

// The grid topology is fixed even as the player reclaims or paves land.
// Searches check current terrain and preserve the directional tie order.
export const NEIGHBOR_IDS: readonly (readonly number[])[] = BASE.map((_, i) => {
  const { x, y } = tileAtIndex(i);
  return neighbors(x, y).map(p => indexOfTile(p.x, p.y));
});

// A transport link is a travel edge, never a neighboring tile for
// plant growth, tools, laying individual belts or extending a coast.
// Its far endpoint is water until the vehicle completes its first trip.
export const NAV_IDS = NEIGHBOR_IDS.map((list, i) => {
  const { x, y } = tileAtIndex(i);
  const link = ISLES[station(x, y)] ?? STATIONS[landing(x, y)];
  return link ? [...list, indexOfTile(link.x, link.y)] : list;
});

// Scratch space is reused even when a goal starts another path search.
const searches: { previous: Int16Array; pending: Uint16Array }[] = [];

// Find the nearest tile you can reach where goal says yes, and the way there.
// The path leaves out the start tile. Returns null when there is none.
export function searchPath(
  from: Pos,
  canEnter: (x: number, y: number) => boolean,
  goal: (x: number, y: number) => boolean,
  maxSteps = COLS * ROWS,
): { path: Pos[]; end: Pos } | null {
  const sx = Math.round(from.x), sy = Math.round(from.y);
  if (!inMap(sx, sy)) return null;
  const start = indexOfTile(sx, sy);
  const state = searches.pop() ?? { previous: new Int16Array(COLS * ROWS).fill(-1), pending: new Uint16Array(COLS * ROWS) };
  const { previous, pending } = state;
  let head = 0, tail = 1;
  try {
    previous[start] = start;
    pending[0] = start;
    for (let steps = 0; steps <= maxSteps && head < tail; steps++) {
      const end = tail;
      while (head < end) {
        const id = pending[head++]!;
        const { x, y } = tileAtIndex(id);
        if (goal(x, y)) {
          const path: Pos[] = [];
          for (let at = id; at !== start; at = previous[at]!) {
            path.push(tileAtIndex(at));
          }
          return { path: path.reverse(), end: { x, y } };
        }
        for (const n of NAV_IDS[id]!) {
          if (previous[n] !== -1) continue;
          const next = tileAtIndex(n);
          if (!canEnter(next.x, next.y)) continue;
          previous[n] = id;
          pending[tail++] = n;
        }
      }
    }
    return null;
  } finally {
    for (let i = 0; i < tail; i++) previous[pending[i]!] = -1;
    searches.push(state);
  }
}

// Tiles a machine can reach within some steps, for showing where it can go.
export function reachable(world: World, from: Pos, steps: number, driving = false): Pos[] {
  const start = { x: Math.round(from.x), y: Math.round(from.y) };
  if (!inMap(start.x, start.y)) return [];
  const seen = new Set<number>([indexOfTile(start.x, start.y)]);
  const result: Pos[] = [];
  let frontier: Pos[] = [start];
  for (let step = 0; step < steps && frontier.length; step += 1) {
    const next: Pos[] = [];
    for (const pos of frontier) {
      for (const id of NAV_IDS[indexOfTile(pos.x, pos.y)]!) {
        const n = tileAtIndex(id);
        const k = indexOfTile(n.x, n.y);
        if (seen.has(k) || !(driving ? canStep(world, pos, n, true) : machineCanEnter(world, n.x, n.y))) continue;
        seen.add(k);
        result.push(n);
        next.push(n);
      }
    }
    frontier = next;
  }
  return result;
}

const adjacentTo = (x: number, y: number, target: Pos): boolean => Math.abs(x - target.x) + Math.abs(y - target.y) === 1;

// ---------- blueprint pieces ----------

// Pieces of each design found so far, wherever they are.
export function piecesFound(world: World, kind: MachineKind): number {
  // The first blueprint contains both the Tiller and the logging truck.
  if (kind === "logger") return piecesFound(world, "tiller");
  let total = world.pieces[kind] + world.shed[kind] + (world.cart?.load[kind] ?? 0);
  for (const machine of world.machines) total += machine.cargo[kind];
  for (const belt of world.belts) {
    for (const load of belt.loads) total += load.pieces?.[kind] ?? 0;
  }
  return total;
}

export function designFound(world: World, kind: MachineKind): boolean {
  if (kind === "logger") return designFound(world, "tiller");
  return world.pieces[kind] >= findDesign(kind).pieces;
}

export function nextDesign(world: World): Design | null {
  return DESIGNS.find(d => !designFound(world, d.kind) && piecesFound(world, d.kind) < d.pieces) ?? null;
}

export function ownedCount(world: World, kind: MachineKind): number {
  return world.machines.filter((machine) => machine.kind === kind).length + (world.printing?.kind === kind ? 1 : 0);
}

export function maxCopies(kind: MachineKind, world?: World): number {
  const extra = world?.upgrades.workshop ?? 0;
  if (!findDesign(kind).vehicle) return MAX_FARM_MACHINES + extra;
  return kind === "truck" ? 1 + extra : 1;
}

// Metal bits to print another copy: each copy you already have costs one more lot.
export function printCost(world: World, kind: MachineKind): number {
  return findDesign(kind).metal * (1 + world.machines.filter((machine) => machine.kind === kind).length);
}

export function printSeconds(kind: MachineKind, dwarfs: number, boosts: Boosts = NO_BOOSTS): number {
  if (dwarfs <= 0) return Number.POSITIVE_INFINITY;
  return (findDesign(kind).seconds / (1 + 0.5 * (dwarfs - 1)) / boosts.mountain) * (boosts.speedyPrinter ? 0.7 : 1);
}

export type PrintCheck = "blue" | "ok" | "notFound" | "busy" | "max" | "metal" | "noDwarfs";

export function canPrint(world: World, kind: MachineKind, metal: number, dwarfs: number): PrintCheck {
  if (world.meadow && !world.meadow.blue) return "blue";
  if (!designFound(world, kind)) return "notFound";
  if (world.printing) return "busy";
  if (ownedCount(world, kind) >= maxCopies(kind, world)) return "max";
  if (dwarfs <= 0) return "noDwarfs";
  if (metal < printCost(world, kind)) return "metal";
  return "ok";
}

// Start printing. Returns the metal bits it cost, or null when it can't start.
export function startPrint(world: World, kind: MachineKind, metal: number, dwarfs: number): number | null {
  if (canPrint(world, kind, metal, dwarfs) !== "ok") return null;
  const cost = printCost(world, kind);
  world.printing = { kind, t: 0 };
  return cost;
}

// ---------- events ----------

export type WorldEventKind =
  | "trample"
  | "splash"
  | "mud"
  | "wired"
  | "pile"
  | "pickup"
  | "log"
  | "deliver"
  | "till"
  | "plant"
  | "feed"
  | "harvest"
  | "clear"
  | "dig"
  | "spot"
  | "delivered"
  | "found"
  | "printed"
  | "metal"
  | "ripe"
  | "load"
  | "unload";

export interface WorldEvent {
  kind: WorldEventKind;
  x: number;
  y: number;
  // Gem colors from a harvest.
  gems?: number[];
  food?: number;
  helium?: number;
  // Blueprint pieces from a dig, and the design they belong to.
  pieces?: number;
  design?: MachineKind;
  // Metal bits found or mined.
  metal?: number;
  plans?: number;
  wood?: number;
  machine?: number;
  // A friend's id, when a friend did it.
  walker?: number;
}

// ---------- doing a job on a tile ----------

export function cropColor(plot: Plot): number {
  return isGemLevel(plot.soil) ? plot.soil : plot.fed ? 1 : 0;
}

// Emerald Valley follows cultivated ground. Keep the fixed town districts
// only for worker homes, legacy map features and wandering.
export function biomeAt(world: World, x: number, y: number): Region {
  const ground = terrainAt(world, x, y);
  if (ground === "grass" || ground === "tree" || ground === "field") return "emerald";
  if (ground === "mud") return "muddy";
  if (ground === "rock" || ground === "peak") return "mountain";
  return "village";
}

function hasTurf(world: World, x: number, y: number) {
  return terrainAt(world, x + 1, y) === "grass" || terrainAt(world, x - 1, y) === "grass" ||
    terrainAt(world, x, y + 1) === "grass" || terrainAt(world, x, y - 1) === "grass";
}

function sprout(world: World, plot: Plot) {
  if (hasTurf(world, plot.x, plot.y)) return;
  for (const { x, y } of neighbors(plot.x, plot.y)) {
    const key = indexOfTile(x, y);
    if (terrainAt(world, x, y) !== "dirt" || protectedTile(x, y, world) || station(x, y) >= 0 ||
        world.planned.has(key) || world.sculpt.has(key) || world.paths.has(key) || onBelt(world, x, y) ||
        world.paving.plan.some(r => r.x === x && r.y === y)) continue;
    setLand(world, { x, y, terrain: "grass", height: heightAt(world, x, y) ? 1 : 0 });
    return;
  }
}

export function grassYield(plot: Plot): number {
  return (plot.fed ? 2 : 1) + (plot.soil ?? 0);
}

function cutGrass(world: World, plot: Plot, extra: boolean, boosts: Boosts, random: () => number): number {
  if (plot.fed) sprout(world, plot);
  let count = grassYield(plot) + Number(extra);
  if (boosts.twinGems && random() < 0.2) count *= 2;
  plot.stage = world.upgrades.soil ? "tilled" : "wild";
  plot.grow = 0;
  plot.fed = false;
  const isle = regionIndex(plot.x, plot.y);
  if (isle >= 0) world.harvested |= 1 << isle;
  // Record once at harvest, even if a truck brings it to the pantry later.
  if (world.meadow) recordPeaches(world.meadow, count);
  return count;
}

export function isExcavator(kind: MachineKind): boolean {
  return kind === "digger" || kind === "unicorn";
}

export function driverHome(kind: MachineKind): "muddy" | "emerald" {
  return isExcavator(kind) ? "muddy" : "emerald";
}

// An excavator heads up the mountain once it carries this many pieces.
export const EXCAVATOR_LOAD = 3;

// Digging recovers construction supplies. Designs only come from footprints.
function digSpot(world: World, spot: DigSpot, extra: number, boosts: Boosts, events: WorldEvent[], random: () => number, walker?: number): void {
  let count = spot.size + extra;
  if (boosts.luckyDigs && random() < 0.25) count += 1;
  if (world.meadow) count = Math.min(count, world.meadow.dirt);
  if (!count) return;
  world.spots = world.spots.filter((item) => item.id !== spot.id);
  for (let i = 0; i < count; i++) {
    if (world.meadow && !collectMud(world, spot, events, walker)) break;
    world.plans++;
    events.push({ kind: "dig", x: spot.x, y: spot.y, plans: 1, metal: 1, walker });
  }
}

function acceptsCrop(kind: JobKind, plot: Plot | undefined, room: number): boolean {
  if (kind === "till") return plot?.stage === "wild";
  if (kind === "plant") return plot?.stage === "tilled" || (plot?.stage === "growing" && !plot.fed);
  return kind === "harvest" && plot?.stage === "ripe" && room > 0;
}

export function canDoJob(world: World, kind: JobKind, x: number, y: number, room: number): boolean {
  switch (kind) {
    case "clear":
      return isObstacle(world, x, y);
    case "dig":
      return (!world.meadow || world.meadow.dirt > 0) && spotAt(world, x, y) !== undefined;
    default:
      return acceptsCrop(kind, plotAt(world, x, y), room);
  }
}

// Fold the blades at field edges. Prefer the longer contiguous strip through
// this tile, centering the machine when both sides have room.
function tillStrip(world: World, machine: Machine, origin: Plot): Plot[] {
  const width = tillWidth(world);
  let best = [origin];
  for (const dx of [1, 0]) {
    if (best.length === width) break;
    const strip = [origin];
    const open = new Set([-1, 1]);
    for (let i = 1; open.size && strip.length < width; i++) {
      for (const direction of open) {
        const offset = direction * i;
        const x = origin.x + dx * offset, y = origin.y + (1 - dx) * offset;
        const plot = plotAt(world, x, y);
        if (plot?.stage !== "wild" || claimed(world, machine, x, y)) open.delete(direction);
        else strip.push(plot);
        if (strip.length === width) break;
      }
    }
    if (strip.length > best.length) best = strip;
  }
  return best;
}

export function plant(plot: Plot, fed: boolean, events: WorldEvent[], machine?: number): void {
  const { x, y } = plot;
  if (plot.stage === "tilled") {
    plot.stage = "growing";
    plot.grow = 0;
    plot.fed = fed;
    events.push({ kind: "plant", x, y, machine });
  } else if (plot.stage === "growing" && !plot.fed && fed) {
    plot.fed = true;
    events.push({ kind: "feed", x, y, machine });
  }
}

// Finish a job: what each machine does to its tile.
function finishJob(world: World, machine: Machine | null, job: JobKind, x: number, y: number, boosts: Boosts, room: number, random: () => number): WorldEvent[] {
  const events: WorldEvent[] = [];
  const id = machine ? { machine: machine.id } : {};
  const plot = plotAt(world, x, y);
  switch (job) {
    case "log":
      if (machine?.kind === "logger" && machine.logs === 0 && removeTree(world, x, y) === null) {
        machine.logs = LOG_LOAD;
        events.push({ kind: "log", x, y, wood: machine.logs, ...id });
      }
      break;
    case "deliver":
      if (machine?.kind === "logger" && machine.logs > 0 && atService(world, "workshop", x, y)) {
        world.wood += machine.logs;
        events.push({ kind: "deliver", x, y, wood: machine.logs, ...id });
        machine.logs = 0;
      }
      break;
    case "till":
      if (plot?.stage === "wild") {
        for (const tile of machine ? tillStrip(world, machine, plot) : [plot]) {
          tile.stage = "tilled";
          events.push({ kind: "till", x: tile.x, y: tile.y, ...id });
        }
      }
      break;
    case "plant":
      if (plot) plant(plot, machine !== null, events, machine?.id);
      break;
    case "harvest":
      if (plot?.stage === "ripe") {
        const arm = machine && world.belts.find(b => b.kind === "gem" && availableArm(b) && inReach(b, plot));
        if (machine && !arm && looseGems(world) >= TRAY_MAX) break;
        const food = cutGrass(world, plot, machine?.kind === "harvester", boosts, random);
        if (!machine) {
          world.picnic.food += food;
          events.push({ kind: "harvest", x, y, food });
        } else {
          const gems = Array<number>(food).fill(GRASS);
          if (arm) loadBelt(arm, plot, { gems }, events);
          else if (stackHarvest(world, { kind: "harvest", x, y, gems, ...id })) events.push({ kind: "pile", x, y, ...id });
        }
      }
      break;
    case "clear":
      if (isObstacle(world, x, y)) {
        const region = regionAt(x, y);
        const terrain = region === "emerald" ? "field" : region === "muddy" ? "mud" : "dirt";
        setLand(world, { x, y, terrain, height: heightAt(world, x, y) === 1 ? 1 : 0 });
        events.push({ kind: "clear", x, y, ...id });
      }
      break;
    case "dig": {
      const spot = spotAt(world, x, y);
      if (spot) {
        const excavator = machine && isExcavator(machine.kind) ? machine : null;
        digSpot(world, spot, excavator ? 1 : 0, boosts, events, random);
      }
      break;
    }
    default:
      break;
  }
  return events;
}

// ---------- by hand ----------

export type HandResult = "till" | "plant" | "harvest" | "dig" | "full" | "none" | "growing";

// You can do the farm work yourself, one click at a time: till a wild plot,
// plant a tilled one, harvest a ripe one, or dig at a dig spot (three clicks).
export function handWork(world: World, x: number, y: number, room: number, boosts: Boosts = NO_BOOSTS, random: () => number = Math.random): { result: HandResult; events: WorldEvent[] } {
  if (terrainAt(world, x, y) === "grass" && !world.paths.has(indexOfTile(x, y)) && !onBelt(world, x, y)) {
    world.picnic.food += 2;
    if (world.meadow) recordPeaches(world.meadow, 2);
    setLand(world, { x, y, terrain: "dirt", height: heightAt(world, x, y) ? 1 : 0 });
    return { result: "harvest", events: [{ kind: "harvest", x, y, food: 2 }] };
  }
  const plot = plotAt(world, x, y);
  if (plot) {
    if (plot.stage === "wild") return { result: "till", events: finishJob(world, null, "till", x, y, boosts, room, random) };
    if (plot.stage === "tilled") return { result: "plant", events: finishJob(world, null, "plant", x, y, boosts, room, random) };
    if (plot.stage === "ripe") {
      return { result: "harvest", events: finishJob(world, null, "harvest", x, y, boosts, room, random) };
    }
    return { result: "growing", events: [] };
  }
  const spot = spotAt(world, x, y);
  if (spot) {
    spot.dug = Math.min(1, spot.dug + 0.34);
    const events: WorldEvent[] = [];
    if (spot.dug >= 1) digSpot(world, spot, 0, boosts, events, random);
    return { result: "dig", events };
  }
  return { result: "none", events: [] };
}

// ---------- manual landscaping ----------

export function facingTile(machine: Machine): Pos {
  const step = STEP[machine.facing];
  return { x: Math.round(machine.x) + step.dx, y: Math.round(machine.y) + step.dy };
}

// Keep one natural puddle usable even if a blueprint covers every spare tile.
export function isMudPit(world: World, x: number, y: number): boolean {
  return !!world.meadow && ((x === 2 && y === 9) || world.meadow.pit.some(p => p.x === x && p.y === y)) && terrainAt(world, x, y) === "mud";
}

export function protectedTile(x: number, y: number, world?: World, ignorePicnic = false): boolean {
  if (isDarkOcean(x, y) || landing(x, y) >= 0) return true;
  const branch = TOWN_BRANCHES.get(indexOfTile(x, y));
  if (branch && !branch.building) return true;
  if (world && structureAt(world, x, y)) return true;
  if (!ignorePicnic && world?.picnic && blanketAt(world, x, y)) return true;
  if (world && (!buildableZone(world, x, y) || world.land.get(indexOfTile(x, y))?.terrain === "rock")) return true;
  if (world?.meadow && Object.values(TOWN_SQUARES).some(p => p.x === x && p.y === y)) return true;
  const tile = baseTile(x, y);
  if (tile.building) return !world;
  return !inMap(x, y) || tile.terrain === "rock" ||
    tile.terrain === "peak" || tile.terrain === "road" || Object.values(BALLOON_POSTS).some((p) => p.x === x && p.y === y);
}

export function occupied(world: World, x: number, y: number, ignore?: Walker): boolean {
  if (world.piles.some(p => p.x === x && p.y === y)) return true;
  const onTile = (p: Pos): boolean => Math.round(p.x) === x && Math.round(p.y) === y;
  return !!spotAt(world, x, y) || world.walkers.some(w => w !== ignore && onTile(w)) || world.machines.some((m) =>
    onTile(m) || (m.job?.tx === x && m.job.ty === y));
}

// ---------- forestry ----------

export interface PlantedTree extends Pos {
  grow: number;
}

export function treeAt(world: World, x: number, y: number): number | null {
  if (terrainAt(world, x, y) !== "tree") return null;
  return world.trees.get(indexOfTile(x, y))?.grow ?? 1;
}

function openSoil(world: World, x: number, y: number): boolean {
  const terrain = terrainAt(world, x, y);
  return (terrain === "dirt" || terrain === "grass" || terrain === "mud") && !protectedTile(x, y, world) && !isMudPit(world, x, y) &&
    !world.paths.has(indexOfTile(x, y)) && !onBelt(world, x, y);
}

// Restore the original planting before loading dig spots and routes. Later
// landscaping may have changed the surrounding paths since the tree was planted.
export function restoreTree(world: World, tree: PlantedTree): void {
  if (!openSoil(world, tree.x, tree.y)) return;
  sites.delete(world);
  world.trees.set(indexOfTile(tree.x, tree.y), { ...tree });
}

export function canPlantTree(world: World, x: number, y: number): boolean {
  return terrainAt(world, x, y) !== "grass" && openSoil(world, x, y) && leavesPathsOpen(world, x, y);
}

export function plantTree(world: World, x: number, y: number): string | null {
  if (terrainAt(world, x, y) === "grass") return "Clip the grass for food before planting.";
  if (!canPlantTree(world, x, y)) return "Choose empty dirt or mud that leaves paths open.";
  sites.delete(world);
  world.trees.set(indexOfTile(x, y), { x, y, grow: 0 });
  return null;
}

function removeTree(world: World, x: number, y: number): string | null {
  const growth = treeAt(world, x, y);
  if (growth === null) return "Choose a tree to harvest.";
  if (growth < 1) return "Wait for the sapling to finish growing.";
  sites.delete(world);
  // Removing a planted tree reveals its original ground, including terraces.
  if (!world.trees.delete(indexOfTile(x, y))) {
    setLand(world, { x, y, terrain: regionAt(x, y) === "muddy" ? "mud" : "dirt", height: 0 });
  }
  return null;
}

export function cutTree(world: World, x: number, y: number): string | null {
  const error = removeTree(world, x, y);
  if (!error) world.wood += 1;
  return error;
}

function landProblem(world: World, machine: Machine, tool: LandTool, x: number, y: number): string | null {
  if (!inMap(x, y)) return "That's the edge of the sea.";
  if (!adjacentTo(x, y, machine)) return "Drive next to the tile you want to change.";
  if (machine.auto || !world.machines.includes(machine)) return "Drive a machine yourself to shape land.";
  if (machine.path.length || machine.job) return "Stop driving for a moment to use this tool.";
  if (isDarkOcean(x, y)) return "Dark ocean marks the edge of this island. Build a crossing to travel farther.";
  if (isMudPit(world, x, y)) return "Leave the mud pit for your piglets.";
  if (protectedTile(x, y, world)) return "Keep the buildings, roads, mountains and balloon posts safe.";
  if (world.paths.has(indexOfTile(x, y))) return "Remove your road before changing this tile.";
  if (onBelt(world, x, y)) return "Remove the belt before changing this tile.";
  if (tool === "field" && world.sculpt.has(indexOfTile(x, y))) return "Level the soil with your bucket before planting.";
  if (occupied(world, x, y)) return "That tile is busy. Try an empty one.";
  const terrain = terrainAt(world, x, y);
  if (terrain === "tree") return "Harvest the tree first.";
  if (terrain === "grass") return "Clip the grass for food first.";
  if (tool === "extend") return terrain === "water" ? null : "Choose water beside your machine to add land.";
  if (terrain === "water") return "Add land here first.";
  if (terrain === "boulder" || terrain === "bramble") return "Clear this obstacle first.";
  const plot = plotAt(world, x, y);
  if (plot && plot.stage !== "wild") return "Finish growing and harvest this crop first.";
  // A single step leaves the tile behind it visible and clickable.
  if (tool === "raise") return heightAt(world, x, y) === 0 ? null : "This terrace is already raised.";
  if (tool === "lower") return heightAt(world, x, y) === 1 ? null : "This tile is already at sea level.";
  return tool === terrain ? "That tile is already like that." : null;
}

export function canShapeLand(world: World, machine: Machine, tool: LandTool, x: number, y: number): boolean {
  return landProblem(world, machine, tool, x, y) === null;
}

// Keep the pond in Muddy Meadows out of automatic shore suggestions.
export function openSea(x: number, y: number): boolean {
  return inMap(x, y) && !isDarkOcean(x, y) && !MAP[y]?.[x] && baseTile(x, y).terrain === "water";
}

// This path is a hint only. The player still drives and adds every tile.
export function shoreRoute(world: World, machine: Machine): Pos[] | null {
  const shore = searchPath(machine, (x, y) => machineCanEnter(world, x, y),
    (x, y) => neighbors(x, y).some(p => openSea(p.x, p.y) && terrainAt(world, p.x, p.y) === "water" &&
      !protectedTile(p.x, p.y, world) && !occupied(world, p.x, p.y)));
  return shore?.path ?? null;
}

// These actions never enter the job queue or run during offline catch-up.
export function shapeLand(world: World, machine: Machine, tool: LandTool, x: number, y: number): string | null {
  const problem = landProblem(world, machine, tool, x, y);
  if (problem) return problem;
  const current = terrainAt(world, x, y);
  const height = heightAt(world, x, y) === 1 ? 1 : 0;
  if (tool === "raise" || tool === "lower") {
    if (current !== "grass" && current !== "dirt" && current !== "mud" && current !== "field") return "Choose an open tile.";
    setLand(world, { x, y, terrain: current, height: tool === "raise" ? 1 : 0 });
  } else {
    setLand(world, { x, y, terrain: tool === "extend" ? "dirt" : tool, height });
  }
  machine.facing = facingFor(x - machine.x, y - machine.y);
  return null;
}

// ---------- the Unicorn Foal's rock trick ----------

// A resident's kind is a creature. The similarly named Excavator uses a string
// and cannot act as the Foal.
type RockFriend = { id: number; kind: { id: string } };

export function canPickUpRock(world: World, friend: RockFriend, x: number, y: number): boolean {
  return friend.kind.id === "unicorn" && world.rockCarrier === null && terrainAt(world, x, y) === "boulder" &&
    !occupied(world, x, y);
}

// Never close off the only route onto a bridge or peninsula. If the passable
// neighbors still connect without this square then every old route can detour.
function blocksRoute(world: World, x: number, y: number): boolean {
  const around = neighbors(x, y).filter((p) => machineCanEnter(world, p.x, p.y));
  const start = around[0];
  if (!start || around.length < 2) return false;
  const remaining = new Set(around.map((p) => indexOfTile(p.x, p.y)));
  const enter = (tx: number, ty: number): boolean => (tx !== x || ty !== y) && machineCanEnter(world, tx, ty);
  const route = searchPath(start, enter, (tx, ty) => {
    remaining.delete(indexOfTile(tx, ty));
    return remaining.size === 0;
  });
  return !route;
}

export function leavesPathsOpen(world: World, x: number, y: number): boolean {
  if (occupied(world, x, y)) return false;
  const crosses = (p: Pos): boolean => p.x === x && p.y === y;
  return !world.walkers.some((w) => w.path.some(crosses)) && !world.machines.some((m) => m.path.some(crosses)) &&
    !blocksRoute(world, x, y);
}

export function canDropRock(world: World, friend: RockFriend, x: number, y: number): boolean {
  return friend.kind.id === "unicorn" && world.rockCarrier !== null && !protectedTile(x, y, world) && !isMudPit(world, x, y) &&
    terrainAt(world, x, y) === "dirt" && !world.sculpt.has(indexOfTile(x, y)) && !world.paths.has(indexOfTile(x, y)) &&
    !onBelt(world, x, y) && leavesPathsOpen(world, x, y);
}

export function moveRock(world: World, friend: RockFriend, x: number, y: number): string | null {
  if (friend.kind.id !== "unicorn") return "Pick a Unicorn Foal to lift a rock.";
  const lifting = world.rockCarrier === null;
  if (lifting && !canPickUpRock(world, friend, x, y)) return "Choose a boulder nobody is clearing.";
  if (!lifting && !canDropRock(world, friend, x, y)) return "Pick empty dirt that leaves paths open.";
  const height = heightAt(world, x, y) === 1 ? 1 : 0;
  setLand(world, { x, y, terrain: lifting ? "dirt" : "boulder", height });
  world.rockCarrier = lifting ? friend.id : null;
  return null;
}

// ---------- machines ----------

export function makeMachine(world: World, kind: MachineKind, x: number, y: number): Machine {
  const machine: Machine = {
    id: world.nextMachineId,
    ...(isExcavator(kind) ? { bucket: 0 } : {}),
    kind,
    x,
    y,
    facing: "se",
    path: [],
    job: null,
    auto: true,
    cargo: emptyKinds(),
    gems: [],
    logs: 0,
    idle: 0,
    driver: 0,
  };
  world.nextMachineId += 1;
  world.machines.push(machine);
  return machine;
}

// Where a machine stands to do its job: on the tile, or next to it.
function standsOn(job: JobKind): boolean {
  return job === "till" || job === "plant" || job === "harvest" || job === "dig";
}

const busySpots = (world: World, except: Machine | null): Set<number> => {
  const busy = new Set<number>();
  for (const walker of world.walkers) if (walker.spot !== null) busy.add(walker.spot);
  for (const machine of world.machines) {
    if (machine === except || !machine.job || machine.job.kind !== "dig") continue;
    const spot = spotAt(world, machine.job.tx, machine.job.ty);
    if (spot) busy.add(spot.id);
  }
  return busy;
};

// Another machine already has a job on this tile. Loading and unloading can share.
const claimed = (world: World, except: Machine, x: number, y: number): boolean =>
  world.machines.some(
    (machine) =>
      machine !== except && machine.job && machine.job.kind !== "load" && machine.job.kind !== "unload" && machine.job.tx === x && machine.job.ty === y,
  );

function cargoCount(machine: Machine): number {
  return MACHINE_KINDS.reduce((sum, kind) => sum + machine.cargo[kind], 0);
}

function shedCount(world: World): number {
  return MACHINE_KINDS.reduce((sum, kind) => sum + world.shed[kind], 0);
}

// Only original obstacles are candidates for Auto. Avoid scanning the whole
// expanded island every frame once the available work has run out.
const CLEARING_SITES = BASE.flatMap((tile, index) => {
  const { x, y } = tileAtIndex(index);
  return (tile.terrain === "boulder" || tile.terrain === "bramble") && regionAt(x, y) === "emerald" ? [{ x, y }] : [];
});

// A rock a friend placed for decoration stays put until moved by hand.
function autoClearable(world: World, x: number, y: number): boolean {
  return regionAt(x, y) === "emerald" && !world.land.has(indexOfTile(x, y)) && isObstacle(world, x, y);
}

// A loaded vehicle can stop as soon as its load is within arm's reach.
// Park while the inserter is busy. If the player removes that line before
// pickup the vehicle still owns the load and can choose a different route.
function dropoff(world: World, machine: Machine): { path: Pos[]; job: Job } | null {
  const workshop = serviceSite(world, "workshop");
  const arms = world.belts.filter(b => b.kind === "freight" && beltReady(b));
  const route = machinePath(world, machine, (x, y) =>
    adjacentTo(x, y, workshop) || arms.some(b => inReach(b, { x, y })));
  if (!route) return null;
  const byPrinter = adjacentTo(route.end.x, route.end.y, workshop);
  const kind = byPrinter ? (machine.logs ? "deliver" : "unload") : "park";
  const target = byPrinter ? workshop : route.end;
  return { path: route.path, job: { kind, tx: target.x, ty: target.y, done: 0, manual: false } };
}

// Pick the nearest job for a machine on Auto.
function findAutoJob(world: World, machine: Machine, room: number, empty: Set<JobKind>): { path: Pos[]; job: Job } | null {
  const shed = serviceSite(world, "shed");
  const pick = (jobKind: JobKind, test: (x: number, y: number) => boolean): { path: Pos[]; job: Job } | null => {
    if (jobKind === "clear" && !CLEARING_SITES.some(({ x, y }) => test(x, y) && !claimed(world, machine, x, y))) return null;
    if (standsOn(jobKind)) {
      if (empty.has(jobKind)) return null;
      // Machines work beyond active arms. A disconnected or draining route
      // hands those crops straight back to the fleet.
      const fields = jobKind === "harvest" || (jobKind === "plant" && world.upgrades.seeders) ? gemFields(world) : null;
      const targets = jobKind === "dig" ? world.spots : fields?.outside ?? world.plots.values();
      let available = false;
      // During a stalled harvest, scan the actual plot objects once per
      // stage instead of looking up each of 2,000+ tiles again per tick.
      for (const target of targets) {
        const { x, y } = target;
        const ready = "stage" in target ? acceptsCrop(jobKind, target, room) : test(x, y);
        if (ready && !claimed(world, machine, x, y)) {
          available = true;
          break;
        }
      }
      if (!available) {
        if (jobKind !== "dig") empty.add(jobKind);
        return null;
      }
      const found = machinePath(world, machine, (x, y) => test(x, y) &&
        (!fields || !fields.covered.has(plotAt(world, x, y)!)) && !claimed(world, machine, x, y), jobKind === "plant");
      return found ? { path: found.path, job: { kind: jobKind, tx: found.end.x, ty: found.end.y, done: 0, manual: false } } : null;
    }
    let target: Pos | null = null;
    const found = machinePath(world, machine, (x, y) => {
      for (const n of neighbors(x, y)) {
        if (test(n.x, n.y) && !claimed(world, machine, n.x, n.y)) {
          target = n;
          return true;
        }
      }
      return false;
    });
    const end = target as Pos | null;
    return found && end ? { path: found.path, job: { kind: jobKind, tx: end.x, ty: end.y, done: 0, manual: false } } : null;
  };
  switch (machine.kind) {
    case "tiller":
      return pick("till", (x, y) => canDoJob(world, "till", x, y, room));
    case "spreader":
      return pick("plant", (x, y) => canDoJob(world, "plant", x, y, room));
    case "harvester":
      // Keep the fleet available for work outside the reach of a fixed arm.
      return room > 0 ? pick("harvest", (x, y) => canDoJob(world, "harvest", x, y, room)) : null;
    case "dozer":
      return pick("clear", (x, y) => autoClearable(world, x, y));
    case "digger":
    case "unicorn": {
      // Dig until the bucket holds a load, then drive it up to the 3D printer.
      const busy = busySpots(world, machine);
      const carrying = cargoCount(machine);
      if (carrying >= EXCAVATOR_LOAD) return dropoff(world, machine);
      const dig = pick("dig", (x, y) => {
        const spot = spotAt(world, x, y);
        return spot !== undefined && !busy.has(spot.id);
      });
      if (dig) return dig;
      if (carrying > 0) return dropoff(world, machine);
      if (shedCount(world) > 0) return pick("load", (x, y) => x === shed.x && y === shed.y);
      // With nothing to dig or carry, the Unicorn Excavator clears new field.
      return machine.kind === "unicorn" ? pick("clear", (x, y) => autoClearable(world, x, y)) : null;
    }
    case "logger":
      if (machine.logs > 0) return dropoff(world, machine);
      for (const tree of world.trees.values()) {
        if (tree.grow >= 1) return pick("log", (x, y) => world.trees.get(indexOfTile(x, y))?.grow === 1);
      }
      return null;
    case "truck":
      if (cargoCount(machine) > 0) return dropoff(world, machine);
      if (needsBlueprintPickup(world)) {
        return pick("load", (x, y) => x === shed.x && y === shed.y);
      }
      return null;
    default:
      return null;
  }
}

// Send a machine to do its job on one tile, when you click it. Returns false
// when that machine can't do anything there or can't get there.
export function orderMachine(world: World, machine: Machine, x: number, y: number, room: number): boolean {
  const jobKind = jobFor(world, machine, x, y, room);
  if (!jobKind) {
    // No job there: just drive to the tile.
    if (!machineCanEnter(world, x, y)) return false;
    const found = machinePath(world, machine, (tx, ty) => tx === x && ty === y, false, true);
    if (!found) return false;
    machine.path = found.path;
    machine.job = null;
    machine.auto = false;
    return true;
  }
  const found = standsOn(jobKind)
    ? machinePath(world, machine, (tx, ty) => tx === x && ty === y, jobKind === "plant", true)
    : machinePath(world, machine, (tx, ty) => adjacentTo(tx, ty, { x, y }), false, true);
  if (!found) return false;
  machine.path = found.path;
  machine.job = { kind: jobKind, tx: x, ty: y, done: 0, manual: true };
  machine.auto = false;
  return true;
}

// The job a machine would do on a tile, or null.
export function jobFor(world: World, machine: Machine, x: number, y: number, room: number): JobKind | null {
  switch (machine.kind) {
    case "tiller":
      return canDoJob(world, "till", x, y, room) ? "till" : null;
    case "spreader":
      return canDoJob(world, "plant", x, y, room) ? "plant" : null;
    case "harvester":
      return canDoJob(world, "harvest", x, y, room) ? "harvest" : null;
    case "dozer":
      return canDoJob(world, "clear", x, y, room) ? "clear" : null;
    case "digger":
    case "unicorn":
      if (canDoJob(world, "dig", x, y, room)) return "dig";
      if (atService(world, "shed", x, y) && shedCount(world) > 0) return "load";
      if (atService(world, "workshop", x, y) && cargoCount(machine) > 0) return "unload";
      return machine.kind === "unicorn" && canDoJob(world, "clear", x, y, room) ? "clear" : null;
    case "logger":
      if (machine.logs > 0) return atService(world, "workshop", x, y) ? "deliver" : null;
      return treeAt(world, x, y) === 1 ? "log" : null;
    case "truck":
      if (atService(world, "shed", x, y) && shedCount(world) > 0) return "load";
      if (atService(world, "workshop", x, y) && cargoCount(machine) > 0) return "unload";
      return null;
    default:
      return null;
  }
}

// Driving yourself: one tile along the grid, if the way is open.
export function driveStep(world: World, machine: Machine, facing: Facing): boolean {
  machine.facing = facing;
  if (machine.path.length > 0) return false;
  const { x, y } = facingTile(machine);
  if (!canStep(world, machine, { x, y }, true)) return false;
  machine.path = [{ x, y }];
  machine.job = null;
  machine.auto = false;
  return true;
}

// Driving yourself: use the machine's tool on the tile it is on, or the tile
// it faces. Works straight away, because you are at the wheel.
export function useTool(world: World, machine: Machine, room: number, boosts: Boosts = NO_BOOSTS, random: () => number = Math.random): WorldEvent[] {
  if (machine.kind === "harvester") room = TRAY_MAX - looseGems(world);
  if (machine.kind === "truck") {
    const transfer: WorldEvent[] = [];
    if (transferGems(world, machine, room, transfer)) return transfer;
  }
  const here = { x: Math.round(machine.x), y: Math.round(machine.y) };
  const ahead = facingTile(machine);
  for (const tile of [here, ahead]) {
    const job = jobFor(world, machine, tile.x, tile.y, room);
    if (!job) continue;
    if (standsOn(job) && tile !== here) continue;
    if (job === "load" || job === "unload") return haul(world, machine, job, tile.x, tile.y);
    return finishJob(world, machine, job, tile.x, tile.y, boosts, room, random);
  }
  return [];
}

function haul(world: World, machine: Machine, job: "load" | "unload", x: number, y: number): WorldEvent[] {
  if (job === "load") {
    const count = shedCount(world);
    for (const kind of MACHINE_KINDS) {
      machine.cargo[kind] += world.shed[kind];
      world.shed[kind] = 0;
    }
    return count > 0 ? [{ kind: "load", x, y, pieces: count, machine: machine.id }] : [];
  }
  const events: WorldEvent[] = [];
  deliverPieces(world, machine.cargo, events, machine.id);
  machine.cargo = emptyKinds();
  return events;
}

// All delivery methods unlock printing at the same boundary: arrival.
export function deliverPieces(world: World, load: Partial<Record<MachineKind, number>>, events: WorldEvent[], machine?: number): void {
  const count = MACHINE_KINDS.reduce((sum, kind) => sum + (load[kind] ?? 0), 0);
  if (!count) return;
  const at = serviceSite(world, "workshop");
  events.push({ kind: machine === undefined ? "delivered" : "unload", ...at, pieces: count, machine });
  for (const kind of MACHINE_KINDS) {
    const before = designFound(world, kind);
    world.pieces[kind] = Math.min(findDesign(kind).pieces, world.pieces[kind] + (load[kind] ?? 0));
    if (!before && designFound(world, kind)) events.push({ kind: "found", ...at, design: kind });
  }
}

// How fast a friend at this level drives a machine.
export function driverSpeed(level: number): number {
  return level <= 0 ? 0 : 1 + 0.25 * (level - 1);
}

const MANUAL_SPEED = 1.25;

// Move along a path by dt seconds. Returns true while still moving.
export function travel(world: World, mover: Walker | Machine, speed: number, dt: number, events?: WorldEvent[]): boolean {
  const machine = "auto" in mover ? mover : undefined;
  const pace = speed * (machine ? vehicleSpeed : tileSpeed)(world, mover.x, mover.y);
  let left = pace * dt;
  while (left > 0 && mover.path.length > 0) {
    const next = mover.path[0] as Pos;
    const ride = transit(mover, next, left / pace);
    if (ride !== null) {
      if (mover.aboard) return true;
      mover.path.shift();
      left = ride * pace;
      continue;
    }
    const entering = Math.round(mover.x) !== next.x || Math.round(mover.y) !== next.y;
    const planting = machine?.job?.kind === "plant" && machine.job.tx === next.x && machine.job.ty === next.y;
    // Recheck each crossing. An earlier job may have tilled the next plot,
    // or a player may have changed the road since this route was planned.
    if (machine && entering && !canStep(world, machine, next, !machine.auto, planting)) {
      machine.path = [];
      machine.job = null;
      machine.x = Math.round(machine.x);
      machine.y = Math.round(machine.y);
      return false;
    }
    const dx = next.x - mover.x;
    const dy = next.y - mover.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.001) mover.facing = facingFor(dx, dy);
    if (distance <= left) {
      mover.x = next.x;
      mover.y = next.y;
      mover.path.shift();
      left -= distance;
    } else {
      mover.x += (dx / distance) * left;
      mover.y += (dy / distance) * left;
      left = 0;
    }
    // Crossing a plot compacts empty rows, even on long catch-up ticks.
    // A spreader at its actual planting stop works those rows instead.
    if (machine && entering && !planting && Math.round(mover.x) === next.x && Math.round(mover.y) === next.y) {
      const plot = plotAt(world, next.x, next.y);
      if (plot?.stage === "tilled") {
        plot.stage = "wild";
        plot.grow = 0;
        plot.fed = false;
        events?.push({ kind: "trample", x: next.x, y: next.y, machine: machine.id });
      }
    }
  }
  return mover.path.length > 0;
}

function stepMachine(world: World, machine: Machine, boosts: Boosts, dt: number, room: number, random: () => number, empty: Set<JobKind>): WorldEvent[] {
  const design = findDesign(machine.kind);
  const working = machine.auto ? driverSpeed(machine.driver) * boosts[driverHome(machine.kind)] : MANUAL_SPEED;
  const moveSpeed = design.vehicle ? 2 : 1.5;
  if (machine.path.length > 0) {
    if (machine.auto && machine.driver <= 0) return [];
    const moved: WorldEvent[] = [];
    travel(world, machine, moveSpeed * (machine.auto ? 1 + 0.1 * (machine.driver - 1) : 1), dt, moved);
    machine.idle = 0;
    return moved;
  }
  const job = machine.job;
  if (job) {
    if (job.kind === "park") {
      machine.job = null;
      return [];
    }
    const stillThere =
      job.kind === "load" || job.kind === "unload" || job.kind === "log" || job.kind === "deliver"
        ? jobFor(world, machine, job.tx, job.ty, room) === job.kind
        : canDoJob(world, job.kind, job.tx, job.ty, room);
    if (!stillThere) {
      machine.job = null;
      return [];
    }
    job.done += dt * working;
    machine.idle = 0;
    if (job.done < WORK_SECONDS[job.kind]) return [];
    machine.job = null;
    if (job.kind === "load" || job.kind === "unload") return haul(world, machine, job.kind, job.tx, job.ty);
    const events = finishJob(world, machine, job.kind, job.tx, job.ty, boosts, room, random);
    if (job.manual && job.kind === "log" && machine.logs > 0) {
      const workshop = serviceSite(world, "workshop");
      orderMachine(world, machine, workshop.x, workshop.y, room);
    }
    return events;
  }
  if (!machine.auto) return [];
  if (machine.driver <= 0) {
    machine.idle += dt;
    return [];
  }
  const next = findAutoJob(world, machine, room, empty);
  if (next) {
    machine.path = next.path;
    machine.job = next.job;
    machine.idle = 0;
    return [];
  }
  machine.idle += dt;
  // An excavator waiting on fresh mud belongs at the dig site. A round trip
  // to the garage would let walkers claim its next spot before it got back.
  if (isExcavator(machine.kind)) return [];
  // Nothing to do: drive back to the garage and wait there.
  const garage = serviceSite(world, "garage");
  if (machine.idle > 2 && !adjacentTo(Math.round(machine.x), Math.round(machine.y), garage)) {
    machine.idle = 0;
    if (!neighbors(garage.x, garage.y).some(({ x, y }) => machineCanEnter(world, x, y) && !machineAt(world, x, y))) return [];
    const home = machinePath(world, machine, (x, y) => adjacentTo(x, y, garage) && !machineAt(world, x, y));
    if (home && home.path.length > 0) {
      machine.path = home.path;
      machine.job = { kind: "park", tx: home.end.x, ty: home.end.y, done: 0, manual: false };
    }
  }
  return [];
}

// ---------- friends on the map ----------

// Terrain changes infrequently. Share the eligible wandering and digging
// tiles across workers, filtering occupied mud when a new spot spawns.
interface Sites { homes: Record<BalloonSpot, Pos[]>; mud: Pos[] }
const sites = new WeakMap<World, Sites>();
function townSites(world: World): Sites {
  const cached = sites.get(world);
  if (cached) return cached;
  const map: Sites = { homes: { emerald: [], muddy: [], mountain: [] }, mud: [] };
  for (let y = MIN_TILE; y <= MAX_TILE; y += 1) {
    for (let x = MIN_TILE; x <= MAX_TILE; x += 1) {
      if (regionIndex(x, y) !== -1 || !walkerCanEnter(world, x, y)) continue;
      if (world.meadow ? atPit(world, x, y) : terrainAt(world, x, y) === "mud") map.mud.push({ x, y });
      const home = regionAt(x, y);
      if (home === "village" || (home === "emerald" && plotAt(world, x, y))) continue;
      map.homes[home].push({ x, y });
    }
  }
  sites.set(world, map);
  return map;
}

export function homeStart(home: BalloonSpot): Pos {
  if (home === "muddy") return { x: 2, y: 9 };
  if (home === "mountain") return { x: 4, y: 4 };
  return { x: 9, y: 7 };
}

// Keep one walker on the map for each friend.
export function syncWalkers(world: World, friends: readonly { id: number; home: BalloonSpot; level: number; kind?: string }[], random: () => number = Math.random): void {
  friends = friends.filter(f => f.home !== "muddy" || f.kind === undefined || mudFriend(f.kind))
    .map(f => f.home === "muddy" && !f.kind ? { ...f, kind: "piglet" } : f);
  world.walkers = world.walkers.filter((walker) => friends.some((friend) => friend.id === walker.id && friend.home === walker.home));
  for (const friend of friends) {
    const walker = world.walkers.find((item) => item.id === friend.id);
    if (walker) {
      walker.level = friend.level;
      walker.kind = friend.kind;
      continue;
    }
    const start = homeStart(friend.home);
    let tiles = townSites(world).homes[friend.home];
    if (world.meadow && friend.home === "muddy") {
      // Rolling friends stay put. Keep recruits visible and dig spots tappable.
      tiles = tiles.filter(p => atPit(world, p.x, p.y));
      const free = tiles.filter(p => !protectedTile(p.x, p.y, world) && !occupied(world, p.x, p.y));
      if (free.length) tiles = free;
    }
    const spot = tiles[Math.floor(random() * tiles.length)] ?? start;
    world.walkers.push({
      id: friend.id,
      kind: friend.kind,
      home: friend.home,
      level: friend.level,
      x: spot.x,
      y: spot.y,
      facing: "sw",
      path: [],
      spot: null,
      wait: random() * 2,
      digging: false,
    });
  }
}

// Muddy Meadows friends dig at the nearest free dig spot. Everyone else
// wanders around their own town.
function stepWalker(world: World, walker: Walker, boosts: Boosts, dt: number, events: WorldEvent[], random: () => number): void {
  const enter = (x: number, y: number): boolean => walkerCanEnter(world, x, y) &&
    (walker.home !== "emerald" || regionAt(x, y) === walker.home || roadAt(world, x, y));
  if (walker.spot !== null) {
    const spot = world.spots.find((item) => item.id === walker.spot);
    if (!spot) {
      walker.spot = null;
      walker.digging = false;
      walker.path = [];
    } else if (walker.path.length > 0) {
      travel(world, walker, 1.2, dt);
    } else {
      walker.digging = true;
      spot.dug += (dt / DIG_SECONDS) * (1 + 0.5 * (walker.level - 1)) * boosts.muddy;
      if (spot.dug >= 1) {
        walker.digging = false;
        walker.spot = null;
        walker.wait = 1.5;
        digSpot(world, spot, 0, boosts, events, random, walker.id);
      }
      return;
    }
    return;
  }
  walker.digging = false;
  if (walker.path.length > 0) {
    travel(world, walker, 1.2, dt);
    return;
  }
  if (walker.home === "muddy") {
    const busy = busySpots(world, null);
    // Keep one follow-up site open for each staffed excavator still scooping.
    // An idle machine with no route cannot tie up a spot.
    const queued = world.machines.filter((m) => m.auto && m.driver > 0 && isExcavator(m.kind) &&
      (m.job?.kind === "dig" || (!m.job && !m.idle && cargoCount(m) < EXCAVATOR_LOAD))).length;
    // Diggers can cross town boundaries to reach mud on the new shoreline.
    const found = world.spots.length - busy.size > queued && searchPath(walker, enter, (x, y) => {
      const spot = spotAt(world, x, y);
      return spot !== undefined && !busy.has(spot.id);
    });
    if (found) {
      const spot = spotAt(world, found.end.x, found.end.y);
      if (spot) {
        walker.spot = spot.id;
        walker.path = found.path;
        return;
      }
    }
  }
  walker.wait -= dt;
  if (walker.wait > 0) return;
  walker.wait = 2 + random() * 4;
  const tiles = townSites(world).homes[walker.home];
  const target = tiles[Math.floor(random() * tiles.length)];
  if (!target) return;
  const found = searchPath(walker, enter, (x, y) => x === target.x && y === target.y, walker.home === "muddy" ? COLS * ROWS : 12);
  if (found) walker.path = found.path.slice(0, 6);
}

// ---------- the whole map, one step ----------

function mudTiles(world: World): Pos[] {
  return townSites(world).mud.filter(({ x, y }) => !spotAt(world, x, y) && !world.paths.has(indexOfTile(x, y)));
}

export function spotRoom(crewMuddy: number, staffed = 0): number {
  return Math.min(6, MAX_SPOTS + staffed + (crewMuddy >= 4 ? 1 : 0) + (crewMuddy >= 8 ? 1 : 0));
}

// Tray space limits deliveries. A harvester can still fill the field buffer.
export function stepWorld(world: World, crew: Crew, boosts: Boosts, dt: number, room: number, random: () => number = Math.random): WorldEvent[] {
  const events: WorldEvent[] = [];
  let left = Math.max(0, Math.floor(room));
  if (world.meadow) {
    advanceMinute(world.meadow, dt);
    stepSplashes(world, dt, events);
  }

  for (const tree of world.trees.values()) {
    tree.grow += dt / TREE_SECONDS;
    if (tree.grow >= 1 - 1e-10) tree.grow = 1;
  }

  // Crops grow. Fed crops grow twice as fast.
  for (const plot of world.plots.values()) {
    if (plot.stage !== "growing") continue;
    plot.grow += dt / cropSeconds(world, plot);
    if (plot.grow >= 1 - 1e-10) {
      plot.grow = 1;
      plot.stage = "ripe";
      events.push({ kind: "ripe", x: plot.x, y: plot.y });
    }
  }

  // Assign each town's drivers independently, in machine order. If a friend
  // merged or switched seats, release their old reservation before picking jobs.
  let emerald = 0;
  let muddy = 0;
  const seat = (machine: Machine): void => {
    const level = !machine.auto ? 0 : driverHome(machine.kind) === "muddy"
      ? crew.excavators?.[muddy++] : crew.drivers[emerald++];
    machine.driver = level ?? 0;
    if (machine.auto && !machine.driver && machine.job) {
      machine.path = [];
      machine.job = null;
      machine.x = Math.round(machine.x);
      machine.y = Math.round(machine.y);
    }
  };
  for (const machine of world.machines) seat(machine);

  // A lone digger still finds a spot every 18s. A staffed excavator finds
  // one every 6s, and extra levels uncover more without unbounded spawn rates.
  const diggers = world.machines.filter((m) => isExcavator(m.kind) && m.driver > 0);
  const muddyLevels = world.walkers.reduce((sum, w) => sum + (w.home === "muddy" ? w.level : 0), 0)
    + diggers.reduce((sum, m) => sum + m.driver, 0);
  const rate = 1 + 2 * diggers.length + 0.5 * Math.min(12, Math.max(0, muddyLevels - 1));
  world.spotTimer -= dt * rate;
  while (world.spotTimer <= 0) {
    world.spotTimer += SPOT_SECONDS;
    if (world.spots.length >= spotRoom(muddyLevels, diggers.length)) continue;
    const tiles = mudTiles(world);
    const tile = tiles[Math.floor(random() * tiles.length)];
    if (!tile) continue;
    const size: 1 | 2 = random() < 0.25 ? 2 : 1;
    world.spots.push({ id: world.nextSpotId, x: tile.x, y: tile.y, size, dug: 0 });
    world.nextSpotId += 1;
    events.push({ kind: "spot", x: tile.x, y: tile.y, pieces: size });
  }

  // The cart takes everything waiting at the shed up to the printer.
  // Once the Dumpling Truck is hauling on Auto, it does the cart's job.
  left = advanceBelts(world, dt, left, events);
  collectFreight(world, events);
  // Let the cart help if a full tray keeps the truck at the pool.
  const trucking = world.machines.some(m => m.kind === "truck" && m.auto && m.driver > 0 && !m.gems.length);
  if (!world.cart && !trucking && shedCount(world) > 0) {
    world.cart = { t: 0, load: { ...world.shed } };
    world.shed = emptyKinds();
  }
  if (world.cart) {
    world.cart.t += dt / cartSeconds(world.roads.meadows);
    if (world.cart.t >= 1) {
      const load = world.cart.load;
      world.cart = null;
      deliverPieces(world, load, events);
    }
  }

  // Pewter dwarfs mine metal and run the 3D printer.
  const available = construct(world, crew.dwarfs, boosts.mountain, dt, events);
  const mined = stepMiners(world, dt, available * boosts.mountain, left);
  if (mined.metal || mined.helium || mined.gems.length) {
    left -= mined.gems.length;
    events.push({ kind: "metal", ...serviceSite(world, "mine"), ...mined });
  }
  if (world.printing) {
    const seconds = printSeconds(world.printing.kind, available, boosts);
    if (Number.isFinite(seconds)) world.printing.t += dt / seconds;
    if (world.printing.t >= 1) {
      const kind = world.printing.kind;
      world.printing = null;
      const printer = serviceSite(world, "workshop");
      const exit = neighbors(printer.x, printer.y).find(p => machineCanEnter(world, p.x, p.y)) ?? ROUTE_TILES.valley[1] ?? { x: 5, y: 4 };
      const machine = makeMachine(world, kind, exit.x, exit.y);
      seat(machine);
      if (machine.driver > 0) {
        // Printing can finish during offline catch-up, before the UI can
        // synchronize walkers. The new driver must not also work on foot.
        const driver = world.walkers.filter(w => w.home === driverHome(kind))
          .sort((a, b) => b.level - a.level || a.id - b.id)[0];
        if (driver) world.walkers = world.walkers.filter(w => w !== driver);
      }
      events.push({ kind: "printed", x: exit.x, y: exit.y, design: kind, machine: machine.id });
    }
  }

  // If one idle tiller finds no wild fields the rest can skip that scan.
  // Recheck when a machine finishes work or releases a reservation.
  const empty = new Set<JobKind>();
  for (const machine of world.machines) {
    const previousJob = machine.job;
    const done: WorldEvent[] = [];
    if (machine.kind !== "truck" || !truckStep(world, machine, dt, left, done)) {
      const capacity = machine.kind === "harvester" ? TRAY_MAX - looseGems(world) : left;
      done.push(...stepMachine(world, machine, boosts, dt, capacity, random, empty));
    }
    if ((previousJob && previousJob !== machine.job) || done.some(e => e.kind === "trample")) empty.clear();
    for (const event of done) {
      if (event.gems) left -= event.gems.length;
      events.push(event);
    }
  }
  // Pick up fresh cargo before the next trip starts, and only harvest ripe
  // plots not already assigned to a machine. Overlapping arms see the updated
  // plot immediately so one crop can never yield two loads.
  collectFreight(world, events);
  const { byArm } = gemFields(world);
  {
    for (const [belt, nearby] of byArm) {
      if (!availableArm(belt)) continue;
      const pile = world.piles.find(p => inReach(belt, p));
      if (pile) {
        loadBelt(belt, pile, { gems: pile.gems.splice(0, 6) }, events);
        if (!pile.gems.length) world.piles.splice(world.piles.indexOf(pile), 1);
        continue;
      }
      for (const plot of nearby) {
        if (plot.stage !== "ripe") continue;
        if (world.machines.some(m => m.job?.kind === "harvest" && m.job.tx === plot.x && m.job.ty === plot.y &&
          (!m.auto || m.driver > 0))) continue;
        loadBelt(belt, plot, { gems: Array<number>(cutGrass(world, plot, false, boosts, random)).fill(GRASS) }, events);
        break;
      }
    }
  }
  // Seeders share the arm's work cycle. Give ripe crops and piles the first
  // turn. Other ready arms may sow or feed even with a full tray.
  if (world.upgrades.seeders) {
    for (const [belt, nearby] of byArm) {
      if (!availableArm(belt)) continue;
      for (const plot of nearby) {
        if (plot.stage !== "tilled" && (plot.stage !== "growing" || plot.fed)) continue;
        if (world.machines.some(m => m.job?.kind === "plant" && m.job.tx === plot.x && m.job.ty === plot.y)) continue;
        plant(plot, true, events);
        belt.cooldown = BELT_INTERVAL;
        break;
      }
    }
  }
  // Excavators get first pick of new sites, walkers keep existing jobs.
  if (world.meadow) stepTending(world, dt, left, events, boosts, random);
  for (const walker of world.walkers) {
    if (walker.hauling || walker.site || (world.meadow && walker.home === "emerald")) continue;
    if (world.meadow && walker.home === "muddy") rollMud(world, walker, dt, boosts.muddy * (boosts.luckyDigs ? 1.25 : 1), events);
    else stepWalker(world, walker, boosts, dt, events, random);
  }
  return events;
}

export const AWAY_SECONDS_MAX = 2 * 60 * 60;

export interface AwayResult {
  seconds: number;
  gems: number[];
  helium: number;
  metal: number;
  wood: number;
  pieces: number;
  plans: number;
  printed: MachineKind[];
}

// Supply tick when a downstream system owns the tray. It receives deliveries
// once per second (including quiet seconds) and returns the next free space.
// Otherwise catch up into a single fixed tray as on earlier saves.
export function catchUpWorld(
  world: World, crew: Crew, boosts: Boosts, seconds: number, room: number, random: () => number = Math.random,
  tick?: (gems: number[], dt: number) => number,
): AwayResult {
  const total = Math.max(0, Math.min(AWAY_SECONDS_MAX, Math.floor(seconds)));
  const away: AwayResult = { seconds: total, gems: [], helium: 0, metal: 0, wood: 0, pieces: 0, plans: 0, printed: [] };
  for (let second = 0; second < total; second += 1) {
    const delivered = tick ? [] : away.gems;
    for (const event of stepWorld(world, crew, boosts, 1, room - away.gems.length, random)) {
      if (event.gems) delivered.push(...event.gems);
      away.helium += event.helium ?? 0;
      if (event.metal) away.metal += event.metal;
      if (event.plans) away.plans += event.plans;
      if (event.kind === "deliver") away.wood += event.wood ?? 0;
      if (event.kind === "dig" && event.pieces) away.pieces += event.pieces;
      if (event.kind === "printed" && event.design) away.printed.push(event.design);
    }
    if (tick) room = tick(delivered, 1);
  }
  return away;
}

// Where the cart is on the Meadows road, as a spot between tiles.
export function cartSpot(world: World): Pos | null {
  if (!world.cart) return null;
  const tiles = ROUTE_TILES.meadows;
  const along = Math.max(0, Math.min(1, world.cart.t)) * (tiles.length - 1);
  const index = Math.min(tiles.length - 2, Math.floor(along));
  const a = tiles[index] as Pos;
  const b = tiles[index + 1] as Pos;
  const t = along - index;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
