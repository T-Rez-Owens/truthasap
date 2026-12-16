import { TRAY_MAX } from "./economy";
import { looseGems } from "./haul";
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

// This is a snapshot of waiting work, not a forecast. Growth needs time,
// not a driver. A covered ripe plot can be picked by the inserter itself.
export function inspectFarm(world: World, trayRoom: number) {
  const trucks = world.machines.filter(m => m.kind === "truck");
  const drivenTrucks = trucks.filter(m => m.auto && m.driver > 0);
  const hauled = trucks.reduce((n, m) => n + m.gems.length, 0);
  const piles = looseGems(world);
  const width = tillWidth(world);
  const seeders = world.upgrades.seeders > 0;
  const belts = world.belts.filter(belt => belt.kind === "gem");
  const { covered } = gemFields(world);
  const inTransit = belts.reduce((total, belt) => total + belt.loads.reduce((n, load) => n + (load.gems?.length ?? 0), 0), 0);
  const counts: Record<PlotStage, number> = { wild: 0, tilled: 0, growing: 0, ripe: 0 };
  let fed = 0;
  let feedable = 0;
  let next = Infinity;
  for (const plot of world.plots.values()) {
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
    for (const plot of world.plots.values()) {
      if (plot.stage !== task.stage) continue;
      if (covered.has(plot) && (plot.stage === "ripe" || (seeders && plot.stage === "tilled"))) continue;
      const assigned = machines.some(m => (!m.auto || m.driver > 0) && m.job?.kind === task.job &&
        m.job.tx === plot.x && m.job.ty === plot.y);
      if (!assigned) waiting++;
    }
    return { ...task, machines, driven: driven.length, capacity, waiting };
  });

  function deliveryAdvice(): Advice | undefined {
    if (trayRoom < 1 && (counts.ripe || inTransit || piles || hauled)) {
      return { stage: counts.ripe ? "ripe" : undefined, heading: "Gem tray full",
        tip: "Spend gems or run the chute to make room for the next harvest." };
    }
    if (piles >= TRAY_MAX) {
      let remedy: string;
      if (trucks.some(m => m.auto && !m.driver)) {
        remedy = "Recruit an Emerald driver for the unstaffed truck.";
      } else if (drivenTrucks.length) {
        remedy = upgradeOffer(world, "beds").next
          ? "Try Bigger truck beds in Farm upgrades."
          : trucks.length < maxCopies("truck", world) ? "Print another Dumpling Truck."
          : "Add gem belts near piles or pave the truck route.";
      } else if (!trucks.length) remedy = "Print a Dumpling Truck.";
      else remedy = "Put a Dumpling Truck on Auto.";
      return { heading: "The harvesters are waiting", tip: `${piles} piled up. Collect by hand to get below ${TRAY_MAX}. ${remedy}` };
    }
  }

  function fieldAdvice(deliveryBlocked: boolean): Advice {
    if (!world.plots.size) {
      return { heading: "No field plots", tip: "Use Terraform to turn open ground into a gem field." };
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
      else if (machines.some(m => m.auto && !m.driver)) tip = `A ${name} needs a driver. Recruit an Emerald Valley friend.`;
      else if (driven < machines.length) tip = `Switch a ${name} to Auto in Machines.`;
      else if (stage === "wild" && upgradeOffer(world, "width").next) tip = "Choose Wide tillers in Farm upgrades for a wider pass.";
      else if (stage === "wild" && !world.upgrades.soil) tip = "Open Farm upgrades.";
      else if (machines.length < maxCopies(kind, world)) tip = `Print another ${name} in the Workshop.`;
      else tip = `${action} by hand to help, or build roads to speed up trips.`;
      if (stage === "wild" && !world.upgrades.soil) tip += " Permanent soil keeps plots tilled after harvest.";
      if (stage === "ripe") tip += " A gem belt can pick these plots too.";
      if (stage === "tilled") tip += seeders ? " Extend gem belt coverage." : " Belt seeders can automate planting.";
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
    heading: meadow.peachReady ? "Pine Key awaits" : "Grow 100 Peach in a minute",
    tip: meadow.peachReady ? "Visit Pine Key on the planet. Your boat brings Blue soil home."
      : world.plots.size < 18 ? "Choose Fields in Mud play. Piglets splash new plots into the sea."
        : "Recruit Bunnies in Mud play to sow, feed and pick more Peach. Tap ripe flowers to help.",
  } : fieldAdvice(!!delivery);
  // A blocked delivery can coexist with a tilling or planting backlog.
  const backlog = delivery && (field.stage === "wild" || field.stage === "tilled") ? field : undefined;
  return { total: world.plots.size, counts, fed, unfed: counts.growing - fed,
    nextSeconds: Number.isFinite(next) ? Math.ceil(next - 1e-8) : null,
    covered: covered.size, seederReach: seeders ? covered.size : 0, inTransit, queues,
    trucks, staffed: drivenTrucks.length, hauled, piles, width,
    advice: delivery ?? field, backlog };
}

