// The home land's first slice of Sealed Trees:
// - Blueprints you drag onto the map. Land and buildings only show up when a
//   friend or a machine brings the dirt and metal for them. Nothing grows by
//   itself.
// - Peka, a mouse tinkerer who lives by the mine door.
//   Talking with her is optional, but every visit grows her Tinkerer skill
//   and she shares a tip that really works.
// - Stock that the robot mine fills: dirt, helium bubbles and sparkles.
//   Metal lives in the main save, next to what the dwarfs mine.
// - The boat build at the boat slip: Peka builds it a section at a time, and
//   you spot the silly parts she used (pancakes for tires) against the plan.

import { buildableZone } from "./geography";
import { facingFor, type Facing } from "./iso";
import {
  serviceSite, structureAt, indexOfTile, inMap, isMudPit, neighbors, newWorld, protectedTile, searchPath, setLand, terrainAt, walkerCanEnter,
  type Pos, type World,
} from "./world";

// ---------- blueprints ----------

export type PlanKind = "land" | "slip";
export const PLAN_KINDS: readonly PlanKind[] = ["land", "slip"];

export const PLAN_NAMES: Record<PlanKind, string> = {
  land: "New land",
  slip: "Boat slip",
};

// What one blueprint needs brought to it before it shows up.
export const PLAN_COST: Record<PlanKind, { dirt: number; metal: number }> = {
  land: { dirt: 2, metal: 0 },
  slip: { dirt: 4, metal: 6 },
};

// How many tiles across a blueprint covers.
export const PLAN_SIZE: Record<PlanKind, number> = { land: 1, slip: 2 };

export const MAX_BLUEPRINTS = 40;

export interface Blueprint {
  id: number;
  kind: PlanKind;
  // The top tile; a boat slip also covers the tiles to its right and below.
  x: number;
  y: number;
  dirt: number;
  metal: number;
}

export interface PlacedBuilding {
  id: number;
  kind: "slip";
  x: number;
  y: number;
}

// ---------- Peka ----------

export const FRIEND_NAME = "Peka";
export const MAX_VISITS = 5;
// Seconds of play between visits that grow Peka's skill.
export const VISIT_SECONDS = 60;
const WALK_SPEED = 2;
const LOAD_SECONDS = 0.6;

export interface Haul {
  plan: number;
  stage: "fetch" | "deliver";
}

export interface Friend {
  met: boolean;
  visits: number;
  // Seconds until her next visit can grow her skill.
  wait: number;
  x: number;
  y: number;
  facing: Facing;
  path: Pos[];
  task: Haul | null;
  carry: { dirt: number; metal: number };
  pause: number;
}

// Her Tinkerer level is the number of visits so far.
export function tinkerLevel(friend: Friend): number {
  return friend.met ? Math.min(MAX_VISITS, friend.visits) : 0;
}

export function carryRoom(friend: Friend): number {
  return tinkerLevel(friend) >= 2 ? 2 : 1;
}

export function canTinker(friend: Friend): boolean {
  return tinkerLevel(friend) >= 3;
}

export function buildSpeed(friend: Friend): number {
  return tinkerLevel(friend) >= 4 ? 1.25 : 1;
}

export function sillyCount(friend: Friend): number {
  return tinkerLevel(friend) >= 5 ? 2 : 3;
}

// What Peka says on each visit. Every tip is true in this game.
export const FRIEND_TIPS: readonly { story: string; gain: string; tip: string }[] = [
  {
    story: "You stopped to talk! Most folks walk right past the mine door. I'll carry dirt and metal to any new ground you plan.",
    gain: "Peka will carry dirt and metal to your blueprints.",
    tip: "I fetch every load from the mine door, so blueprints you lay near the mine fill up fastest.",
  },
  {
    story: "When I was small I watched boats sail from a faraway shore. I've wanted to build one ever since. Bigger loads mean more shore, sooner.",
    gain: "Peka carries two loads at a time now.",
    tip: "Helium bubbles float up to the top rows of the mine, and metal ore sinks to the bottom. Dig straight down the middle and your robot passes both.",
  },
  {
    story: "I'm a real Tinkerer now! Lay out a boat slip by the mine and I can finally start our boat. Just keep metal and sparkles coming.",
    gain: "Peka is a Tinkerer now, and can build the boat at a boat slip.",
    tip: "Your robot presses a balloon from 1 helium, 1 metal and 1 sparkle. Press spares before a deep dive so a critter never catches you empty.",
  },
  {
    story: "I get excited and grab whatever's closest. Pancakes look a lot like tires when you're in a hurry! Thanks for catching my mix-ups.",
    gain: "Peka builds boat sections a quarter faster.",
    tip: "Each boat section takes 4 metal and 2 sparkles, used a bit at a time. Keep that much in stock and I never stop to wait.",
  },
  {
    story: "The boat is almost ready for the dark ocean. Whatever is out there, I'm glad I get to find it with you.",
    gain: "Peka mixes up fewer parts: two silly ones a section instead of three.",
    tip: "Every pewter dwarf who moves in mines more metal for you, even while you play somewhere else. Two dwarfs bring it twice as fast as one.",
  },
];

