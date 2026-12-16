import { searchPath, travel, walkerCanEnter, type World, type Walker, type WorldEvent } from "./world";
import type { Belt } from "./belts";

export const BELT_COST = 6;
export const ROAD_COST = 1;

// A construction plan covers one metal bit. Show the same quote before
// placement and at checkout. Never spend on a rejected site.
export function quote(world: World, cost: number) {
  const plans = Math.min(world.plans, cost);
  const metal = cost - plans;
  const label = [plans && `${plans} plan${plans === 1 ? "" : "s"}`, metal && `${metal} metal`].filter(Boolean).join(" + ");
  return { plans, metal, label };
}

export function builder(world: World, belt: Belt): Walker | undefined {
  return world.walkers.find(w => w.site === belt);
}

export function buildStatus(world: World, belt: Belt): string {
  if (belt.draining) return "Finishing deliveries";
  if ((belt.build ?? 1) >= 1) {
    if (belt.loads[0]?.gems && belt.loads[0].t === 1) return "Waiting for tray space";
    return belt.loads.length ? `${belt.loads.length} in transit` : "Ready";
  }
  const dwarf = builder(world, belt);
  if (!dwarf) return "Queued for a dwarf";
  if (dwarf.path.length) return "Dwarf on the way";
  const done = belt.build ?? 0;
  return `${done < 0.65 ? "Building" : "Wiring"} · ${Math.floor(done * 100)}%`;
}

export function workshopLevels(world: World, levels: number): number {
  for (const w of world.walkers) if (w.site || (w.hauling && w.home === "mountain")) levels -= w.level;
  return Math.max(0, levels);
}

// A job holds one dwarf from dispatch through wiring. Progress belongs to
// the site, so the next available dwarf can finish if the old one merged.
export function construct(world: World, levels: number, boost: number, dt: number, events: WorldEvent[]): number {
  for (const worker of world.walkers) {
    if (worker.site && (!world.belts.includes(worker.site) || worker.site.draining || (worker.site.build ?? 1) >= 1)) {
      delete worker.site;
      worker.path = [];
    }
  }
  let free = workshopLevels(world, levels);
  for (const belt of world.belts) {
    if (belt.draining || belt.build === undefined || belt.build >= 1) continue;
    let worker = builder(world, belt);
    if (!worker) {
      if (free <= 0) continue;
      const candidates = world.walkers.filter(w => w.home === "mountain" && !w.site && !w.hauling && w.level <= free)
        .sort((a, b) => b.level - a.level || a.id - b.id);
      for (const dwarf of candidates) {
        const route = searchPath(dwarf, (x, y) => walkerCanEnter(world, x, y), (x, y) => x === belt.x && y === belt.y);
        if (!route) continue;
        worker = dwarf;
        worker.site = belt;
        worker.path = route.path;
        free -= worker.level;
        break;
      }
    }
    if (!worker) continue;
    if (worker.path.length) {
      travel(world, worker, 2.4, dt);
      continue;
    }
    const work = 5 + 0.5 * (belt.path.length - 1);
    belt.build = Math.min(1, belt.build + dt * (1 + 0.5 * (worker.level - 1)) * boost / work);
    if (belt.build >= 1) {
      delete worker.site;
      events.push({ kind: "wired", x: belt.x, y: belt.y, walker: worker.id });
    }
  }
  return free;
}
