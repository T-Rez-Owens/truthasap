// The excavator works one load at a time. All inputs (including previews)
// share the same reach, terrain and obstruction checks.
import { onBelt } from "./belts";
import { atPit, canRaiseMountain, raiseMountain } from "./earthworks";
import { buildableZone, growthReserve } from "./geography";
import { facingFor } from "./iso";
import {
  BALLOON_POSTS, baseTile, structureAt, inMap, indexOfTile, isExcavator, machineCanEnter, neighbors,
  occupied, protectedTile, setLand, terrainAt, type Machine, type Pos, type World,
} from "./world";

export const CAPACITY = 3;
export const REACH = 2.8;
const BEDROCK = -2;
const PEAK = 3;

export function relief(world: World, p: Pos): number {
  return inMap(p.x, p.y) ? world.sculpt.get(indexOfTile(p.x, p.y)) ?? 0 : 0;
}

// A new tile of beach costs one load. It has just one load of loose soil
// above the sea bed, so moving the shoreline cannot multiply material.
function floorAt(at: Pos): number {
  return baseTile(at.x, at.y).terrain === "water" ? -1 : BEDROCK;
}

export function problem(world: World, machine: Machine, at: Pos, operation: "scoop" | "dump"): string | null {
  if (!isExcavator(machine.kind) || !world.machines.includes(machine) || machine.auto) return "Drive an excavator yourself.";
  if (machine.path.length || machine.job) return "Stop moving to use the bucket.";
  const { x, y } = at;
  if (!inMap(x, y)) return "That's outside the garden.";
  if (!buildableZone(world, x, y)) return "Dark ocean is too deep for fill. Build the crossing first.";
  if (Math.round(machine.x) === x && Math.round(machine.y) === y) return "Aim beside your tracks.";
  if (Math.hypot(x - machine.x, y - machine.y) > REACH) return "Drive closer to reach that tile.";
  const loads = machine.bucket ?? 0;
  if (operation === "dump" && !loads) return "Scoop some soil first.";
  if (operation === "scoop" && loads >= CAPACITY) return "Bucket full. Dump a load first.";
  const index = indexOfTile(x, y);
  if (world.paths.has(index) || onBelt(world, x, y)) return "Keep roads, tracks and belts clear.";
  if (occupied(world, x, y)) return "That tile is busy. Try an empty spot.";
  const terrain = terrainAt(world, x, y);
  if (terrain === "rock" && world.meadow && operation === "dump" && !structureAt(world, x, y) &&
    !(x === BALLOON_POSTS.mountain.x && y === BALLOON_POSTS.mountain.y)) {
    return canRaiseMountain(world) ? null : "Finish mud deliveries and leave water beside Metal Mountain.";
  }
  if (protectedTile(x, y, world)) return "Keep buildings, roads, rocks and balloon posts clear.";
  if (terrain === "water" && operation === "dump") {
    if (world.meadow && growthReserve(x, y)) return "Reserved for Mud Valley and Metal Mountain.";
    return neighbors(x, y).some(p => machineCanEnter(world, p.x, p.y)) ? null : "Choose water touching the shore.";
  }
  if (terrain === "grass") return "Clip the grass for food first.";
  if (terrain !== "dirt" && terrain !== "mud") return "Choose dirt or mud.";
  const level = relief(world, at);
  if (operation === "dump" && level >= PEAK) return "This mound is full.";
  if (operation === "scoop" && level <= floorAt(at)) {
    if (!atPit(world, x, y) || !world.meadow) return "Down to bedrock. Try the mud pit.";
    if (!world.meadow.dirt) return "Pit empty. Dig dirt in the mine.";
  }
  return null;
}

function setRelief(world: World, at: Pos, level: number): void {
  const index = indexOfTile(at.x, at.y);
  if (level) world.sculpt.set(index, level);
  else world.sculpt.delete(index);
}

export function scoop(world: World, machine: Machine, at: Pos): string | null {
  const error = problem(world, machine, at, "scoop");
  if (error) return error;
  if (relief(world, at) <= floorAt(at) && world.meadow) world.meadow.dirt--;
  else setRelief(world, at, relief(world, at) - 1);
  machine.bucket = (machine.bucket ?? 0) + 1;
  machine.facing = facingFor(at.x - machine.x, at.y - machine.y);
  return null;
}

export function dump(world: World, machine: Machine, at: Pos): string | null {
  const error = problem(world, machine, at, "dump");
  if (error) return error;
  const { x, y } = at;
  const terrain = terrainAt(world, x, y);
  if (terrain === "water") setLand(world, { x, y, terrain: "dirt", height: 0 });
  else if (terrain === "rock" && world.meadow) raiseMountain(world);
  else setRelief(world, at, relief(world, at) + 1);
  machine.bucket = (machine.bucket ?? 0) - 1;
  machine.facing = facingFor(x - machine.x, y - machine.y);
  return null;
}

// Save tile coordinates independently of map width. Rebuild on top of the
// restored island, before trees and paving cover the underlying soil.
export interface Contour extends Pos { level: number }

export function restoreRelief(world: World, raw: unknown): void {
  if (!Array.isArray(raw)) return;
  for (const p of raw) {
    if (!p || !inMap(p.x, p.y) || protectedTile(p.x, p.y, world)) continue;
    if (!Number.isInteger(p.level) || p.level < floorAt(p) || p.level > PEAK) continue;
    const terrain = terrainAt(world, p.x, p.y);
    if (terrain === "dirt" || terrain === "grass" || terrain === "mud") setRelief(world, p, p.level);
  }
}
