import { beltReady, inReach } from "./belts";
import { TRAY_MAX } from "./economy";
import { looseGems } from "./haul";
import { cropSeconds, driverSpeed, findDesign, type Plot, type PlotStage, type World } from "./world";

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
  const belts = world.belts.filter(belt => belt.kind === "gem");
  const active = belts.filter(beltReady);
  const inTransit = belts.reduce((total, belt) => total + belt.loads.reduce((n, load) => n + (load.gems?.length ?? 0), 0), 0);
  const counts: Record<PlotStage, number> = { wild: 0, tilled: 0, growing: 0, ripe: 0 };
  const covered = new Set<Plot>();
  let fed = 0;
  let next = Infinity;
  for (const plot of world.plots.values()) {
    counts[plot.stage]++;
    if (active.some(belt => inReach(belt, plot))) covered.add(plot);
    if (plot.stage === "growing") {
      if (plot.fed) fed++;
      next = Math.min(next, (1 - plot.grow) * cropSeconds(plot));
    }
  }

  const queues = TASKS.map(task => {
    const machines = world.machines.filter(m => m.kind === task.kind);
    const driven = machines.filter(m => m.auto && m.driver > 0);
    const capacity = driven.reduce((sum, m) => sum + driverSpeed(m.driver), 0);
    let waiting = 0;
    for (const plot of world.plots.values()) {
      if (plot.stage !== task.stage || (plot.stage === "ripe" && covered.has(plot))) continue;
      const assigned = machines.some(m => (!m.auto || m.driver > 0) && m.job?.kind === task.job &&
        m.job.tx === plot.x && m.job.ty === plot.y);
      if (!assigned) waiting++;
    }
    return { ...task, machines, driven: driven.length, capacity, waiting };
  });

  function advice(): Advice {
    const piles = looseGems(world);
    const truck = world.machines.find(m => m.kind === "truck");
    if (trayRoom < 1 && (counts.ripe || inTransit || piles || truck?.gems.length)) {
      return { stage: counts.ripe ? "ripe" : undefined, heading: "Gem tray full",
        tip: "Spend gems or run the chute to make room for the next harvest." };
    }
    if (piles >= TRAY_MAX) {
      return { heading: "The harvesters are waiting", tip: "Collect piles to free up the fields, or put a Dumpling Truck on Auto." };
    }
    if (!world.plots.size) {
      return { heading: "No field plots", tip: "Use Terraform to turn open ground into a gem field." };
    }

    // Resolve queues with no automation first. Otherwise compare the number
    // left per unit of driver speed. All three jobs take the same base time.
    const focus = queues.filter(q => q.waiting > 0).sort((a, b) =>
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
      else tip = `${action} by hand to help, or build roads to speed up trips.`;
      if (stage === "ripe") tip += " A gem belt can pick these plots too.";
      return { stage, heading, tip };
    }
    if (counts.ripe || counts.wild || counts.tilled) {
      return { heading: "Work assigned", tip: "All plots ready for work have a machine assigned or an inserter in reach." };
    }
    return { stage: "growing", heading: "Waiting for growth", tip: fed < counts.growing
      ? "A Sprinkle Spreader can feed the unfed crops so they grow twice as fast."
      : "All crops are fed. They’re growing at double speed." };
  }

  return { total: world.plots.size, counts, fed, unfed: counts.growing - fed,
    nextSeconds: Number.isFinite(next) ? Math.ceil(next - 1e-8) : null,
    covered: covered.size, inTransit, queues, advice: advice() };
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

export function renderFarm(
  container: HTMLElement, world: World, trayRoom: number, locate: (plot: Plot) => void, build: () => void,
): (room: number) => void {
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
      if (plot) locate(plot);
    };
    return { stage, button, value };
  });
  add(container, "p", "fga-shop__note", "Pick a stage to find each plot on the map.");
  const growth = add(container, "p", "fga-guide__text");
  const guide = add(container, "div", "fga-mine-guide");
  const heading = add(guide, "strong", "");
  const tip = add(guide, "span", "");
  const crew = add(container, "p", "fga-shop__note");
  const transport = add(container, "p", "fga-shop__note");
  const open = add(container, "button", "fga-button fga-button--small fga-button--splash", "Build belts & roads");
  open.type = "button";
  open.onclick = build;

  function refresh(room: number): void {
    const report = inspectFarm(world, room);
    const { total, counts, nextSeconds, advice, covered, inTransit, queues } = report;
    title.textContent = `Gem farm · ${plural(total, "plot")}` + (nextSeconds == null ? "" : ` · Next ripe in ${nextSeconds}s`);
    for (const { stage, button, value } of tiles) {
      const n = counts[stage];
      value.textContent = String(n);
      button.disabled = !n;
      button.dataset.focus = String(stage === advice.stage);
      button.setAttribute("aria-label", `${STAGES[stage]} · ${plural(n, "plot")}` + (n ? " · Find next" : ""));
    }
    growth.textContent = `Growing · ${report.fed} fed · ${report.unfed} unfed`;
    heading.textContent = advice.heading;
    tip.textContent = advice.tip;
    const [harvest, plant, till] = queues.map(q => `${q.driven}/${q.machines.length}`);
    crew.textContent = `Driven on Auto · Tillers ${till} · Spreaders ${plant} · Harvesters ${harvest}`;
    transport.textContent = `Inserter reach · ${covered}/${total} plots · ${plural(inTransit, "gem")} on belts · ${room}/${TRAY_MAX} tray slots free`;
  }
  refresh(trayRoom);
  return refresh;
}
