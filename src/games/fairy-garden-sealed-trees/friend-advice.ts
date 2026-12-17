import { PORTS, projectHint, routeCost } from "./atlas";
import { rankBoost } from "./abilities";
import { mudCost } from "./earthworks";
import { machineDepth, PEACH_GOAL, peachRate } from "./meadow";
import { balloonBoost, balloonStars } from "./monsters";
import { moveInPlan } from "./neighbours";
import { BALLOON_SPOTS, REGION_NAMES } from "./palette";
import type { Visit } from "./places";
import { QUARRIES } from "./quarry";
import type { SaveData } from "./save";
import { canReach, FRIEND_TIPS, hasSlip, MAX_VISITS, METAL_MILESTONE, metalRate, needs, PLAN_COST, PLAN_NAMES, type SliceState } from "./slice";
import { spyClue, spyHint } from "./spy";
import { PAL_IDS, PAL_MAX, PALS } from "./story-friends";
import { upgradeOffer } from "./upgrades";
import { canPrint, DESIGNS, designFound, driverHome, findDesign, printCost, type World } from "./world";
import type { CreatureKind } from "./creatures";

export const TOPICS = ["Friendship", "Speed", "Explore", "Machines", "Blueprints", "Mine"] as const;
export type Topic = typeof TOPICS[number];
export type Destination = Visit | "journal" | "upgrades" | "island-route" | "footprint" | "field" | "blanket" | "shore";
type Tip = { stat: string; line: string; label: string; target: Destination; island?: number };
export type AdviceState = {
  save: SaveData;
  world: World;
  slice: SliceState;
  kinds: CreatureKind[];
  dwarfs: number;
};

// Read live state. Saved world and resident snapshots can be several seconds old.
function friendship({save, world, slice, kinds}: AdviceState, speaker: string): Tip {
  const {count, plots, seats, visitor, action} = moveInPlan(save, world, kinds);
  const id = PAL_IDS.find(id => id === speaker && save.pals[id].met);
  const pal = id ? save.pals[id] : slice.friend;
  const name = id ? PALS[id].name : "Peka";
  const max = id ? PAL_MAX : MAX_VISITS;
  if ((speaker === "peka" || id) && pal.met && pal.visits < max) {
    const gain = (id ? PALS[id].levels : FRIEND_TIPS)[pal.visits]!.gain;
    const next = id === "monkeys" ? "Find the glowing eyes again" : id === "danger" ? "Visit my door in Island adventures" : "Choose New chapter";
    return {stat: name + " · ★" + pal.visits + " of " + max,
      line: next + (pal.wait > 0 ? " after " + Math.ceil(pal.wait) + "s of play" : " now") + " for ★" + (pal.visits + 1) + ". " + gain,
      label: "See who can move in", target: "journal"};
  }
  const occupancy = count + " residents · " + plots + " plots · " + seats + " seats";
  if (!visitor) {
    const game = save.deepest < 1 ? "the first mine floor" : !save.defenseWon ? "Scorch Bug Siege" : !save.clawWon ? "Costume Claw" : "";
    return {stat:occupancy, line:game ? "Beat " + game + " to add two places to every town." :
      "Every town is full. Merge two matching friends at the same level in one town to open a place.",
      label:game ? "Area games" : "Friends", target:game ? "games" : "friends"};
  }
  const plotsNeeded = count + 1 - plots;
  const dig = "dig " + (plotsNeeded === 1 ? "one grass plot" : plotsNeeded + " grass plots");
  if (action === "blanket") return {stat:occupancy, line:"We’ve run out of seats. Lay a blanket for six more." +
    (plots <= count ? " Then " + dig + " for " + visitor.name + "." : " There’s already a plot for " + visitor.name + "."),
    label:"Lay a blanket",target:"blanket"};
  if (action === "field") return {stat:occupancy, line:"There’s a seat for " + visitor.name + ". Use the gold star to " + dig + ".",
    label:"Dig a plot",target:"field"};
  if (!slice.friend.met) return {stat:occupancy, line:"You haven’t met Peka yet. Talk to her by the mine door once and she’ll start taking supplies to your blueprints.", label:"Meet Peka",target:"peka"};
  const sec = Math.ceil(save.journey.wait);
  return {stat: occupancy, line: visitor.name + " has a place here. Wave them in for free" +
    (sec ? " or play on Garden Isle for " + sec + "s. A first hello today saves up to 15s." : " or return to the map to meet them."),
    label: "See " + visitor.name, target: "journal"};
}