// Where Peka lives and fetches loads: a tile next to the mine door.
export function depotTile(world: World): Pos {
  const mine = serviceSite(world, "mine");
  const spot = neighbors(mine.x, mine.y).find((pos) => walkerCanEnter(world, pos.x, pos.y));
  return spot ?? { x: mine.x + 1, y: mine.y };
}

function newFriend(): Friend {
  const home = depotTile(newWorld());
  return { met: false, visits: 0, wait: 0, x: home.x, y: home.y, facing: "sw", path: [], task: null, carry: { dirt: 0, metal: 0 }, pause: 0 };
}

export type TalkResult = { kind: "met" | "grew"; level: number } | { kind: "busy"; wait: number } | { kind: "max" };

// Talk with Peka. The first talk meets her, and later ones grow her skill
// once each VISIT_SECONDS.
export function talkToFriend(slice: SliceState): TalkResult {
  const friend = slice.friend;
  if (!friend.met) {
    friend.met = true;
    friend.visits = 1;
    friend.wait = VISIT_SECONDS;
    return { kind: "met", level: 1 };
  }
  if (friend.visits >= MAX_VISITS) return { kind: "max" };
  if (friend.wait > 0) return { kind: "busy", wait: friend.wait };
  friend.visits += 1;
  friend.wait = VISIT_SECONDS;
  return { kind: "grew", level: tinkerLevel(friend) };
}

// ---------- the boat ----------

export interface BoatPart {
  id: string;
  name: string;
  silly: string;
  // Where it sits in the boat picture (380 by 260), and how close a click counts.
  x: number;
  y: number;
  r: number;
}

export interface BoatSection {
  name: string;
  parts: readonly BoatPart[];
}

export const BOAT_SECTIONS: readonly BoatSection[] = [
  {
    name: "Hull",
    parts: [
      { id: "hull", name: "hull", silly: "a giant baguette", x: 190, y: 186, r: 30 },
      { id: "stripe", name: "stripe", silly: "a licorice rope", x: 310, y: 159, r: 14 },
      { id: "portLeft", name: "back porthole", silly: "a cucumber slice", x: 120, y: 176, r: 15 },
      { id: "portRight", name: "front porthole", silly: "a lemon slice", x: 262, y: 176, r: 15 },
    ],
  },
  {
    name: "Wheels",
    parts: [
      { id: "wheelBack", name: "back tire", silly: "a stack of pancakes", x: 96, y: 210, r: 26 },
      { id: "wheelFront", name: "front tire", silly: "a stack of pancakes", x: 286, y: 210, r: 26 },
      { id: "axle", name: "axle", silly: "a breadstick", x: 190, y: 212, r: 16 },
      { id: "fender", name: "mudguard", silly: "a taco shell", x: 96, y: 183, r: 16 },
    ],
  },
  {
    name: "Cabin",
    parts: [
      { id: "cabin", name: "cabin", silly: "a slice of cake", x: 197, y: 140, r: 22 },
      { id: "window", name: "window", silly: "a cracker", x: 169, y: 118, r: 13 },
      { id: "door", name: "door", silly: "a chocolate bar", x: 226, y: 133, r: 13 },
      { id: "chimney", name: "chimney", silly: "a carrot", x: 239, y: 76, r: 14 },
    ],
  },
  {
    name: "Mast and sail",
    parts: [
      { id: "mast", name: "mast", silly: "a pretzel rod", x: 193, y: 60, r: 12 },
      { id: "sail", name: "sail", silly: "a tortilla chip", x: 222, y: 62, r: 20 },
      { id: "flag", name: "flag", silly: "a strip of bacon", x: 208, y: 20, r: 13 },
      { id: "nest", name: "lookout", silly: "a muffin", x: 193, y: 38, r: 11 },
    ],
  },
  {
    name: "Finishing touches",
    parts: [
      { id: "rudder", name: "rudder", silly: "a waffle", x: 34, y: 184, r: 15 },
      { id: "anchor", name: "anchor", silly: "a pretzel", x: 336, y: 182, r: 14 },
      { id: "ring", name: "life ring", silly: "a donut", x: 190, y: 174, r: 13 },
      { id: "horn", name: "horn", silly: "an ice cream cone", x: 158, y: 86, r: 12 },
    ],
  },
];

