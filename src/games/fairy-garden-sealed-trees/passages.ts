import { sendShip, type Atlas } from "./atlas";
import { ISLES, STATIONS, regionIndex } from "./geography";
import { assign, walk } from "./delivery";
import { indexOfTile, plotAt, protectedTile, searchPath, setLand, walkerCanEnter, type World } from "./world";

// Workers travel to the station before starting. The reservation belongs
// to the project, so reconnecting or merging a worker never charges twice.
export function builderFor(world: World, index: number) {
  const stop = STATIONS[index]!;
  for (const w of world.walkers) {
    if (w.home !== "mountain" || w.hauling || w.site || w.id === world.rockCarrier) continue;
    const route = searchPath(w, (x, y) => walkerCanEnter(world, x, y), (x, y) => x === stop.x && y === stop.y);
    if (route) return { w, path: route.path };
  }
}

export function stepProjects(atlas: Atlas, world: World, seconds: number) {
  for (let i = 0; i < ISLES.length; i++) {
    const r = atlas.routes[i]!;
    const job = r.build;
    if (!job) continue;
    let worker = world.walkers.find(w => w.id === job.worker && w.hauling && w.project === i);
    if (!worker) {
      const next = builderFor(world, i);
      if (!next) { job.worker = 0; continue; }
      worker = next.w;
      job.worker = worker.id;
      worker.project = i;
      assign(worker, next.path);
    }
    const stop = STATIONS[i]!;
    if (worker.path.some(p => !walkerCanEnter(world, p.x, p.y))) {
      delete worker.hauling;
      delete worker.project;
      worker.path = [];
      job.worker = 0;
      continue;
    }
    const remaining = walk(world, worker, seconds);
    if (!remaining || worker.x !== stop.x || worker.y !== stop.y) continue;
    job.progress += remaining * (1 + 0.25 * (worker.level - 1)) / (5 + i);
    if (job.progress < 1 - 1e-9) continue;
    delete worker.project;
    delete worker.hauling;
    delete r.build;
    if (i === 4) {
      r.suitReady = true;
      continue;
    }
    r.unlocked = r.auto = true;
    sendShip(r);
  }
}

export function visitedMask(atlas: Atlas): number {
  let mask = 0;
  for (let i = 0; i < ISLES.length; i++) if (atlas.routes[i]?.trips) mask |= 1 << i;
  return mask;
}

// Seed ordinary editable tiles once. Harvesting, road building, deliveries
// and machines operate over the same collections and clock as the home farm.
export function connectGardens(atlas: Atlas, world: World): void {
  for (let i = 0; i < ISLES.length; i++) {
    const route = atlas.routes[i]!;
    if (!route.trips) continue;
    const bit = 1 << i;
    const center = ISLES[i]!;
    if (!(world.opened & bit)) {
      world.opened |= bit;
      for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
        const x = center.x + dx, y = center.y + dy;
        if (regionIndex(x, y) !== i || protectedTile(x, y, world)) continue;
        // A scalloped cove with a walking path to every public building.
        const mountain = dx <= -3 && dy <= -2;
        if (!mountain && dx ** 2 + dy ** 2 > 39 + 3 * Math.sin(i + dx - dy)) continue;
        const field = (dx >= 1 && dx <= 3 && dy >= -3 && dy <= -1) || (dx === 1 && dy === 1);
        const grass = (dx === 4 && dy === -1) || (dx === 2 && dy === -4);
        const mud = dx <= -3 && dy >= 1;
        const terrain = field ? "field" : grass ? "grass" : mountain ? "rock" : mud ? "mud" : "dirt";
        setLand(world, { x, y, terrain, height: mountain ? 1 : 0 });
        if (field) {
          const ripe = dy === 1 || dy === -1;
          Object.assign(plotAt(world, x, y)!, { soil: route.specialty, stage: ripe ? "ripe" : "wild", fed: ripe, grow: ripe ? 1 : 0 });
        } else if (dy === 4 && (dx === 2 || dx === 3)) {
          world.trees.set(indexOfTile(x, y), { x, y, grow: 1 });
        }
      }
    }
    if (world.harvested & bit) route.farmed = true;
  }
}