function speed({save, world}: AdviceState): Tip {
  const belts = upgradeOffer(world, "belts");
  if (world.belts.length && belts.cost && (!world.meadow || world.meadow.blue)) {
    const cost = belts.cost;
    const missing = deficits(cost, world, save);
    return {stat: world.belts.length + (world.belts.length === 1 ? " belt run · " : " belt runs · ") + belts.effect, line: "Upgrade Faster belts to reach " + belts.next + ". " +
      (missing ? "You still need " + missing + "." : "You have enough for this upgrade."), label: "See upgrades", target: "upgrades"};
  }
  const town = [...BALLOON_SPOTS].sort((a,b) => balloonStars(save.tied[a]) - balloonStars(save.tied[b]))[0]!;
  const tied = save.tied[town], name = REGION_NAMES[town];
  const multiplier = (items: typeof tied) => (balloonBoost(items) * rankBoost(save.ranks[town])).toFixed(2);
  const stat = name + " · " + balloonStars(tied) + " tied stars · ×" + multiplier(tied);
  if (balloonStars(tied) >= 20) return {stat, line: "Every town has the maximum balloon boost. Check your belt and tiller upgrades for more throughput.", label: "Workshop", target: "workshop"};
  const best = [...save.basket].sort((a,b) => b.level - a.level)[0];
  if (best) return {stat, line: "Tie the ★" + best.level + " balloon in your basket to " + name + ". That raises its work multiplier to ×" +
    multiplier([...tied, best]) + ".", label: "Tie balloons", target: "balloons"};
  const next = rankBoost(save.ranks[town]) * (balloonBoost(tied) + .1);
  return {stat, line: "Your basket is empty. Pump a critter into a balloon in the mine, then tie it to " + name +
    ". Even one more star raises that multiplier to ×" + next.toFixed(2) + ".", label: "Enter mine", target: "dig"};
}

function deficits(cost: {metal: number; wood: number; plans: number}, world: World, save: SaveData) {
  return [cost.metal > save.metal && (cost.metal - save.metal) + " metal", cost.wood > world.wood && (cost.wood - world.wood) + " wood",
    cost.plans > world.plans && (cost.plans - world.plans) + (cost.plans - world.plans === 1 ? " plan" : " plans")].filter(Boolean).join(", ");
}

function exploration({save, world}: AdviceState): Tip {
  const atlas = save.atlas;
  const i = atlas.routes.findIndex(route => !route.unlocked);
  const m = world.meadow;
  if (i === 0 && m && !m.peachReady) {
    const n = peachRate(m);
    return {stat: n + "/" + PEACH_GOAL + " grass in the last minute", line: "Pine Key needs " + (PEACH_GOAL - n) +
      " more before old harvests roll off. Tap ripe fields and keep them planted. Each grass tile you clip adds two right away.", label:"See fields", target:"farm"};
  }
  if (i < 0 || !PORTS[i]) {
    const trips = atlas.routes.reduce((n, route) => n + route.trips, 0);
    return {stat: atlas.routes.length + " routes · " + trips + " trips", line:"Every route is open. Pick a destination in the atlas to visit its fields or send a shipment.", label:"World atlas", target:"atlas"};
  }
  const route = atlas.routes[i]!, port = PORTS[i]!;
  const hint = projectHint(atlas, i, world);
  const short = deficits(routeCost(i,world), world, save);
  const line = route.suitReady ? "Your suit is ready. Go to the gem pool for the portal." : route.build ? "Construction is in progress. Check the route for your builder."
    : hint || (short ? "For the " + port.vehicle + " you still need " + short + "." : "The route is ready. Start the " + port.vehicle + " project.");
  return {stat: port.name + " · " + i + " earlier routes open", line, island:i,
    label: route.suitReady ? "Gem pool" : "View route", target: route.suitReady ? "pool" : "island-route"};
}

