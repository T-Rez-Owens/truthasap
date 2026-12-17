import { onBelt } from "./belts";
import type { Expansion } from "./expansion";
import { regionIndex } from "./geography";
import { blueprintAt, buildingAt, footprint, settleFriend, type SliceState } from "./slice";
import {
  BUILDINGS, BUILDING_NAMES, buildingGround, buildingSite, indexOfTile, isMudPit, leavesPathsOpen,
  machineCanEnter, neighbors, protectedTile, setBuildingSite, setLand, structureAt,
  terrainAt, type Building, type Pos, type World,
} from "./world";

export type Cargo = { kind: Building; site: Pos | null; island: number }
  | { kind: "slip"; site: Pos; island: number; id: number };
export type DragonGarden = { world: World; slice: SliceState; expansion: Expansion; dragon: boolean };

const same = (a: Pos | null, b: Pos | null) => a === null || b === null ? a === b : a.x === b.x && a.y === b.y;
const sites = Object.keys(BUILDINGS) as Building[];

export function dragonBuildings({ world, slice }: DragonGarden): Cargo[] {
  const island = world.activeIsland;
  const list: Cargo[] = sites.map(kind => ({ kind, site: buildingSite(world, kind, island), island }));
  for (const { x, y, id } of slice.buildings) {
    if (regionIndex(x,y) === island) list.push({ kind:"slip", site:{ x,y }, island, id });
  }
  return list;
}

export function cargoName(cargo: Cargo): string {
  return cargo.kind === "slip" ? "Boat slip #" + cargo.id : BUILDING_NAMES[cargo.kind];
}

export function cargoTiles(cargo: Cargo, spot: Pos) {
  return cargo.kind === "slip" ? footprint("slip",spot.x,spot.y) : [spot];
}

// A carry is only a preview. Recheck its identity and any new deliveries on
// drop or confirmation, so cancel, save and reload always leave a whole town.
export function buildingIssue(garden: DragonGarden, cargo: Cargo, burn = false): string | null {
  const {world, slice, expansion} = garden;
  if (!garden.dragon) return "Dragonling needs to live here first.";
  const {kind, site, island} = cargo;
  if (island !== world.activeIsland) return "Return to the island where you picked up the building.";
  if (kind === "slip") {
    const slip = slice.buildings.find(b => b.id === cargo.id);
    if (!slip || !same(site,slip)) return "That slip has moved. Choose it again.";
    if (burn && slice.buildings.length === 1 && (slice.boat.phase === "building" || slice.boat.phase === "inspect")) {
      return "Finish Peka’s boat or build a second slip before burning this one.";
    }
    return null;
  }
  if (!same(site,buildingSite(world,kind,island)) || (burn && !site)) return "That building has changed. Choose it again.";
  if (island >= 0) return null;
  if ((kind === "pit" || kind === "workshop") && world.belts.some(b => b.kind === (kind === "pit" ? "gem" : "freight"))) {
    return "Remove the " + (kind === "pit" ? "gem" : "freight") + " belts and let their last loads arrive first.";
  }
  if (kind === "mine") {
    if (slice.friend.task) return "Let Peka finish this delivery first.";
    if (world.meadow?.haul?.target === "mountain" || world.meadow?.flights.some(f => f.target === "mountain")) {
      return "Wait for the mountain lift to land.";
    }
  }
  if (kind === "shed" && world.meadow?.haul && !world.meadow.haul.loaded) return "A friend is picking up mud. Wait for them to leave.";
  if (kind === "workshop" && world.paving.job && !world.paving.job.loaded) return "Let the road crew pick up its supplies first.";
  if (expansion.job && kind === (expansion.job.mud ? "shed" : "pit")) return "Wait for the island fill delivery to finish.";
  return null;
}

export function openForBuilding({world, slice, expansion}: DragonGarden, p: Pos, cargo: Cargo): boolean {
  const {x,y} = p;
  const kind = cargo.kind === "slip" ? undefined : cargo.kind;
  if (!buildingGround(world,p,world.activeIsland,kind) || expansion.plan.some(t => same(t,p))) return false;
  const friend = slice.friend;
  return !blueprintAt(slice,x,y) && !buildingAt(slice,x,y) &&
    !(Math.round(friend.x) === x && Math.round(friend.y) === y) && !friend.path.some(t => same(t,p));
}

export function canSetDown(garden: DragonGarden, cargo: Cargo, target: Pos) {
  const { world } = garden;
  return cargoTiles(cargo,target).every(tile => openForBuilding(garden,tile,cargo) &&
    leavesPathsOpen(world,tile.x,tile.y)) &&
    neighbors(target.x,target.y).some(t => machineCanEnter(world,t.x,t.y));
}

// Legacy slips can straddle existing roads, fields and blankets. Only clear
// natural ground beneath them, preserving earlier work and picnic capacity.
function vacateSlip(world: World, cargo: Cargo, at: Pos) {
  for (const {x,y} of cargoTiles(cargo,at)) {
    const key = indexOfTile(x,y);
    if (protectedTile(x,y,world) || isMudPit(world,x,y) || world.paths.has(key) || world.sculpt.has(key) ||
        onBelt(world,x,y) || structureAt(world,x,y) || world.plots.has(key) || world.spots.some(t => t.x === x && t.y === y)) continue;
    if (["dirt","grass","mud"].includes(terrainAt(world,x,y))) setLand(world,{x,y,terrain:"dirt",height:0});
  }
}

export function changeBuilding(garden: DragonGarden, cargo: Cargo, to: Pos | null): string | null {
  const {world,slice} = garden;
  const issue = buildingIssue(garden,cargo,!to);
  if (issue) return issue;
  if (to && !canSetDown(garden,cargo,to)) return "That spot is busy or blocks a path. Try Next spot.";
  if (cargo.kind === "slip") {
    const slip = slice.buildings.find(b => b.id === cargo.id)!;
    vacateSlip(world,cargo,cargo.site);
    if (to) { slip.x = to.x; slip.y = to.y; }
    else slice.buildings = slice.buildings.filter(b => b.id !== cargo.id);
  } else {
    if (!setBuildingSite(world,cargo.kind,to,cargo.island)) return "That site changed. Try another patch of open ground.";
    if (cargo.kind === "mine" && cargo.island < 0) settleFriend(slice,world);
  }
  return null;
}
