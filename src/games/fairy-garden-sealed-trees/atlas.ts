import { builderFor, stepProjects } from "./passages";
import { PEACH_GOAL, pitSize } from "./meadow";
// Outposts keep their own stock. A ship owns its cargo from pickup until
// the home junction actually accepts it, including across a save or pause.
import { GEM_LADDER } from "./palette";
import { MAX_CHUTE } from "./chute";
import type { World } from "./world";

export type Site = "works" | "windmill" | "depot";
type Material = "wood" | "metal" | "plans";
export type Price = Record<Material, number>;
interface Destination {
  name: string;
  vehicle: string;
  industry: string;
  specialty: number;
  material: Material;
  yield: number;
  seconds: number;
  load: number;
  cost: Price;
  trips: number;
}

export const LAST_ISLAND = 4;
export const EMBER = LAST_ISLAND + 1;
export const ISLAND_TRIPS = 5;
export const PORTS: readonly Destination[] = [
  { name: "Pine Key", vehicle: "Boat", industry: "Timber mill", specialty: 4,
    material: "wood", yield: 2, seconds: 6, load: 12, cost: { metal: 2, wood: 0, plans: 0 }, trips: 0 },
  { name: "Copper Cay", vehicle: "Train", industry: "Copper mine", specialty: 3,
    material: "metal", yield: 2, seconds: 6, load: 18, cost: { metal: 6, wood: 6, plans: 0 }, trips: 2 },
  { name: "Driftwood", vehicle: "Plane", industry: "Drafting tower", specialty: 2,
    material: "plans", yield: 1, seconds: 5, load: 16, cost: { metal: 12, wood: 10, plans: 0 }, trips: 3 },
  { name: "Sky Island", vehicle: "Hot air balloon", industry: "Mangrove mill", specialty: 5,
    material: "wood", yield: 4, seconds: 8, load: 24, cost: { metal: 16, wood: 12, plans: 4 }, trips: 4 },
  { name: "Sparkle Land", vehicle: "Bunny suit", industry: "Prism quarry", specialty: 6,
    material: "metal", yield: 3, seconds: 10, load: 30, cost: { metal: 20, wood: 16, plans: 6 }, trips: 5 },
  { name: "Ember", vehicle: "Rocket", industry: "Sun forge", specialty: 5,
    material: "metal", yield: 4, seconds: 8, load: 32, cost: { metal: 24, wood: 18, plans: 10 }, trips: ISLAND_TRIPS },
  { name: "Frostbloom", vehicle: "Rocket", industry: "Crystal garden", specialty: 6,
    material: "plans", yield: 3, seconds: 10, load: 40, cost: { metal: 36, wood: 24, plans: 18 }, trips: 5 },
];

export const KITS: Record<Site, Price> = {
  works: { metal: 3, wood: 2, plans: 0 },
  windmill: { metal: 4, wood: 4, plans: 0 },
  depot: { metal: 2, wood: 5, plans: 0 },
};

// Each level scales both ends of one route. There are seven counters per
// warehouse, regardless of whether a load contains 12 or 180,000 gems.
export const DRIVES: readonly Price[] = [
  { metal: 16, wood: 10, plans: 4 },
  { metal: 32, wood: 20, plans: 8 },
  { metal: 64, wood: 40, plans: 16 },
];
export const total = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0);
export const scale = (route: Route) => 8 ** route.drive;

type Inventory = Pick<World, "wood" | "plans">;
type Harbor = Inventory & Pick<World, "meadow">;
type Wallet = { metal: number };
interface Kit { site: number; kind: Site }
type Phase = "home" | "out" | "back";
export interface Route {
  build?: { worker: number; progress: number };
  farmed?: boolean;
  suitReady?: boolean;
  specialty: number;
  colors: number[];
  unlocked: boolean;
  auto: boolean;
  trips: number;
  delivered: number;
  drive: number;
  color: number;
  sites: (Site | "empty")[];
  queue: Kit[];
  kits: Kit[];
  phase: Phase;
  elapsed: number;
  stock: number[];
  hold: number[];
  progress: number;
}