export const BOAT_METAL = 4;
export const BOAT_SPARKLES = 2;
export const BOAT_SECONDS = 60;
// Metal coming in, per minute, before Peka will start the boat.
export const METAL_MILESTONE = 3;
const RATE_BUCKETS = 12;
const BUCKET_SECONDS = 10;

export type BoatPhase = "idle" | "building" | "inspect" | "done";

export interface BoatState {
  phase: BoatPhase;
  section: number;
  // How far the section in hand is built, 0 to 1.
  progress: number;
  // Parts used on the section in hand.
  metal: number;
  sparkles: number;
  stalled: boolean;
  // Silly parts in the section waiting to be spotted, and the ones found.
  silly: string[];
  found: string[];
}

// ---------- the whole slice ----------

export interface SliceState {
  dirt: number;
  helium: number;
  sparkles: number;
  blueprints: Blueprint[];
  buildings: PlacedBuilding[];
  nextId: number;
  friend: Friend;
  boat: BoatState;
  // Metal mined in each of the last few ten-second spans, newest last.
  metalLog: number[];
  logT: number;
}

export function newSlice(): SliceState {
  return {
    dirt: 0,
    helium: 0,
    sparkles: 0,
    blueprints: [],
    buildings: [],
    nextId: 1,
    friend: newFriend(),
    boat: { phase: "idle", section: 0, progress: 0, metal: 0, sparkles: 0, stalled: false, silly: [], found: [] },
    metalLog: [],
    logT: 0,
  };
}

export function footprint(kind: PlanKind, x: number, y: number): Pos[] {
  const size = PLAN_SIZE[kind];
  const tiles: Pos[] = [];
  for (let dy = 0; dy < size; dy += 1) {
    for (let dx = 0; dx < size; dx += 1) tiles.push({ x: x + dx, y: y + dy });
  }
  return tiles;
}

export function blueprintAt(slice: SliceState, x: number, y: number): Blueprint | undefined {
  return slice.blueprints.find((plan) => footprint(plan.kind, plan.x, plan.y).some((pos) => pos.x === x && pos.y === y));
}

export function buildingAt(slice: SliceState, x: number, y: number): PlacedBuilding | undefined {
  return slice.buildings.find((building) => footprint(building.kind, building.x, building.y).some((pos) => pos.x === x && pos.y === y));
}

export type PlanCheck = "ok" | "taken" | "notWater" | "notGround" | "full" | "edge";

// Whether a blueprint can go here. New land goes on open water; buildings go
// on flat open ground.
export function canPlan(slice: SliceState, world: World, kind: PlanKind, x: number, y: number): PlanCheck {
  if (slice.blueprints.length >= MAX_BLUEPRINTS) return "full";
  for (const pos of footprint(kind, x, y)) {
    if (!inMap(pos.x, pos.y)) return "edge";
    // The garden's own painted plan (Gem works) and the plans here never share a tile.
    if (blueprintAt(slice, pos.x, pos.y) || buildingAt(slice, pos.x, pos.y) || world.planned.has(indexOfTile(pos.x, pos.y))) return "taken";
    if (!tileFits(world, kind, pos.x, pos.y)) return kind === "land" ? "notWater" : "notGround";
  }
  return "ok";
}

export function addBlueprint(slice: SliceState, world: World, kind: PlanKind, x: number, y: number): Blueprint | null {
  if (canPlan(slice, world, kind, x, y) !== "ok") return null;
  const plan: Blueprint = { id: slice.nextId, kind, x, y, dirt: 0, metal: 0 };
  slice.nextId += 1;
  slice.blueprints.push(plan);
  return plan;
}