// The surrounding map panel can be rebuilt between clicks.
const lastPlots = new WeakMap<World, Partial<Record<PlotStage, Plot>>>();
export function nextFarmPlot(world: World, stage: PlotStage): Plot | undefined {
  const history = lastPlots.get(world) ?? {};
  const plots = [...world.plots.values()].filter(p => p.stage === stage);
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
  const title = add(container, "strong", "fga-guide__title");
  const stages = add(container, "div", "fga-farm-stages");
  const tiles = (Object.keys(STAGES) as PlotStage[]).map(stage => {
    const label = STAGES[stage];
    const button = add(stages, "button", "fga-button fga-farm-stage");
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
  add(container, "p", "fga-shop__note", "Pick a stage to find each plot on the map.");
  const growth = add(container, "p", "fga-guide__text");
  const guide = add(container, "div", "fga-mine-guide");
  const heading = add(guide, "strong", "");
  const tip = add(guide, "span", "");
  const backlog = add(guide, "span", "fga-farm-backlog");
  const crew = add(container, "p", "fga-shop__note");
  const transport = add(container, "p", "fga-shop__note");
  const delivery = add(container, "strong", "fga-guide__text");
  const tools = add(container, "div", "fga-row");
  const carry = add(tools, "button", "fga-button fga-button--small fga-button--buy", "Collect piles by hand");
  carry.type = "button";
  carry.onclick = actions.collect;
  const open = add(tools, "button", "fga-button fga-button--small fga-button--splash", "Build belts & roads");
  open.type = "button";
  open.onclick = actions.build;
  const manual = add(container, "p", "fga-shop__note");
  const rows = new Map<number, { watch: HTMLButtonElement; service: HTMLElement }>();

  function refresh(room: number): void {
    const report = inspectFarm(world, room);
    const { total, counts, nextSeconds, advice, covered, inTransit, queues, trucks, hauled, piles, width } = report;
    title.textContent = `Gem farm · ${plural(total, "plot")}` + (nextSeconds == null ? "" : ` · Next ripe in ${nextSeconds}s`);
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
      const stored = world.meadow.basket.reduce((sum, n) => sum + n, 0);
      crew.textContent = plural(world.walkers.filter(w => w.home === "emerald").length, "Emerald friend") + " tending flowers";
      transport.textContent = `${stored} in the harvest basket · Spend sparkle in the Shop to make room.`;
      delivery.hidden = tools.hidden = manual.hidden = true;
      return;
    }
    const [harvest, plant, till] = queues.map(q => `${q.driven}/${q.machines.length}`);
    crew.textContent = `Driven on Auto · Tillers ${till}${width > 1 ? " (" + width + " wide)" : ""} · Spreaders ${plant} · Harvesters ${harvest} · Trucks ${report.staffed}/${trucks.length}`;
    const reach = world.upgrades.seeders ? "Seeder & inserter reach" : "Inserter reach";
    transport.textContent = `${reach} · ${covered}/${total} plots · ${plural(inTransit, "gem")} on belts at ${beltSpeed(world)} tiles/s · ${room}/${TRAY_MAX} tray slots free`;
    delivery.textContent = `${piles} in piles` + (trucks.length ? ` · ${hauled} on truck${trucks.length > 1 ? "s" : ""} · ${truckCapacity(world)} per truck` : "");
    carry.hidden = !piles && !hauled;
    carry.disabled = room < 1;
    manual.hidden = !!trucks.length && trucks.every(truck => truck.auto);
    manual.textContent = !trucks.length ? "Click piles to collect. Print a Dumpling Truck to automate pickup."
      : "Drive to a pile and press Space. Press Space beside the pool to unload.";
    for (const truck of trucks) {
      let row = rows.get(truck.id);
      if (!row) {
        const line = add(container, "div", "fga-farm-truck");
        const watch = add(line, "button", "fga-button fga-button--small");
        watch.type = "button";
        watch.onclick = () => actions.follow(actions.watching() === truck.id ? null : truck.id);
        row = { watch, service: add(line, "span", "fga-shop__note") };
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