export interface Atlas {
  routes: Route[];
  remainder: number[];
  condensed: number;
  // Rotate unloading priority so one busy island cannot monopolize the tray.
  turn: number;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}
function count(value: unknown, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0;
}
function siteKind(v: unknown): v is Site {
  return v === "works" || v === "depot" || v === "windmill";
}

export function readAtlas(raw?: unknown, meadow = false): Atlas {
  const data = record(raw);
  const saved = Array.isArray(data.routes) ? data.routes : [];
  // Original saves put the rockets directly after Cloudtop. Move the entire
  // route, including in-flight kits, held cargo and accumulated production.
  const oldMap = saved.length === 5;
  const native = PORTS.map((p, i) => !meadow && i < 3 ? i + 2 : p.specialty);
  const routes = PORTS.map((port, index): Route => {
    const source = !oldMap || index < 3 ? index : index >= EMBER ? index - 2 : -1;
    const entry = record(saved[source]);
    const specialty = native[index]!;
    const colors = index >= EMBER
      ? GEM_LADDER.map((_, i) => i).slice(0, specialty + 1)
      : [0, 1, ...native.slice(0, index + 1)];
    const unlocked = entry.unlocked === true;
    const r = unlocked ? entry : {};
    const sites = Array.from({ length: 9 }, (_, i) => {
      const kind = Array.isArray(r.sites) ? r.sites[i] : null;
      if (i === 4) return "works" as const;
      return siteKind(kind) ? kind : "empty" as const;
    });
    const reserved = new Set<number>();
    const readKits = (list: unknown): Kit[] => {
      const kits: Kit[] = [];
      if (Array.isArray(list)) for (const rawKit of list.slice(0, 9)) {
        const { site, kind } = record(rawKit);
        if (typeof site !== "number" || !Number.isInteger(site) || sites[site] !== "empty" ||
            reserved.has(site) || !siteKind(kind)) continue;
        kits.push({ site, kind });
        reserved.add(site);
      }
      return kits;
    };
    const phase = r.phase === "out" || r.phase === "back" ? r.phase : "home";
    const drive = count(r.drive, DRIVES.length);
    const readGems = (v: unknown, max: number) => GEM_LADDER.map((_, level) => {
      const n = Array.isArray(v) && colors.includes(level) ? count(v[level], max) : 0;
      max -= n;
      return n;
    });
    const cap = port.load * (1 + sites.filter(s => s === "depot").length) * 8 ** drive;
    return {
      ...(!unlocked && index < EMBER && typeof record(entry.build).progress === "number" &&
        Number.isFinite(record(entry.build).progress) ? { build: {
          worker: count(record(entry.build).worker),
          progress: Math.max(0, Math.min(.999999, record(entry.build).progress as number)),
        } } : {}),
      ...(!unlocked && index === LAST_ISLAND && !entry.build && entry.suitReady === true ? { suitReady: true } : {}),
      ...(unlocked && r.farmed === true ? { farmed: true } : {}),
      unlocked, drive, auto: r.auto === true, trips: count(r.trips), delivered: count(r.delivered),
      specialty, colors, color: typeof r.color === "number" && colors.includes(r.color) ? r.color : specialty,
      sites, kits: phase === "out" ? readKits(r.kits) : [], queue: readKits(r.queue),
      phase, elapsed: typeof r.elapsed === "number" && r.elapsed >= 0 && r.elapsed < port.seconds ? r.elapsed : 0,
      stock: readGems(r.stock, cap * 2), hold: readGems(r.hold, phase === "out" ? 0 : cap),
      progress: typeof r.progress === "number" && r.progress >= 0 && r.progress < 1 ? r.progress : 0,
    };
  });
  const remainder = GEM_LADDER.map((_, l) => Array.isArray(data.remainder) ? count(data.remainder[l], 2) : 0);
  const turn = count(data.turn, oldMap ? 4 : routes.length - 1);
  return { routes, turn: oldMap && turn >= 3 ? turn + 2 : turn, remainder, condensed: count(data.condensed) };
}

