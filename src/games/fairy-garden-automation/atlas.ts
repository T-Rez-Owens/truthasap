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
  maxColor: number;
  material: Material;
  yield: number;
  seconds: number;
  load: number;
  cost: Price;
  trips: number;
}

export const PORTS: readonly Destination[] = [
  { name: "Pine Key", vehicle: "Boat", industry: "Timber mill", specialty: 2, maxColor: 2,
    material: "wood", yield: 2, seconds: 6, load: 12, cost: { metal: 2, wood: 0, plans: 0 }, trips: 0 },
  { name: "Copper Cay", vehicle: "Train", industry: "Copper mine", specialty: 3, maxColor: 3,
    material: "metal", yield: 2, seconds: 6, load: 18, cost: { metal: 6, wood: 6, plans: 0 }, trips: 2 },
  { name: "Cloudtop", vehicle: "Plane", industry: "Drafting tower", specialty: 4, maxColor: 4,
    material: "plans", yield: 1, seconds: 5, load: 16, cost: { metal: 12, wood: 10, plans: 0 }, trips: 3 },
  { name: "Ember", vehicle: "Rocket", industry: "Sun forge", specialty: 5, maxColor: 5,
    material: "metal", yield: 4, seconds: 8, load: 32, cost: { metal: 24, wood: 18, plans: 10 }, trips: 5 },
  { name: "Frostbloom", vehicle: "Rocket", industry: "Crystal garden", specialty: 6, maxColor: 6,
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
type Wallet = { metal: number };
interface Kit { site: number; kind: Site }
type Phase = "home" | "out" | "back";
export interface Route {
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

export function readAtlas(raw?: unknown): Atlas {
  const data = record(raw);
  const routes = PORTS.map((port, index): Route => {
    const entry = record(Array.isArray(data.routes) ? data.routes[index] : null);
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
      const n = Array.isArray(v) && level <= port.maxColor ? count(v[level], max) : 0;
      max -= n;
      return n;
    });
    const cap = port.load * (1 + sites.filter(s => s === "depot").length) * 8 ** drive;
    return {
      unlocked, drive, auto: r.auto === true, trips: count(r.trips), delivered: count(r.delivered),
      color: typeof r.color === "number" && r.color >= 0 && r.color <= port.maxColor && Number.isInteger(r.color)
        ? r.color : port.specialty,
      sites, kits: phase === "out" ? readKits(r.kits) : [], queue: readKits(r.queue),
      phase, elapsed: typeof r.elapsed === "number" && r.elapsed >= 0 && r.elapsed < port.seconds ? r.elapsed : 0,
      stock: readGems(r.stock, cap * 2), hold: readGems(r.hold, phase === "out" ? 0 : cap),
      progress: typeof r.progress === "number" && r.progress >= 0 && r.progress < 1 ? r.progress : 0,
    };
  });
  const remainder = GEM_LADDER.map((_, l) => Array.isArray(data.remainder) ? count(data.remainder[l], 2) : 0);
  return { routes, turn: count(data.turn, routes.length - 1), remainder, condensed: count(data.condensed) };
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

export function sendShip(route: Route): boolean {
  if (!route.unlocked || route.phase !== "home" || total(route.hold)) return false;
  route.kits = route.queue.splice(0);
  route.phase = "out";
  route.elapsed = 0;
  return true;
}

export function openRoute(atlas: Atlas, index: number, world: Inventory, wallet: Wallet): boolean {
  const route = atlas.routes[index];
  if (!route || route.unlocked || needsTrips(atlas, index) || !pay(world, wallet, PORTS[index]!.cost)) return false;
  route.unlocked = true;
  route.auto = true;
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
  if (!route?.unlocked || !atlas.routes[3]?.trips || wallet.chuteRank !== MAX_CHUTE) return false;
  const cost = DRIVES[route.drive];
  if (!cost || !pay(world, wallet, cost)) return false;
  route.drive++;
  return true;
}

export function capacity(route: Route, port: Destination) {
  return port.load * scale(route) * (1 + route.sites.filter(s => s === "depot").length);
}

export function outputRate(route: Route, port: Destination): number {
  let units = 0;
  route.sites.forEach((kind, i) => {
    if (kind !== "works") return;
    units++;
    route.sites.forEach((neighbor, j) => {
      if (neighbor === "windmill" && Math.abs(j % 3 - i % 3) + Math.abs(Math.floor(j / 3) - Math.floor(i / 3)) === 1) units++;
    });
  });
  return units * scale(route) * (route.color === port.specialty ? 2 : 1);
}

export function tune(route: Route, index: number, color: number): boolean {
  if (!route.unlocked || !GEM_LADDER[color] || color > PORTS[index]!.maxColor) return false;
  route.color = color;
  return true;
}

function produce(route: Route, port: Destination, dt: number) {
  const space = 2 * capacity(route, port) - total(route.stock);
  if (!space) return;
  const amount = route.progress + outputRate(route, port) * dt;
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
export function stepAtlas(atlas: Atlas, world: Inventory, wallet: Wallet, dt: number,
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