// Lay new-land blueprints over every open-water tile in a dragged box.
export function planBox(slice: SliceState, world: World, from: Pos, to: Pos): number {
  let made = 0;
  for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y += 1) {
    for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x += 1) {
      if (addBlueprint(slice, world, "land", x, y)) made += 1;
    }
  }
  return made;
}

export function removeBlueprint(slice: SliceState, id: number): Blueprint | null {
  const plan = slice.blueprints.find((item) => item.id === id);
  if (!plan) return null;
  slice.blueprints = slice.blueprints.filter((item) => item.id !== id);
  // Whatever was brought goes back in stock.
  slice.dirt += plan.dirt;
  return plan;
}

export function needs(plan: Blueprint): { dirt: number; metal: number } {
  const cost = PLAN_COST[plan.kind];
  return { dirt: Math.max(0, cost.dirt - plan.dirt), metal: Math.max(0, cost.metal - plan.metal) };
}

export function planDone(plan: Blueprint): boolean {
  const left = needs(plan);
  return left.dirt === 0 && left.metal === 0;
}

export type SliceEventKind = "built" | "delivered" | "stalled" | "sectionBuilt" | "boatDone";

export interface SliceEvent {
  kind: SliceEventKind;
  plan?: PlanKind;
  x?: number;
  y?: number;
}

// Whether one tile still suits a plan of this kind, ignoring other plans.
function tileFits(world: World, kind: PlanKind, x: number, y: number): boolean {
  if (!inMap(x, y)) return false;
  const terrain = terrainAt(world, x, y);
  if (!buildableZone(world, x, y)) return false;
  if (kind === "land") return terrain === "water" && !protectedTile(x, y, world) && !isMudPit(world, x, y);
  return !structureAt(world, x, y) && (terrain === "dirt" || terrain === "grass" || terrain === "mud" || terrain === "field" || terrain === "road");
}

// Blueprints whose ground changed some other way (mud play, the garden's own
// crew, a machine) no longer fit and are put away. Dirt brought goes back in
// stock. Returns how many were put away.
export function tidyPlans(slice: SliceState, world: World): number {
  let dropped = 0;
  for (const plan of [...slice.blueprints]) {
    if (footprint(plan.kind, plan.x, plan.y).every((pos) => tileFits(world, plan.kind, pos.x, pos.y))) continue;
    removeBlueprint(slice, plan.id);
    dropped += 1;
  }
  return dropped;
}

// A saved idle Peka belongs beside the current mine, even when her old
// doorstep is still walkable. Leave a valid delivery uninterrupted.
export function settleFriend(slice: SliceState, world: World): void {
  const friend = slice.friend;
  if (friend.task && walkerCanEnter(world, Math.round(friend.x), Math.round(friend.y))) return;
  const home = depotTile(world);
  friend.x = home.x;
  friend.y = home.y;
  friend.path = [];
}

// Finish a blueprint: new land appears, or the building goes up.
function finish(slice: SliceState, world: World, plan: Blueprint, events: SliceEvent[]): void {
  slice.blueprints = slice.blueprints.filter((item) => item.id !== plan.id);
  if (plan.kind === "land") {
    setLand(world, { x: plan.x, y: plan.y, terrain: "dirt", height: 0 });
  } else {
    slice.buildings.push({ id: plan.id, kind: plan.kind, x: plan.x, y: plan.y });
  }
  events.push({ kind: "built", plan: plan.kind, x: plan.x, y: plan.y });
}

// A machine raised new land on a tile: if a blueprint was waiting there, the
// machine brought its dirt, so the blueprint is done.
export function machineBuiltLand(slice: SliceState, x: number, y: number): boolean {
  const plan = slice.blueprints.find((item) => item.kind === "land" && item.x === x && item.y === y);
  if (!plan) return false;
  slice.blueprints = slice.blueprints.filter((item) => item.id !== plan.id);
  return true;
}

// Where Peka stands to work on a blueprint: on it or next to it.
function standGoal(world: World, plan: Blueprint): (x: number, y: number) => boolean {
  const tiles = footprint(plan.kind, plan.x, plan.y);
  return (x, y) => walkerCanEnter(world, x, y) && tiles.some((pos) => Math.abs(pos.x - x) + Math.abs(pos.y - y) <= 1);
}

