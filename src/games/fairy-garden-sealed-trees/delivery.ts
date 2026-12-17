import { mudFriend } from "./creatures";
import { transit } from "./geography";
// Walking to a building or a water tile ends on adjacent, solid ground.
// The live walker's path is also the route displayed in the planner.
import { facingFor } from "./iso";
import { tileSpeed } from "./roads";
import { serviceSite, searchPath, walkerCanEnter, type Pos, type Walker, type World } from "./world";

export const beside = (p: Pos, target: Pos) => Math.abs(p.x - target.x) + Math.abs(p.y - target.y) === 1;

export function eligible(world: World, worker: Walker): boolean {
  return worker.home === "muddy" && mudFriend(worker.kind) && !worker.site && world.rockCarrier !== worker.id;
}

export function availableHauler(world: World): Walker | undefined {
  return world.walkers.find(w => !w.hauling && eligible(world, w));
}

export function routeTo(world: World, from: Pos, target: Pos) {
  const start = { x: Math.round(from.x), y: Math.round(from.y) };
  const enter = (x: number, y: number) => walkerCanEnter(world, x, y);
  if (!enter(start.x, start.y)) return null;
  const result = searchPath(start, enter, (x, y) => beside({ x, y }, target));
  if (!result) return null;
  // A walking recruit can be between tiles. Finish the current edge before
  // turning, including when a save resumes just short of a pickup or drop.
  const next = result.path[0];
  if ((from.x !== start.x || from.y !== start.y) &&
      (!next || (next.x !== from.x && next.y !== from.y))) result.path.unshift(start);
  return result;
}

export function findCarrier(world: World, source: Pos = serviceSite(world, "pit")) {
  for (const worker of world.walkers) {
    if (worker.hauling || !eligible(world, worker)) continue;
    const pickup = routeTo(world, worker, source);
    if (pickup) return { worker, pickup };
  }
  return null;
}

export function assign(worker: Walker, path: Pos[]): void {
  worker.hauling = true;
  worker.spot = null;
  worker.digging = false;
  worker.path = path;
}

// Spend elapsed time edge by edge, returning any remainder for the next leg.
// Half a step on each surface keeps road/rail bonuses identical online and
// offline, even when a single tick crosses a long stretch of mixed terrain.
export function walk(world: World, worker: Walker, seconds: number): number {
  const speed = 2.5;
  while (seconds > 0 && worker.path.length) {
    const to = worker.path[0]!;
    const ride = transit(worker, to, seconds);
    if (ride !== null) {
      if (worker.aboard) return 0;
      worker.path.shift();
      seconds = ride;
      continue;
    }
    const dx = to.x - worker.x, dy = to.y - worker.y;
    const fromSpeed = tileSpeed(world, to.x - Math.sign(dx), to.y - Math.sign(dy));
    const toSpeed = tileSpeed(world, to.x, to.y);
    const duration = Math.hypot(dx, dy) * (0.5 / fromSpeed + 0.5 / toSpeed) / speed;
    worker.facing = facingFor(dx, dy);
    if (seconds < duration) {
      worker.x += dx * seconds / duration;
      worker.y += dy * seconds / duration;
      return 0;
    }
    worker.x = to.x;
    worker.y = to.y;
    worker.path.shift();
    seconds -= duration;
  }
  return seconds;
}
