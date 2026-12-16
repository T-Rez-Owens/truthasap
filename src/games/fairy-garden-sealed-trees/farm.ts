import { PORTS } from "./atlas";
import { GRASS } from "./cargo";
import { TRAY_MAX } from "./economy";
import { regionIndex } from "./geography";
import { PEACH_GOAL } from "./meadow";
import { picnicCapacity } from "./picnic";
import { beltSpeed, sunrootGrowthRate, tillWidth, truckCapacity, upgradeOffer } from "./upgrades";
import { cropSeconds, driverSpeed, findDesign, gemFields, maxCopies, type Machine, type Plot, type PlotStage, type World } from "./world";

const STAGES: Record<PlotStage, string> = { wild: "Wild", tilled: "Tilled", growing: "Growing", ripe: "Ripe" };
// In a tie, finish the crop nearest to paying out first.
const TASKS = [
  { stage: "ripe", job: "harvest", kind: "harvester", action: "Harvest" },
  { stage: "tilled", job: "plant", kind: "spreader", action: "Plant" },
  { stage: "wild", job: "till", kind: "tiller", action: "Till" },
] as const;

function plural(n: number, thing: string): string {
  return `${n} ${thing}${n === 1 ? "" : "s"}`;
}

interface Advice {
  stage?: PlotStage;
  heading: string;
  tip: string;
}

function localPlots(world: World) {
  return [...world.plots.values()].filter(p => regionIndex(p.x, p.y) === world.activeIsland);
}

// Existing saves can carry real gems alongside food. Only gems need a
// tray slot. Count the cargo in place, without unloading or copying it.
function cargo(stacks: readonly { gems?: number[] }[]) {
  let food = 0, gems = 0;
  for (const stack of stacks) {
    if (!stack.gems) continue;
    for (const item of stack.gems) {
      if (item === GRASS) food++;
      else gems++;
    }
  }
  return { food, gems, total: food + gems };
}

function cargoLabel(load: ReturnType<typeof cargo>) {
  const food = load.food + " grass";
  return !load.gems ? food : (load.food ? food + " + " : "") + plural(load.gems, "gem");
}