function pathTo(world: World, from: Pos, goal: (x: number, y: number) => boolean): Pos[] | null {
  const found = searchPath(from, (x, y) => walkerCanEnter(world, x, y), goal);
  return found ? found.path : null;
}

// Whether Peka can walk from the mine door to a spot next to this blueprint.
export function canReach(world: World, plan: Blueprint): boolean {
  return pathTo(world, depotTile(world), standGoal(world, plan)) !== null;
}

// The blueprint Peka should work on next: one she can reach that still needs
// something in stock, nearest the mine first.
function pickJob(slice: SliceState, world: World, metal: number): Blueprint | null {
  const depot = depotTile(world);
  let best: Blueprint | null = null;
  let bestSteps = Number.POSITIVE_INFINITY;
  for (const plan of slice.blueprints) {
    const left = needs(plan);
    const useful = (left.dirt > 0 && slice.dirt > 0) || (left.metal > 0 && metal > 0);
    if (!useful) continue;
    const path = pathTo(world, depot, standGoal(world, plan));
    if (!path) continue;
    if (path.length < bestSteps) {
      bestSteps = path.length;
      best = plan;
    }
  }
  return best;
}

function walk(friend: Friend, dt: number): void {
  let travel = WALK_SPEED * dt;
  while (travel > 0 && friend.path.length > 0) {
    const next = friend.path[0];
    if (!next) break;
    const dx = next.x - friend.x;
    const dy = next.y - friend.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.001) friend.facing = facingFor(dx, dy);
    if (distance <= travel) {
      friend.x = next.x;
      friend.y = next.y;
      friend.path.shift();
      travel -= distance;
    } else {
      friend.x += (dx / distance) * travel;
      friend.y += (dy / distance) * travel;
      travel = 0;
    }
  }
}

// Peka hauls dirt and metal from the mine door to the blueprints.
function stepFriend(slice: SliceState, world: World, stock: { metal: number }, dt: number, events: SliceEvent[]): void {
  const friend = slice.friend;
  if (!friend.met) return;
  friend.wait = Math.max(0, friend.wait - dt);
  if (friend.pause > 0) {
    friend.pause -= dt;
    return;
  }
  if (friend.path.length > 0) {
    walk(friend, dt);
    return;
  }
  const here = { x: Math.round(friend.x), y: Math.round(friend.y) };
  const depot = depotTile(world);
  const task = friend.task;
  const plan = task ? slice.blueprints.find((item) => item.id === task.plan) : undefined;
  if (!task || !plan) {
    // Nothing in hand: put back anything carried, then look for a job.
    slice.dirt += friend.carry.dirt;
    stock.metal += friend.carry.metal;
    friend.carry = { dirt: 0, metal: 0 };
    friend.task = null;
    const job = pickJob(slice, world, stock.metal);
    if (job) {
      friend.task = { plan: job.id, stage: "fetch" };
      friend.path = pathTo(world, here, (x, y) => x === depot.x && y === depot.y) ?? [];
    } else if (here.x !== depot.x || here.y !== depot.y) {
      friend.path = pathTo(world, here, (x, y) => x === depot.x && y === depot.y) ?? [];
    }
    return;
  }
  if (task.stage === "fetch") {
    const left = needs(plan);
    let room = carryRoom(friend);
    const dirt = Math.min(room, left.dirt, slice.dirt);
    room -= dirt;
    const metal = Math.min(room, left.metal, stock.metal);
    if (dirt + metal === 0) {
      friend.task = null;
      return;
    }
    slice.dirt -= dirt;
    stock.metal -= metal;
    friend.carry = { dirt, metal };
    const path = pathTo(world, here, standGoal(world, plan));
    if (!path) {
      friend.task = null;
      return;
    }
    task.stage = "deliver";
    friend.path = path;
    friend.pause = LOAD_SECONDS;
    return;
  }
  // Deliver.
  const cost = PLAN_COST[plan.kind];
  const dirt = Math.min(friend.carry.dirt, cost.dirt - plan.dirt);
  const metal = Math.min(friend.carry.metal, cost.metal - plan.metal);
  plan.dirt += dirt;
  plan.metal += metal;
  friend.carry = { dirt: friend.carry.dirt - dirt, metal: friend.carry.metal - metal };
  friend.task = null;
  friend.pause = LOAD_SECONDS;
  events.push({ kind: "delivered", plan: plan.kind, x: plan.x, y: plan.y });
  if (planDone(plan)) finish(slice, world, plan, events);
}

