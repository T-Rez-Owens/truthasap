import { roadColors, type Circuits } from "./circuits";
import { quote, ROAD_COST } from "./construction";
import { buildableZone, isDarkOcean, regionIndex } from "./geography";
import { buildRoad, canBuildRoad, canUpgradeRoad, removeRoad } from "./roads";
import {
  homeStart, inMap, indexOfTile, machineAt, occupied, searchPath, walkerCanEnter,
  type Pos, type World,
} from "./world";

export type DwarfTool = "road" | "rail" | "remove";
export type DwarfMove = "forward" | "right" | "back" | "left";
type Pose = Pos & { yaw: number };

const STEPS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }] as const;
const OFFSET = { forward: 0, right: 1, back: 2, left: 3 };
const QUARTER = Math.PI / 2;
const SWING = 0.32;

function adjacent(pos: Pos, heading: number): Pos {
  const dir = STEPS[heading % 4]!;
  return { x: pos.x + dir.x, y: pos.y + dir.y };
}

// Movement and placement use exact grid cells. Only the camera interpolates.
// The app checks the dwarf and train unlock before offering this tool.
export class DwarfBuilder {
  pos: Pos;
  pose: Pose;
  tool: DwarfTool = "road";
  progress = 1;
  private heading = 0;
  private motion?: { from: Pose; turn: number; t: number };

  constructor(private readonly world: World, start: Pos) {
    const tile = { x: Math.round(start.x), y: Math.round(start.y) };
    // The fairy may be hovering over water or a building. Land on the
    // closest walkable cell, then search on foot inside this land mass.
    // The world pathfinder includes ferries. A first-person builder should
    // stay on the island where the fairy asked to build, even on a full dock.
    const island = buildableZone(world, tile.x, tile.y) ? regionIndex(tile.x, tile.y) : -1;
    const local = (x: number, y: number) => regionIndex(x, y) === island;
    const origin = searchPath(tile, local, (x, y) => local(x, y) && this.canStand(x, y))?.end ?? homeStart("mountain");
    // Start at the nearest useful vantage point and face the longest
    // clear stretch, so the first swing can lead directly into another.
    const found = searchPath(origin, (x, y) => local(x, y) && this.canStand(x, y), (x, y) => {
      let best = 0;
      for (let i = 0; i < STEPS.length; i++) {
        let at = adjacent({ x, y }, i);
        let length = 0;
        while (length < 4 && (canBuildRoad(world, at.x, at.y) ||
          canUpgradeRoad(world, at.x, at.y, world.traffic.color)) && !occupied(world, at.x, at.y)) {
          length++;
          at = adjacent(at, i);
        }
        if (length > best) {
          this.heading = i;
          best = length;
        }
      }
      return best > 0;
    });
    this.pos = found?.end ?? origin;
    this.pose = { ...this.pos, yaw: this.yaw };
  }

  get yaw(): number { return this.heading * QUARTER; }
  get aim(): Pos { return adjacent(this.pos, this.heading); }
  get busy(): boolean { return !!this.motion || this.progress < 1; }

  cycleColor(circuits: Circuits): boolean {
    const colors = roadColors(circuits);
    const traffic = this.world.traffic;
    traffic.color = colors[(colors.indexOf(traffic.color) + 1) % colors.length]!;
    return colors.length > 1;
  }

  get upgrading(): boolean {
    const { x, y } = this.aim;
    return this.tool === "road" && canUpgradeRoad(this.world, x, y, this.world.traffic.color);
  }

  private canStand(x: number, y: number): boolean {
    return buildableZone(this.world, x, y) && walkerCanEnter(this.world, x, y) && !machineAt(this.world, x, y);
  }

  move(direction: DwarfMove): boolean {
    if (this.busy) return false;
    const next = adjacent(this.pos, this.heading + OFFSET[direction]);
    if (!this.canStand(next.x, next.y)) return false;
    this.motion = { from: this.pose, turn: 0, t: 0 };
    this.pos = next;
    return true;
  }

  turn(delta: number): void {
    if (this.busy || !Number.isInteger(delta) || delta % 4 === 0) return;
    const turns = delta % 4;
    this.motion = { from: this.pose, turn: turns * QUARTER, t: 0 };
    this.heading = (this.heading + turns + 4) % 4;
  }

  problem(wallet: { metal: number }): string | null {
    if (this.motion) return "Finish moving first.";
    if (this.progress < 1) return "Finishing this tile.";
    const { x, y } = this.aim;
    if (!inMap(x, y)) return "Turn back toward the garden.";
    if (isDarkOcean(x, y)) return "Dark ocean. Roads and tracks stop at the shore.";
    const id = indexOfTile(x, y);
    const paved = this.world.paths.has(id);
    if (occupied(this.world, x, y)) return "Wait for a clear tile or pick another spot.";
    if (this.tool === "remove") return paved ? null : "Face a road or track you placed.";
    if (this.world.tracks.has(id)) return "There’s already a track here.";
    if (paved && this.tool === "road" && !this.upgrading) return "This road is already as strong or stronger.";
    if (!paved && !canBuildRoad(this.world, x, y)) return "Face open dirt, grass or mud away from crops and buildings.";
    const { metal } = quote(this.world, ROAD_COST);
    if (!Number.isFinite(wallet.metal) || wallet.metal < metal) return "You need 1 metal or a construction plan.";
    return null;
  }

  build(wallet: { metal: number }): string | null {
    const issue = this.problem(wallet);
    if (issue) return issue;
    const { x, y } = this.aim;
    const id = indexOfTile(x, y);
    if (this.tool === "remove") {
      const error = removeRoad(this.world, x, y);
      if (error) return error;
    } else {
      // Laying track over owned pavement preserves the existing road color.
      if (this.tool === "road" || !this.world.paths.has(id)) {
        const error = buildRoad(this.world, x, y, this.world.traffic.color);
        if (error) return error;
      }
      if (this.tool === "rail") this.world.tracks.add(id);
      const cost = quote(this.world, ROAD_COST);
      this.world.plans -= cost.plans;
      wallet.metal -= cost.metal;
    }
    this.progress = 0;
    return null;
  }

  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.progress = Math.min(1, this.progress + dt / SWING);
    const motion = this.motion;
    if (!motion) return;
    motion.t += dt / (motion.turn ? 0.16 : 0.2);
    const { from, turn, t } = motion;
    if (t >= 1) {
      this.pose = { ...this.pos, yaw: this.yaw };
      this.motion = undefined;
      return;
    }
    const k = t * t * (3 - 2 * t);
    this.pose = {
      x: from.x + (this.pos.x - from.x) * k,
      y: from.y + (this.pos.y - from.y) * k,
      yaw: from.yaw + turn * k,
    };
  }
}