// This is a snapshot of waiting work, not a forecast. Growth needs time,
// not a driver. A covered ripe plot can be picked by the inserter itself.
export function inspectFarm(world: World, trayRoom: number) {
  const trucks = world.machines.filter(m => m.kind === "truck");
  const drivenTrucks = trucks.filter(m => m.auto && m.driver > 0);
  const width = tillWidth(world);
  const seeders = world.upgrades.seeders > 0;
  const belts = world.belts.filter(belt => belt.kind === "gem");
  const { covered } = gemFields(world);
  const freight = { piles: cargo(world.piles), trucks: cargo(trucks), belts: cargo(belts.flatMap(b => b.loads)) };
  const piles = freight.piles.total, hauled = freight.trucks.total, inTransit = freight.belts.total;
  const gemCount = freight.belts.gems + freight.trucks.gems + freight.piles.gems;
  const collectable = !!(freight.trucks.food + freight.piles.food || (trayRoom > 0 && (freight.trucks.gems + freight.piles.gems)));
  const plots = localPlots(world);
  let reach = 0;
  const counts: Record<PlotStage, number> = { wild: 0, tilled: 0, growing: 0, ripe: 0 };
  let fed = 0;
  let feedable = 0;
  let next = Infinity;
  for (const plot of plots) {
    if (covered.has(plot)) reach++;
    counts[plot.stage]++;
    if (plot.stage === "growing") {
      if (plot.fed) fed++;
      else if (seeders && covered.has(plot)) feedable++;
      next = Math.min(next, (1 - plot.grow) * cropSeconds(world, plot));
    }
  }

  const queues = TASKS.map(task => {
    const machines = world.machines.filter(m => m.kind === task.kind);
    const driven = machines.filter(m => m.auto && m.driver > 0);
    const speed = driven.reduce((sum, m) => sum + driverSpeed(m.driver), 0);
    // A wide tiller can work several consecutive wild plots in one pass.
    const capacity = task.kind === "tiller" ? speed * width : speed;
    let waiting = 0;
    for (const plot of plots) {
      if (plot.stage !== task.stage) continue;
      if (covered.has(plot) && (plot.stage === "ripe" || (seeders && plot.stage === "tilled"))) continue;
      const assigned = machines.some(m => (!m.auto || m.driver > 0) && m.job?.kind === task.job &&
        m.job.tx === plot.x && m.job.ty === plot.y);
      if (!assigned) waiting++;
    }
    return { ...task, machines, driven: driven.length, capacity, waiting };
  });

  function deliveryAdvice(): Advice | undefined {
    if (trayRoom < 1 && gemCount && !(piles >= TRAY_MAX && freight.piles.food)) {
      return { heading: "Gem tray full",
        tip: "Run the chute to unload " + plural(gemCount, "gem") + ". Grass can still go straight to the pantry." };
    }
    if (piles >= TRAY_MAX) {
      let remedy: string;
      if (trucks.some(m => m.auto && !m.driver)) {
        remedy = "Make room for an Emerald driver for the unstaffed truck.";
      } else if (drivenTrucks.length) {
        remedy = upgradeOffer(world, "beds").next
          ? "Try Bigger truck beds in Farm upgrades."
          : trucks.length < maxCopies("truck", world) ? "Print another Dumpling Truck."
          : "Add grass belts near piles or pave the truck route.";
      } else if (!trucks.length) remedy = "Print a Dumpling Truck.";
      else remedy = "Put a Dumpling Truck on Auto.";
      return { heading: "The harvesters are waiting", tip: `${cargoLabel(freight.piles)} piled up. Collect by hand to get below ${TRAY_MAX}. ${remedy}` };
    }
  }

  function fieldAdvice(deliveryBlocked: boolean): Advice {
    if (!plots.length) {
      return { heading: "No field plots", tip: "Plan grazing plots on open dirt. Harvest grass to stock the shared pantry." };
    }

    // Resolve queues with no automation first. Otherwise compare the number
    // left per unit of driver speed. All three jobs take the same base time.
    const focus = queues.filter(q => q.waiting > 0 && (!deliveryBlocked || q.stage !== "ripe")).sort((a, b) =>
      !a.capacity || !b.capacity ? Number(!b.capacity) - Number(!a.capacity) || b.waiting - a.waiting
        : b.waiting / b.capacity - a.waiting / a.capacity)[0];
    if (focus) {
      const { stage, action, machines, driven, waiting, kind } = focus;
      const name = findDesign(kind).name;
      const heading = `${plural(waiting, stage + " plot")} waiting`;
      let tip: string;
      if (!machines.length) tip = `${action} by hand or print a ${name}.`;
      else if (machines.some(m => m.auto && !m.driver)) tip = `A ${name} needs a driver. Make room for an Emerald Valley friend.`;
      else if (driven < machines.length) tip = `Switch a ${name} to Auto in Machines.`;
      else if (stage === "wild" && upgradeOffer(world, "width").next) tip = "Choose Wide tillers in Farm upgrades for a wider pass.";
      else if (stage === "wild" && !world.upgrades.soil) tip = "Open Farm upgrades.";
      else if (machines.length < maxCopies(kind, world)) tip = `Print another ${name} in the Workshop.`;
      else tip = `${action} by hand to help, or build roads to speed up trips.`;
      if (stage === "wild" && !world.upgrades.soil) tip += " Permanent soil keeps plots tilled after harvest.";
      if (stage === "ripe") tip += " A grass belt can cut these plots too.";
      if (stage === "tilled") tip += seeders ? " Extend grass belt coverage." : " Belt seeders can automate planting.";
      return { stage, heading, tip };
    }
    if (counts.ripe || counts.wild || counts.tilled) {
      return { heading: "Work assigned", tip: "Every ready plot has a machine assigned or a wired arm in reach." };
    }
    return { stage: "growing", heading: "Waiting for growth", tip: fed < counts.growing
      ? feedable === counts.growing - fed ? "Belt seeders can feed the remaining crops as arms become available."
        : "A Sprinkle Spreader can feed the unfed crops so they grow twice as fast."
      : "All crops are fed. They’re growing at double speed." };
  }

  const meadow = world.meadow;
  const animal = meadow && !meadow.blue;
  const delivery = animal ? undefined : deliveryAdvice();
  const field: Advice = animal ? {
    stage: counts.ripe ? "ripe" : counts.tilled ? "tilled" : counts.wild ? "wild" : "growing",
    heading: meadow.peachReady ? "Pine Key awaits" : "Harvest " + PEACH_GOAL + " grass in a minute",
    tip: meadow.peachReady ? "Visit Pine Key on the planet. Your boat brings Blue soil home."
      : plots.length < 18 ? "Dig dirt in the mine, then use Plan farmland. Piglets roll and carry the mud."
        : "Make room for Bunnies to tend your grass. Tap ripe fields to help.",
  } : fieldAdvice(!!delivery);
  // A blocked delivery can coexist with a tilling or planting backlog.
  const backlog = delivery && (field.stage === "wild" || field.stage === "tilled") ? field : undefined;
  return { total: plots.length, counts, fed, unfed: counts.growing - fed,
    nextSeconds: Number.isFinite(next) ? Math.ceil(next - 1e-8) : null,
    covered: reach, seederReach: seeders ? reach : 0, inTransit, queues, freight, collectable, gemCount,
    trucks, staffed: drivenTrucks.length, hauled, piles, width,
    advice: delivery ?? field, backlog };
}