export function hasPrice(world: Inventory, wallet: Wallet, cost: Price): boolean {
  return wallet.metal >= cost.metal && world.wood >= cost.wood && world.plans >= cost.plans;
}
function pay(world: Inventory, wallet: Wallet, cost: Price): boolean {
  if (!hasPrice(world, wallet, cost)) return false;
  wallet.metal -= cost.metal;
  world.wood -= cost.wood;
  world.plans -= cost.plans;
  return true;
}

export function needsTrips(atlas: Atlas, index: number): number {
  return Math.max(0, PORTS[index]!.trips - (atlas.routes[index - 1]?.trips ?? 0));
}

export function hasExtraSite(route: Route) {
  return route.sites.some((s, i) => i !== 4 && s !== "empty");
}

export function islandComplete(atlas: Atlas, index: number): boolean {
  const route = atlas.routes[index];
  return index <= LAST_ISLAND && !!route?.unlocked && route.trips >= ISLAND_TRIPS && (!!route.farmed || hasExtraSite(route));
}

export function spaceUnlocked(atlas: Atlas): boolean {
  return !!atlas.routes[EMBER]?.unlocked || islandComplete(atlas, LAST_ISLAND);
}

export function routeCost(index: number, world: Harbor): Price {
  return index === 0 && world.meadow ? { metal: 0, wood: 0, plans: 0 } : PORTS[index]!.cost;
}

export const PROJECTS = [
  "Build boat with a dwarf", "Tunnel through Metal Mountain", "Build a plane over Mud Valley",
  "Build a hot air balloon", "Sew a bunny suit",
];

export function projectHint(atlas: Atlas, index: number, world: World): string {
  const n = needsTrips(atlas, index);
  if (n) return `Finish ${n} more trip${n === 1 ? "" : "s"} from ${PORTS[index - 1]!.name}.`;
  if (index >= EMBER) return spaceUnlocked(atlas) ? "" : "Finish Sparkle Land first.";
  if (!index && world.meadow && !world.meadow.peachReady) return `Harvest ${PEACH_GOAL} grass in one minute.`;
  const previous = atlas.routes[index - 1];
  if (previous && !previous.farmed && !hasExtraSite(previous)) return "Harvest grass on " + PORTS[index - 1]!.name + " first.";
  if (index === 1 && world.meadow && world.meadow.depth < 2) return "Raise Metal Mountain to depth 2 in Mud play for the rail tunnel.";
  if (index === 2 && world.meadow && pitSize(world.meadow) < 2) return "Expand the pit once in Mud play to build your airstrip.";
  if (!builderFor(world, index)) return "A free dwarf needs a clear path to the station. Check your mountain friends or wait for construction.";
  return "";
}

export function routeReady(atlas: Atlas, index: number, world: World): boolean {
  const route = atlas.routes[index];
  return !!route && !route.unlocked && !route.build && !route.suitReady && !projectHint(atlas, index, world);
}

export function sendShip(route: Route): boolean {
  if (!route.unlocked || route.phase !== "home" || total(route.hold)) return false;
  route.kits = route.queue.splice(0);
  route.phase = "out";
  route.elapsed = 0;
  return true;
}

export function openRoute(atlas: Atlas, index: number, world: World, wallet: Wallet): boolean {
  const route = atlas.routes[index];
  if (!route || route.unlocked || !routeReady(atlas, index, world) || !pay(world, wallet, routeCost(index, world))) return false;
  if (index < EMBER) {
    route.build = { worker: 0, progress: 0 };
    stepProjects(atlas, world, 0);
    return true;
  }
  route.unlocked = true;
  route.auto = true;
  return sendShip(route);
}

export function hopPortal(atlas: Atlas): boolean {
  const route = atlas.routes[LAST_ISLAND]!;
  if (!route.suitReady || route.unlocked) return false;
  delete route.suitReady;
  route.auto = route.unlocked = true;
  return sendShip(route);
}

export function buildSite(route: Route, site: number, kind: Site, world: Inventory, wallet: Wallet): boolean {
  if (!route.unlocked || !siteKind(kind) || route.sites[site] !== "empty" ||
    [...route.kits, ...route.queue].some(k => k.site === site) || !pay(world, wallet, KITS[kind])) return false;
  route.queue.push({ site, kind });
  return true;
}