// Danger's portal: hop loads from stock straight onto the blueprint nearest
// the mine that still needs them, skipping the one Peka is working on. A
// load is one dirt, or one metal when carryMetal is on.
export function portalHop(slice: SliceState, world: World, stock: { metal: number }, loads: number, carryMetal: boolean): SliceEvent[] {
  const events: SliceEvent[] = [];
  const depot = depotTile(world);
  const busy = slice.friend.task?.plan;
  const wanted = (plan: Blueprint): boolean => {
    const left = needs(plan);
    return (left.dirt > 0 && slice.dirt > 0) || (carryMetal && left.metal > 0 && stock.metal > 0);
  };
  const plan = slice.blueprints
    .filter((item) => item.id !== busy && wanted(item))
    .sort((a, b) => Math.hypot(a.x - depot.x, a.y - depot.y) - Math.hypot(b.x - depot.x, b.y - depot.y))[0];
  if (!plan) return events;
  for (let i = 0; i < loads; i += 1) {
    const left = needs(plan);
    if (left.dirt > 0 && slice.dirt > 0) {
      slice.dirt -= 1;
      plan.dirt += 1;
    } else if (carryMetal && left.metal > 0 && stock.metal > 0) {
      stock.metal -= 1;
      plan.metal += 1;
    } else break;
  }
  events.push({ kind: "delivered", plan: plan.kind, x: plan.x, y: plan.y });
  if (planDone(plan)) finish(slice, world, plan, events);
  return events;
}

// ---------- metal rate ----------

export function recordMetal(slice: SliceState, amount: number): void {
  if (amount <= 0) return;
  if (slice.metalLog.length === 0) slice.metalLog.push(0);
  const last = slice.metalLog.length - 1;
  slice.metalLog[last] = (slice.metalLog[last] ?? 0) + amount;
}

// Metal coming in per minute, over the last two minutes.
export function metalRate(slice: SliceState): number {
  const total = slice.metalLog.reduce((sum, value) => sum + value, 0);
  return (total * 60) / (RATE_BUCKETS * BUCKET_SECONDS);
}

function stepLog(slice: SliceState, dt: number): void {
  slice.logT += dt;
  if (slice.metalLog.length === 0) slice.metalLog.push(0);
  while (slice.logT >= BUCKET_SECONDS) {
    slice.logT -= BUCKET_SECONDS;
    slice.metalLog.push(0);
    while (slice.metalLog.length > RATE_BUCKETS) slice.metalLog.shift();
  }
}

// ---------- the boat build ----------

export function hasSlip(slice: SliceState): boolean {
  return slice.buildings.some((building) => building.kind === "slip");
}

export type BoatCheck = "ok" | "noSlip" | "notMet" | "notTinkerer" | "slowMetal" | "busy" | "done";

export function canStartBoat(slice: SliceState): BoatCheck {
  if (slice.boat.phase === "done") return "done";
  if (slice.boat.phase !== "idle") return "busy";
  if (!hasSlip(slice)) return "noSlip";
  if (!slice.friend.met) return "notMet";
  if (!canTinker(slice.friend)) return "notTinkerer";
  if (metalRate(slice) < METAL_MILESTONE) return "slowMetal";
  return "ok";
}

export function startBoat(slice: SliceState): BoatCheck {
  const check = canStartBoat(slice);
  if (check !== "ok") return check;
  slice.boat = { phase: "building", section: 0, progress: 0, metal: 0, sparkles: 0, stalled: false, silly: [], found: [] };
  return "ok";
}

// How many parts a section has used by the time it is this far built. Parts
// go in evenly: metal and sparkles take turns.
function partsDue(progress: number): { metal: number; sparkles: number } {
  const total = BOAT_METAL + BOAT_SPARKLES;
  const due = Math.min(total, Math.floor(progress * total) + 1);
  const sparkles = Math.min(BOAT_SPARKLES, Math.floor((due * BOAT_SPARKLES) / total));
  return { metal: due - sparkles, sparkles };
}