function machines({save, world, kinds, dwarfs}: AdviceState): Tip {
  const list = world.machines;
  const controls = world.meadow && !world.meadow.blue ? "terraform" : "machines";
  const auto = list.filter(m => m.auto);
  for (const home of ["emerald", "muddy"] as const) {
    const jobs = auto.filter(m => driverHome(m.kind) === home);
    const drivers = kinds.filter(k => k.home === home).length;
    const idle = jobs[drivers];
    if (idle) return {stat: jobs.length + " Auto jobs · " + drivers + " drivers in " + REGION_NAMES[home],
      line: findDesign(idle.kind).name + " #" + idle.id + " has no driver. Drive it yourself or switch off Auto on an earlier " + REGION_NAMES[home] + " job to release a driver.", label:"Find machine", target:controls};
  }
  const manual = list.find(m => !m.auto);
  if (manual) {
    const home = driverHome(manual.kind);
    const available = kinds.filter(k => k.home === home).length - auto.filter(m => driverHome(m.kind) === home).length;
    return {stat:auto.length + "/" + list.length + " on Auto", line:findDesign(manual.kind).name + " #" + manual.id +
      " is manual. " + (available > 0 ? "Turn on Auto. You have a spare driver in " + REGION_NAMES[home] + "." :
        "Keep driving it until you free a driver in " + REGION_NAMES[home] + "."), label:"Machine controls", target:controls};
  }
  if (world.printing) return {stat:Math.floor(world.printing.t * 100) + "% printed", line:"The printer is working on " +
    findDesign(world.printing.kind).name + ". Finish this print before queuing another.", label:"Workshop", target:"workshop"};
  const designs = DESIGNS.filter(d => designFound(world, d.kind));
  const unbuilt = DESIGNS.find(d => !designFound(world,d.kind));
  const clue = spyClue(world, save.deepest);
  const pieces = unbuilt ? world.pieces[unbuilt.kind] : 0;
  if (unbuilt && (clue || !designs.length)) return {
    stat:unbuilt.name + " · " + pieces + "/" + unbuilt.pieces + " pieces at the printer",
    line:spyHint(world, save.deepest), label:clue ? "Find Pip" : "Enter mine", target:clue ? "footprint" : "dig"};
  if (world.meadow && !world.meadow.blue) return {stat:designs.length + " designs collected", line:"The printer still needs Blue soil from Pine Key. Check the boat route to bring it back.", label:"Pine Key", target:"island-route", island:0};
  const d = designs.find(d => !list.some(m => m.kind === d.kind) && canPrint(world,d.kind,save.metal,dwarfs) !== "max");
  if (d) {
    const blocked = canPrint(world,d.kind,save.metal,dwarfs);
    const price = printCost(world,d.kind);
    return {stat:save.metal + "/" + price + " metal · " + d.name, line:blocked === "metal" ? "Mine " + (price - save.metal) + " more metal for this print."
      : blocked === "noDwarfs" ? "A dwarf needs to be free to print this design." : "You have the blueprint and materials. Choose Print at the Workshop.",
      label:blocked === "metal" ? "Mine metal" : "Workshop", target:blocked === "metal" ? "dig" : "workshop"};
  }
  return {stat:list.length ? auto.length + "/" + list.length + " on Auto" : designs.length + " designs collected", line:unbuilt ? "Your next design unlocks at depth " + machineDepth(unbuilt.kind) + ". " + spyHint(world,save.deepest)
    : "All designs are collected. Check which trucks need larger beds before printing more.", label:"Workshop", target:"workshop"};
}

function blueprints({save, slice, world}: AdviceState): Tip {
  const p = slice.blueprints.find(b => b.id === slice.friend.task?.plan) ?? slice.blueprints[0];
  if (p) {
    const left = needs(p);
    const stat = PLAN_NAMES[p.kind] + " #" + p.id + " · still needs " + left.dirt + " dirt and " + left.metal + " metal";
    if (!slice.friend.met) return {stat, line:"Talk to Peka by the mine door to start deliveries. She picks up materials there.", label:"Meet Peka", target:"peka"};
    if (!canReach(world,p)) return {stat,line:"Peka has no clear path. Open a route from the mine to an edge of this plan.",label:"Build plans",target:"plans"};
    const bag = slice.friend.task?.plan === p.id ? slice.friend.carry : {dirt:0,metal:0};
    const dirt = Math.max(0,left.dirt - slice.dirt - bag.dirt), metal = Math.max(0,left.metal - save.metal - bag.metal);
    return dirt || metal ? {stat,line:"Counting stock and Peka’s load, this plan is short " +
      [dirt && dirt + " dirt", metal && metal + " metal"].filter(Boolean).join(" and ") + ". Dig for the missing supplies.",label:"Dig supplies",target:"dig"}
      : {stat,line:"There’s enough in stock or in Peka’s bag for this plan. Watch the deliveries in Build plans.",label:"Build plans",target:"plans"};
  }
  if (hasSlip(slice)) {
    const pace = metalRate(slice);
    const stat = "Boat slip built · " + pace + " metal/min";
    if (slice.boat.phase === "done") return {stat,line:"Your boat passed inspection. Check the next route in the atlas for a destination.",label:"World atlas",target:"atlas"};
    if (slice.boat.phase !== "idle") return {stat,line:slice.boat.phase === "inspect" ? "Compare the boat against its plan. Tap the mismatched parts." : "Check your boat sections and remaining supplies at the slip.",label:"Boat slip",target:"boat"};
    if (slice.friend.visits < 3) return {stat,line:"Peka needs ★3 to start the boat. Her skill is ★" + slice.friend.visits + ".",label:"Visit Peka",target:"peka"};
    return pace < METAL_MILESTONE ? {stat,line:"The boat needs " + METAL_MILESTONE + " metal per minute. Dig ore in quick succession.",label:"Dig for metal",target:"dig"}
      : {stat,line:"The pace is high enough. Peka can begin the boat now.",label:"Boat slip",target:"boat"};
  }
  const kind = save.pals.landBuilt ? "slip" : "land", cost = PLAN_COST[kind];
  return {stat:slice.dirt + " dirt in stock · " + save.metal + " metal", line:"No plans are waiting. Mark " +
    (kind === "land" ? "water beside the shore for a new tile" : "a clear two-by-two boat slip") + ". It needs " + cost.dirt + " dirt" +
    (cost.metal ? " and " + cost.metal + " metal" : "") + ".",label:kind === "land" ? "Plan new shore" : "Build plans",target:kind === "land" ? "shore" : "plans"};
}