export function upgradeDrive(atlas: Atlas, index: number, world: Inventory, wallet: Wallet & { chuteRank: number }) {
  const route = atlas.routes[index];
  if (!route?.unlocked || !atlas.routes[EMBER]?.trips || wallet.chuteRank !== MAX_CHUTE) return false;
  const cost = DRIVES[route.drive];
  if (!cost || !pay(world, wallet, cost)) return false;
  route.drive++;
  return true;
}

export function capacity(route: Route, port: Destination) {
  return port.load * scale(route) * (1 + route.sites.filter(s => s === "depot").length);
}

export function outputRate(route: Route): number {
  let units = 0;
  route.sites.forEach((kind, i) => {
    if (kind !== "works") return;
    units++;
    route.sites.forEach((neighbor, j) => {
      if (neighbor === "windmill" && Math.abs(j % 3 - i % 3) + Math.abs(Math.floor(j / 3) - Math.floor(i / 3)) === 1) units++;
    });
  });
  if (route.farmed) units++;
  return units * scale(route) * (route.color === route.specialty ? 2 : 1);
}

export function tune(route: Route, color: number): boolean {
  if (!route.unlocked || !route.colors.includes(color)) return false;
  route.color = color;
  return true;
}

function produce(route: Route, port: Destination, dt: number) {
  const space = 2 * capacity(route, port) - total(route.stock);
  if (!space) return;
  const amount = route.progress + outputRate(route) * dt;
  const n = Math.min(space, Math.floor(amount + 1e-9));
  route.progress = n === space ? 0 : Math.max(0, amount - n);
  route.stock[route.color]! += n;
}

function loadReturn(route: Route, port: Destination) {
  let room = capacity(route, port);
  // Finish old colors first. Changing specialization never recolors cargo.
  for (let i = 1; i <= route.stock.length && room; i++) {
    const level = (route.color + i) % route.stock.length;
    const n = Math.min(room, route.stock[level]!);
    route.stock[level]! -= n;
    route.hold[level]! += n;
    room -= n;
  }
}

// Freight stores are finite. Home can receive materials with a full tray,
// but the next departure waits for the last gem. Only accepted gems move.
export function stepAtlas(atlas: Atlas, world: Harbor, wallet: Wallet, dt: number,
  accept: (level: number, count: number, overflow: boolean) => number): number {
  if (!(dt > 0) || !Number.isFinite(dt) || !atlas.routes.some(r => r.unlocked)) return 0;
  let arrivals = 0;
  let remaining = Math.min(dt, 7200);
  while (remaining > 0) {
    const part = Math.min(remaining, 1);
    remaining -= part;
    for (let i = 0; i < atlas.routes.length; i++) {
      const index = (atlas.turn + i) % atlas.routes.length;
      const route = atlas.routes[index]!;
      if (!route.unlocked) continue;
      const port = PORTS[index]!;
      let left = part;
      while (true) {
        if (route.phase === "home") {
          // A blocked color must not stop the others from reaching the grinder.
          for (let level = 0; level < route.hold.length; level++) {
            const amount = route.hold[level]!;
            if (!amount) continue;
            const moved = count(accept(level, amount, route.drive > 0), amount);
            route.hold[level]! -= moved;
            route.delivered += moved;
          }
          if (!route.auto || !sendShip(route)) {
            produce(route, port, left);
            break;
          }
        }
        const duration = Math.min(left, port.seconds - route.elapsed);
        produce(route, port, duration);
        route.elapsed += duration;
        left -= duration;
        if (route.elapsed + 1e-8 < port.seconds) break;
        route.elapsed = 0;
        if (route.phase === "out") {
          for (const kit of route.kits) route.sites[kit.site] = kit.kind;
          route.kits = [];
          loadReturn(route, port);
          route.phase = "back";
        } else {
          route.phase = "home";
          route.trips++;
          if (index === 0 && world.meadow) world.meadow.blue = true;
          arrivals++;
          if (port.material === "metal") wallet.metal += port.yield;
          else world[port.material] += port.yield;
        }
      }
    }
    atlas.turn = (atlas.turn + 1) % atlas.routes.length;
  }
  return arrivals;
}