// The surrounding map panel can be rebuilt between clicks.
const lastPlots = new WeakMap<World, Partial<Record<PlotStage, Plot>>>();
export function nextFarmPlot(world: World, stage: PlotStage): Plot | undefined {
  const history = lastPlots.get(world) ?? {};
  const plots = localPlots(world).filter(p => p.stage === stage);
  if (!plots.length) return undefined;
  const previous = history[stage];
  const next = previous ? plots[plots.indexOf(previous) + 1] ?? plots[0] : plots[0];
  history[stage] = next;
  lastPlots.set(world, history);
  return next;
}

interface FarmActions {
  locate: (plot: Plot) => void;
  build: () => void;
  collect: () => void;
  follow: (id: number | null) => void;
  watching: () => number | null;
  status: (machine: Machine) => string;
}

export function renderFarm(container: HTMLElement, world: World, trayRoom: number, actions: FarmActions): (room: number) => void {
  function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, style: string, label = "") {
    const node = document.createElement(tag);
    node.className = style;
    node.textContent = label;
    parent.append(node);
    return node;
  }
  const title = add(container, "strong", "fgst-guide__title");
  const stages = add(container, "div", "fgst-farm-stages");
  const tiles = (Object.keys(STAGES) as PlotStage[]).map(stage => {
    const label = STAGES[stage];
    const button = add(stages, "button", "fgst-button fgst-farm-stage");
    button.type = "button";
    button.dataset.stage = stage;
    const value = add(button, "strong", "");
    add(button, "span", "", label);
    button.onclick = () => {
      const plot = nextFarmPlot(world, stage);
      if (plot) actions.locate(plot);
    };
    return { stage, button, value };
  });
  add(container, "p", "fgst-shop__note", "Pick a stage to find each plot on the map.");
  const growth = add(container, "p", "fgst-guide__text");
  const guide = add(container, "div", "fgst-mine-guide");
  const heading = add(guide, "strong", "");
  const tip = add(guide, "span", "");
  const backlog = add(guide, "span", "fgst-farm-backlog");
  const crew = add(container, "p", "fgst-shop__note");
  const transport = add(container, "p", "fgst-shop__note");
  const delivery = add(container, "strong", "fgst-guide__text");
  const tools = add(container, "div", "fgst-row");
  const carry = add(tools, "button", "fgst-button fgst-button--small fgst-button--buy", "Collect piles by hand");
  carry.type = "button";
  carry.onclick = actions.collect;
  const open = add(tools, "button", "fgst-button fgst-button--small fgst-button--splash", "Build belts & roads");
  open.type = "button";
  open.onclick = actions.build;
  const manual = add(container, "p", "fgst-shop__note");
  const rows = new Map<number, { watch: HTMLButtonElement; service: HTMLElement }>();

  function refresh(room: number): void {
    const report = inspectFarm(world, room);
    const { total, counts, nextSeconds, advice, covered, queues, trucks, hauled, piles, width, freight } = report;
    const name = PORTS[world.activeIsland]?.name ?? "Garden Isle";
    title.textContent = `${name} · ${plural(total, "grazing plot")}` + (nextSeconds == null ? "" : ` · Next ripe in ${nextSeconds}s`);
    for (const { stage, button, value } of tiles) {
      const n = counts[stage];
      value.textContent = String(n);
      button.disabled = !n;
      button.dataset.focus = String(stage === advice.stage || stage === report.backlog?.stage);
      button.setAttribute("aria-label", `${STAGES[stage]} · ${plural(n, "plot")}` + (n ? " · Find next" : ""));
    }
    growth.textContent = `Growing · ${report.fed} fed · ${report.unfed} unfed`
      + (world.upgrades.sunroot ? ` · Sunroot ×${sunrootGrowthRate(world.upgrades.sunroot)}` : "");
    heading.textContent = advice.heading;
    tip.textContent = advice.tip;
    backlog.hidden = !report.backlog;
    backlog.textContent = report.backlog ? `${report.backlog.heading}. ${report.backlog.tip}` : "";
    if (world.meadow && !world.meadow.blue) {
      crew.textContent = plural(world.walkers.filter(w => w.home === "emerald").length, "Emerald friend") + " tending pastures";
      transport.textContent = `Shared pantry · ${world.picnic.food} food · ${picnicCapacity(world)} picnic seats`;
      delivery.hidden = tools.hidden = manual.hidden = true;
      return;
    }
    const [harvest, plant, till] = queues.map(q => `${q.driven}/${q.machines.length}`);
    crew.textContent = `All islands on Auto · Tillers ${till}${width > 1 ? " (" + width + " wide)" : ""} · Spreaders ${plant} · Harvesters ${harvest} · Trucks ${report.staffed}/${trucks.length}`;
    const reach = world.upgrades.seeders ? "Seeder & inserter reach" : "Inserter reach";
    transport.textContent = `${reach} here · ${covered}/${total} plots · Shared pantry · ${world.picnic.food} food`;
    delivery.textContent = `All islands · ${cargoLabel(freight.piles)} in piles · ${cargoLabel(freight.belts)} on belts at ${beltSpeed(world)} tiles/s` +
      (trucks.length ? ` · ${cargoLabel(freight.trucks)} on trucks · ${truckCapacity(world)} per truck` : "") +
      (report.gemCount ? ` · ${room}/${TRAY_MAX} tray slots free` : "");
    carry.hidden = !piles && !hauled;
    carry.disabled = !report.collectable;
    manual.hidden = !!trucks.length && trucks.every(truck => truck.auto);
    manual.textContent = !trucks.length ? "Click piles to collect. Print a Dumpling Truck to automate pickup."
      : "Drive to a pile and press Space. Press Space beside the pool to unload grass into the pantry.";
    for (const truck of trucks) {
      let row = rows.get(truck.id);
      if (!row) {
        const line = add(container, "div", "fgst-farm-truck");
        const watch = add(line, "button", "fgst-button fgst-button--small");
        watch.type = "button";
        watch.onclick = () => actions.follow(actions.watching() === truck.id ? null : truck.id);
        row = { watch, service: add(line, "span", "fgst-shop__note") };
        rows.set(truck.id, row);
      }
      const following = actions.watching() === truck.id;
      const label = following ? "Stop following" : "Watch Dumpling Truck";
      row.watch.textContent = label + (trucks.length > 1 ? ` #${truck.id}` : "");
      row.watch.setAttribute("aria-pressed", String(following));
      row.service.textContent = actions.status(truck);
    }
  }
  refresh(trayRoom);
  return refresh;
}