function mine({save, world, slice}: AdviceState): Tip {
  const m = world.meadow;
  if (m && save.deepest >= m.depth) {
    const free = Math.max(0, m.mud - (save.expansion.job?.mud ? save.expansion.job.count : 0));
    const price = mudCost(m,"mountain");
    const stat = "Cleared " + save.deepest + " · depth limit " + m.depth + " · " + free + "/" + price + " mud";
    if (m.haul || m.flights.length) return {stat, line:"A mud delivery is moving. Let it land before starting the next mountain lift.", label:"Mud play",target:"mud"};
    if (free >= price) return {stat,line:"Use Raise mountain to open depth " + (m.depth + 1) + ".",label:"Raise mountain",target:"mud"};
    return {stat,line:"You need " + (price - free) + " more mud to raise Metal Mountain. " +
      (m.dirt ? "Tap a Mud Valley friend in the pit to roll dirt into mud." : "The pit is empty. Dig dirt in the mine, then have a Mud Valley friend roll it."),
      label:m.dirt ? "Mud play" : "Dig dirt", target:m.dirt ? "mud" : "dig"};
  }
  const stat = "Cleared " + save.deepest + " · " + slice.helium + " helium · " + save.metal + " metal";
  if (save.deepest === 0) return {stat,line:"Clear floor 1 for Pip’s first blueprint trail. Face each critter and press Pump until it floats away. Look high for helium and low for metal.",label:"Enter mine",target:"dig"};
  const index = QUARRIES.findIndex((q,i) => q.depth <= save.deepest && (save.quarries.best[i]?.loads ?? 0) < q.max);
  const q = QUARRIES[index];
  const best = save.quarries.best[index];
  if (q && !best) return {stat:q.name + " · no completed shift", line:"Start with one excavator beside a seam. Drag one continuous lane or conveyor from it to the lift, then run a shift to start earning imports.",label:"Machine mining",target:"quarries"};
  if (q && best) return {stat:q.name + " · best " + best.loads + "/" + q.max + " loads", line:"Give each seam its own excavator. Keep the paths to the lift short. Deliver at least " + (best.loads + 1) + " loads to raise your imports.",label:"Machine mining",target:"quarries"};
  return {stat,line:"Try depth " + (m ? save.deepest + 1 : 1) + ". " + (slice.helium < 1 ? "Dig the upper tunnels for helium to press another balloon." : "Save a balloon for the last critter. Pump it from the side."),label:"Enter mine",target:"dig"};
}

// Start with this friend's specialty. Returning to the same friend rotates
// to another subject, and any subject can be requested explicitly.
export function suggestedTopic(id: string, state: AdviceState): Topic {
  const preferred: Partial<Record<string, Topic>> = {
    leafy: "Explore", odney: "Friendship", danger: "Blueprints", peka: "Blueprints",
    roku: "Mine", sesseo: "Explore", monkeys: "Machines", tinker: "Machines",
    piglet: "Mine", bunny: "Speed", duckling: "Friendship",
  };
  const previous = TOPICS.findIndex(topic => topic === state.save.journey.lastTip[id]);
  if (previous !== -1) return TOPICS[(previous + 1) % TOPICS.length]!;
  return preferred[id] ?? (state.slice.blueprints.length ? "Blueprints" : "Friendship");
}

export function gardenTip(state: AdviceState, topic: Topic, speaker: string): Tip {
  switch (topic) {
    case "Friendship": return friendship(state,speaker);
    case "Speed": return speed(state);
    case "Explore": return exploration(state);
    case "Machines": return machines(state);
    case "Blueprints": return blueprints(state);
    case "Mine": return mine(state);
  }
}