function pickSilly(section: BoatSection, count: number, random: () => number): string[] {
  const ids = section.parts.map((part) => part.id);
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = ids[i];
    const b = ids[j];
    if (a !== undefined && b !== undefined) {
      ids[i] = b;
      ids[j] = a;
    }
  }
  return ids.slice(0, Math.min(count, ids.length));
}

function stepBoat(slice: SliceState, stock: { metal: number }, dt: number, random: () => number, events: SliceEvent[]): void {
  const boat = slice.boat;
  if (boat.phase !== "building") return;
  const section = BOAT_SECTIONS[boat.section];
  if (!section) return;
  // Take the parts this much building needs, if they are in stock.
  const due = partsDue(boat.progress);
  while (boat.metal < due.metal && stock.metal > 0) {
    stock.metal -= 1;
    boat.metal += 1;
  }
  while (boat.sparkles < due.sparkles && slice.sparkles > 0) {
    slice.sparkles -= 1;
    boat.sparkles += 1;
  }
  const short = boat.metal < due.metal || boat.sparkles < due.sparkles;
  if (short) {
    if (!boat.stalled) events.push({ kind: "stalled" });
    boat.stalled = true;
    return;
  }
  boat.stalled = false;
  boat.progress = Math.min(1, boat.progress + (dt * buildSpeed(slice.friend)) / BOAT_SECONDS);
  if (boat.progress >= 1 && boat.metal >= BOAT_METAL && boat.sparkles >= BOAT_SPARKLES) {
    boat.phase = "inspect";
    boat.silly = pickSilly(section, sillyCount(slice.friend), random);
    boat.found = [];
    events.push({ kind: "sectionBuilt" });
  }
}

// What a section still needs before it is built.
export function boatPartsLeft(slice: SliceState): { metal: number; sparkles: number } {
  const boat = slice.boat;
  if (boat.phase !== "building") return { metal: 0, sparkles: 0 };
  return { metal: BOAT_METAL - boat.metal, sparkles: BOAT_SPARKLES - boat.sparkles };
}

export type SpotResult = { kind: "found"; part: BoatPart; left: number } | { kind: "fine"; part: BoatPart } | { kind: "miss" } | { kind: "sectionDone"; part: BoatPart } | { kind: "boatDone"; part: BoatPart };

// Click on Peka's boat, in boat picture spots. Finding a silly part swaps it
// for the real one. When all are found, the section is done.
export function spotPart(slice: SliceState, x: number, y: number): SpotResult {
  const boat = slice.boat;
  const section = BOAT_SECTIONS[boat.section];
  if (boat.phase !== "inspect" || !section) return { kind: "miss" };
  let hit: BoatPart | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (const part of section.parts) {
    const distance = Math.hypot(part.x - x, part.y - y);
    if (distance <= part.r && distance / part.r < best) {
      best = distance / part.r;
      hit = part;
    }
  }
  if (!hit) return { kind: "miss" };
  if (!boat.silly.includes(hit.id) || boat.found.includes(hit.id)) return { kind: "fine", part: hit };
  boat.found.push(hit.id);
  const left = boat.silly.length - boat.found.length;
  if (left > 0) return { kind: "found", part: hit, left };
  boat.section += 1;
  boat.silly = [];
  boat.found = [];
  boat.progress = 0;
  boat.metal = 0;
  boat.sparkles = 0;
  if (boat.section >= BOAT_SECTIONS.length) {
    boat.phase = "done";
    return { kind: "boatDone", part: hit };
  }
  boat.phase = "building";
  return { kind: "sectionDone", part: hit };
}

// ---------- balloons ----------

export function canPressBalloon(slice: SliceState, metal: number): boolean {
  return slice.helium >= 1 && slice.sparkles >= 1 && metal >= 1;
}

// What a balloon is still missing, as words.
export function balloonMissing(slice: SliceState, metal: number): string[] {
  const missing: string[] = [];
  if (slice.helium < 1) missing.push("helium");
  if (metal < 1) missing.push("metal");
  if (slice.sparkles < 1) missing.push("a sparkle");
  return missing;
}

export function pressBalloon(slice: SliceState, stock: { metal: number }): boolean {
  if (!canPressBalloon(slice, stock.metal)) return false;
  slice.helium -= 1;
  slice.sparkles -= 1;
  stock.metal -= 1;
  return true;
}

// ---------- each frame ----------

export function stepSlice(
  slice: SliceState,
  world: World,
  stock: { metal: number },
  dt: number,
  random: () => number = Math.random,
): SliceEvent[] {
  const events: SliceEvent[] = [];
  stepLog(slice, dt);
  stepFriend(slice, world, stock, dt, events);
  stepBoat(slice, stock, dt, random, events);
  return events;
}

// ---------- saving ----------

const isSliceRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const count = (value: unknown, max = 9999): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0;
const int = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;

export function saveSlice(slice: SliceState): SliceState {
  const friend = slice.friend;
  return {
    ...slice,
    blueprints: slice.blueprints.map((plan) => ({ ...plan })),
    buildings: slice.buildings.map((building) => ({ ...building })),
    // Peka is saved standing at the mine door; a load she carried goes back in stock.
    friend: { ...friend, path: [], task: null, carry: { dirt: 0, metal: 0 }, pause: 0 },
    dirt: slice.dirt + friend.carry.dirt,
    boat: { ...slice.boat, silly: [...slice.boat.silly], found: [...slice.boat.found] },
    metalLog: [],
    logT: 0,
  };
}

export function parseSlice(raw: unknown): SliceState {
  const fresh = newSlice();
  if (!isSliceRecord(raw)) return fresh;
  const planIds = new Set<number>();
  const blueprints: Blueprint[] = [];
  for (const item of Array.isArray(raw.blueprints) ? raw.blueprints : []) {
    if (!isSliceRecord(item) || (item.kind !== "land" && item.kind !== "slip")) continue;
    const id = count(item.id, 1e9);
    if (planIds.has(id)) continue;
    const x = int(item.x, NaN);
    const y = int(item.y, NaN);
    if (!inMap(x, y)) continue;
    planIds.add(id);
    const cost = PLAN_COST[item.kind];
    blueprints.push({ id, kind: item.kind, x, y, dirt: Math.min(cost.dirt, count(item.dirt)), metal: Math.min(cost.metal, count(item.metal)) });
    if (blueprints.length >= MAX_BLUEPRINTS) break;
  }
  const buildings: PlacedBuilding[] = [];
  for (const item of Array.isArray(raw.buildings) ? raw.buildings : []) {
    if (!isSliceRecord(item) || item.kind !== "slip") continue;
    const x = int(item.x, NaN);
    const y = int(item.y, NaN);
    if (!inMap(x, y)) continue;
    buildings.push({ id: count(item.id, 1e9), kind: "slip", x, y });
  }
  const maxId = Math.max(0, ...blueprints.map((plan) => plan.id), ...buildings.map((building) => building.id));
  const friend = fresh.friend;
  if (isSliceRecord(raw.friend)) {
    friend.met = raw.friend.met === true;
    friend.visits = friend.met ? Math.max(1, Math.min(MAX_VISITS, count(raw.friend.visits))) : 0;
    friend.wait = Math.min(VISIT_SECONDS, count(raw.friend.wait));
  }
  const boat = fresh.boat;
  if (isSliceRecord(raw.boat)) {
    const phase = raw.boat.phase;
    if (phase === "idle" || phase === "building" || phase === "inspect" || phase === "done") boat.phase = phase;
    boat.section = Math.min(BOAT_SECTIONS.length, count(raw.boat.section));
    if (boat.section >= BOAT_SECTIONS.length) boat.phase = "done";
    const progress = raw.boat.progress;
    boat.progress = typeof progress === "number" && Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    boat.metal = Math.min(BOAT_METAL, count(raw.boat.metal));
    boat.sparkles = Math.min(BOAT_SPARKLES, count(raw.boat.sparkles));
    const section = BOAT_SECTIONS[boat.section];
    const ids = new Set(section?.parts.map((part) => part.id) ?? []);
    const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && ids.has(id)) : []);
    boat.silly = [...new Set(list(raw.boat.silly))];
    boat.found = [...new Set(list(raw.boat.found))].filter((id) => boat.silly.includes(id));
    if (boat.phase === "inspect" && boat.silly.length === 0) boat.phase = "building";
  }
  return {
    ...fresh,
    dirt: count(raw.dirt),
    helium: count(raw.helium),
    sparkles: count(raw.sparkles),
    blueprints,
    buildings,
    nextId: Math.max(count(raw.nextId, 1e9), maxId + 1),
    friend,
    boat,
  };
}
