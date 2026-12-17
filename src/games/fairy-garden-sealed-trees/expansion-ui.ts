import { PORTS } from "./atlas";
import { onCurrentIsland, planArea, planIsland, type Brush } from "./blueprints";
import { FILL_KINDS, FILL_LIMIT, RECIPES, type Circuits, type FillKind } from "./circuits";
import { ROAD_COST } from "./construction";
import { CREATURE_KINDS } from "./creatures";
import { drawCreature } from "./draw";
import { FILL_COLORS as colors } from "./delivery-art";
import {
  EXPANSION_GOAL, FILL_COST, availableHauler, coastStrip, expansionCoast, fillTerrain, nextExpansion,
  canPlan, pauseExpansion, type Expansion,
} from "./expansion";
import { globePoint } from "./globe";
import { ISLES, crossing, regionIndex } from "./geography";
import { globeEditor, type GlobeMark } from "./globe-editor";
import { mountLayoutGuide } from "./layout-guide";
import { mudCost, PEACH_GOAL } from "./meadow";
import { GEM_LADDER } from "./palette";
import { canPlanRoad } from "./paving";
import { indexOfTile, tileAtIndex, type Pos, type Walker, type World } from "./world";
import "./expansion.css";

const names = { field: "Field", grass: "Dirt", mud: "Mud" };
const animal = (walker: Walker) => CREATURE_KINDS.find(k => k.id === walker.kind);
const sources = (kind: FillKind) => RECIPES.flatMap((r, i) => r.kind === kind ? [GEM_LADDER[i]!.name] : []);
const roadName = (color: number) => GEM_LADDER[color]?.name ?? "Plain";
const roadColor = (color: number) => GEM_LADDER[color]?.fill ?? "#c9bce0";
const islandName = (index: number) => PORTS[index]?.name ?? "Garden Isle";
const at = (p: Pos) => islandName(regionIndex(p.x, p.y)) + " (" + (p.x + 1) + ", " + (p.y + 1) + ")";
const key = (p: Pos) => indexOfTile(p.x, p.y);

// Follow the walker's remaining waypoints. A straight line can cut across water.
function drawDelivery(ctx: CanvasRenderingContext2D, scale: number, world: World,
  job: { worker: number; site: Pos; pickup?: Pos; loaded: boolean }, color: string) {
  const worker = world.walkers.find(w => w.id === job.worker);
  if (!worker) return;
  const position = globePoint(worker.x, worker.y);
  const target = globePoint(job.site.x, job.site.y);
  const size = Math.min(1.65, 560 / (ctx.canvas.clientWidth || 560)) / Math.sqrt(scale);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(position.x, position.y);
  let previous: Pos = worker;
  for (const step of worker.path) {
    const p = globePoint(step.x, step.y);
    if (crossing(previous, step) >= 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
    previous = step;
  }
  ctx.strokeStyle = "#28114c";
  ctx.lineWidth = 8 * size;
  ctx.stroke();
  ctx.setLineDash([3 * size, 8 * size]);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 4 * size;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#28114c";
  if (job.pickup) {
    const pickup = globePoint(job.pickup.x, job.pickup.y);
    ctx.fillStyle = "#ffde72";
    ctx.beginPath();
    ctx.arc(pickup.x, pickup.y, 11 * size, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -45);
  ctx.lineTo(33, -32);
  ctx.lineTo(0, -20);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  const kind = animal(worker);
  ctx.translate(position.x, position.y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.arc(0, -24, 30, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.stroke();
  if (kind) drawCreature(ctx, kind, 0, -4, 13, 0, { facing: worker.facing === "nw" ? -1 : 1, hop: 0, happy: true });
  if (job.loaded) {
    ctx.fillStyle = color;
    ctx.fillRect(9, -18, 24, 18);
    ctx.strokeRect(9, -18, 24, 18);
  }
  ctx.restore();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = "") {
  const node = document.createElement(tag);
  node.className = "fgst-coast-" + name;
  node.textContent = text;
  return node;
}

function button(name: string, text: string, act: () => void) {
  const b = el("button", name, text);
  b.type = "button";
  b.onclick = act;
  return b;
}

export function openLayoutGuide(root: HTMLElement) {
  const lesson = root.querySelector<HTMLDetailsElement>(".fgst-layout-guide");
  if (!lesson) return;
  lesson.open = true;
  lesson.querySelector("summary")?.focus({ preventScroll: true });
  lesson.scrollIntoView({ block: "nearest" });
}

export function mountExpansion(
  host: HTMLElement, state: Expansion, circuits: Circuits, world: World, change: () => void,
  openGrinder?: () => void, wallet?: { metal: number },
): () => void {
  const meadow = world.meadow && !world.meadow.blue ? world.meadow : null;
  const mudPrice = meadow ? mudCost(meadow, "field") : 0;
  const paving = world.paving;
  const unlocked = () => !!meadow || circuits.ground >= EXPANSION_GOAL;
  const planned = () => state.plan.length + paving.plan.length;
  const local = (p: Pos) => onCurrentIsland(world, p);
  const title = islandName(world.activeIsland) + " blueprints";
  const islandCoast = (all: Set<number>) => new Set([...all].filter(i => local(tileAtIndex(i))));
  let coast = expansionCoast(world);
  let localCoast = islandCoast(coast);
  let brush: Brush = "field";
  const selected = new Map<number, GlobeMark>();
  const root = el("div", "root");
  const header = el("div", "header");
  const milestone = el("span", "milestone");
  header.append(el("strong", "title", title), milestone);

  const guide = el("section", "guide");
  guide.setAttribute("aria-label", "How to expand your island");
  const steps = el("div", "steps");
  const lesson = el("p", "lesson");
  let active = -1;
  const topics = [meadow ? "Get mud" : "Make fill", "Draw plans", "Deliver"].map((text, i) => {
    const tab = button("step", text, () => showStep(i));
    tab.prepend(el("span", "badge", String(i + 1)));
    steps.append(tab);
    return tab;
  });
  const lessons = [
    meadow ? "Dig dirt in the mine. Piglets roll it into mud at the pit. Each field needs " + mudPrice + " mud. Harvest " + PEACH_GOAL +
      " grass per minute and bring Blue home from Pine Key for roads."
      : "Grind " + EXPANSION_GOAL + " gems in Splitters & circuits to unlock deliveries. Try Peach from your tray for fields, or set a grinder share for incoming gems.",
    "Drag across dirt, mud or shallows. Plan farmland skips turf and existing designs. Leave bare dirt for picnic blankets. Dark ocean needs a crossing.",
    meadow ? "Make room for a Piglet. Start expansion sends a Muddy friend to the pit and then to the flag. Each trip makes one field."
      : "Tap Start expansion. Muddy friends carry fill from the grinder by the gem pool. Dwarves bring materials for roads. Make room for neighbors in Story.",
  ];
  const grinder = !meadow && openGrinder && button("grinder", "Open grinder", openGrinder);
  guide.append(steps, lesson);
  if (grinder) guide.append(grinder);
  function showStep(i: number) {
    topics.forEach((tab, index) => tab.setAttribute("aria-pressed", String(index === i)));
    lesson.textContent = lessons[i]!;
    if (grinder) grinder.hidden = i !== 0;
  }

  const choices = el("div", "choices");
  const materials = (["field", "grass", "mud"] as const).map(kind => {
    const b = button("material", "", () => choose(kind));
    b.style.setProperty("--land", colors[kind]);
    b.setAttribute("aria-label", "Paint " + fillTerrain(kind));
    const stock = el("strong", "stock");
    const price = meadow ? kind === "field" ? mudPrice + " mud / tile" : "After Blue" : FILL_COST[kind] + " fill / tile";
    b.append(stock, el("span", "cost", price));
    choices.append(b);
    return { kind, b, stock };
  });
  const road = button("material", "", () => choose("road"));
  road.setAttribute("aria-label", "Paint road");
  const tint = el("span", "cost");
  road.append(el("strong", "stock", "Road"), tint);
  choices.append(road);
  const brushHint = el("p", "brush");
  function choose(tool: Brush) {
    brush = tool;
    refresh();
  }
  function valid(p: Pos) {
    if (!local(p)) return false;
    if (!brush) return selected.has(key(p));
    return brush === "road" ? canPlanRoad(world, p, world.traffic.color) : canPlan(world, p, brush);
  }

  const map = globeEditor(world, {
    cursor: state.plan.find(local) ?? paving.plan.find(local) ?? ISLES[world.activeIsland] ?? coastStrip(state, localCoast, "field", world)[0] ?? { x: 16, y: 10 },
    label: title, legend: "Open coast",
    coast: i => localCoast.has(i),
    begin() {
      if (state.enabled) {
        pauseExpansion(state, world);
        changed();
      }
    },
    overlay(ctx, scale) {
      tutorial.overlay(ctx);
      if (state.job) drawDelivery(ctx, scale, world, state.job, colors[state.job.site.terrain]);
      if (paving.job) drawDelivery(ctx, scale, world, paving.job, roadColor(paving.job.site.color));
    },
    selection(points) {
      const tiles = points.filter(valid);
      const n = tiles.length;
      const type = brush === "field" || brush === "road" ? brush : "tile";
      const label = n + " " + type + (n === 1 ? "" : "s") + (brush ? " selected" : " to erase");
      return { tiles, label };
    },
    preview(x, y, dragging) {
      if (!dragging) return selected.get(indexOfTile(x, y));
      if (brush === "road") return { road: world.traffic.color };
      return brush ? colors[brush] : "#dceffd";
    },
    paint: mark,
  });
  const tutorial = mountLayoutGuide(guide, state, world, center => {
    if (center) map.focus(center, true);
    map.draw();
    if (center) map.board.scrollIntoView({ block: "nearest" });
  }, changed);
  const tools = el("div", "tools");
  const preview = button("suggest", "", () => {
    if (!brush || brush === "road") return;
    const strip = coastStrip(state, localCoast, brush, world);
    if (strip[0]) map.focus(strip[0]);
    mark(strip);
  });
  const island = button("island", "Plan farmland", () => {
    if (!brush || brush === "road") return;
    tutorial.reset();
    planIsland(state, world, brush);
    changed();
  });
  island.title = "Cover all eligible tiles on " + islandName(world.activeIsland) + ", keeping existing blueprints.";
  const erase = button("erase", "Eraser", () => choose(brush ? null : "field"));
  const clear = button("clear", "Clear plan", () => {
    tutorial.reset();
    planArea(state, world, [...state.plan, ...paving.plan], null);
    changed();
  });
  clear.title = "Remove queued blueprints on " + islandName(world.activeIsland) + " only.";
  tools.append(preview, island, erase, clear);
  const editor = el("div", "editor");
  editor.append(choices, brushHint, map.board, tools);

  const info = el("div", "info");
  const status = el("strong", "status");
  status.setAttribute("role", "status");
  const tip = el("p", "tip");
  const roadStatus = el("p", "paving");
  roadStatus.setAttribute("role", "status");
  const total = el("p", "total");
  const cost = el("p", "bill");
  const reserveLabel = el("label", "reserve", "Keep in each bin");
  const reserve = el("input", "number");
  reserve.type = "number";
  reserve.inputMode = "numeric";
  reserve.min = "0";
  reserve.max = String(FILL_LIMIT);
  reserve.value = String(state.reserve);
  reserve.onchange = () => {
    if (reserve.value && reserve.validity.valid) state.reserve = reserve.valueAsNumber;
    reserve.value = String(state.reserve);
    changed();
  };
  reserveLabel.append(reserve);
  const run = button("run", "", () => {
    if (state.enabled) pauseExpansion(state, world);
    else if (unlocked() && planned()) state.enabled = true;
    else return;
    changed();
  });
  const crew = el("span", "crew");
  info.append(crew, status, tip, roadStatus, total, cost);
  if (!meadow) info.append(reserveLabel, el("small", "hint", "Only fill above this reserve is available for delivery."));
  info.append(run, el("small", "hint", "One queue serves every island. Editing pauses both crews. Clear plan only affects this island."));
  const layout = el("div", "layout");
  layout.append(guide, editor, info);
  root.append(header, layout);
  host.append(root);

  function changed() {
    change();
    refresh();
  }

  function mark(points: Pos[]) {
    tutorial.reset();
    planArea(state, world, points.filter(valid), brush);
    changed();
  }

  function pavingNote() {
    const job = paving.job;
    if (job) {
      const worker = world.walkers.find(w => w.id === job.worker);
      const name = worker && animal(worker)?.name || "A dwarf";
      if (worker?.aboard) return name + " is crossing by " + PORTS[worker.aboard.route]!.vehicle.toLowerCase() + ".";
      return name + (job.loaded ? " is paving a " + roadName(job.site.color) + " road at " + at(job.site) + "."
        : " is fetching materials at the Workshop.");
    }
    if (paving.blocked === "water") return "Roads over water wait for dirt fill underneath.";
    if (paving.blocked === "occupied") return "Clear the marked road tiles so a dwarf can pave them.";
    if (paving.blocked === "route") return "Clear a path between the Workshop and the road.";
    if (paving.blocked === "material" || (wallet && wallet.metal + world.plans < ROAD_COST)) {
      return "Roads wait until you have " + ROAD_COST + " metal or a construction plan.";
    }
    if (paving.blocked === "worker" || !world.walkers.some(w => w.home === "mountain" && !w.site && !w.hauling)) {
      return "Roads need a free dwarf. Make room for one in Story.";
    }
    return "A dwarf will bring materials from the Workshop, one tile at a time.";
  }

  function refresh() {
    coast = expansionCoast(world);
    localCoast = islandCoast(coast);
    const ready = unlocked();
    milestone.textContent = meadow ? meadow.dirt + " dirt in pit · " + meadow.mud + " mud" : ready ? "Deliveries unlocked"
      : circuits.ground + " / " + EXPANSION_GOAL + " gems ground";
    milestone.dataset.ready = String(ready);
    for (const { b, kind, stock } of materials) {
      b.disabled = !!meadow && kind !== "field";
      b.setAttribute("aria-pressed", String(brush === kind));
      stock.textContent = names[kind] + (b.disabled ? "" : " · " + (meadow?.mud ?? circuits.fill[kind]));
    }
    road.disabled = !!meadow;
    road.setAttribute("aria-pressed", String(brush === "road"));
    road.style.setProperty("--land", roadColor(world.traffic.color));
    tint.textContent = meadow ? "After Blue" : roadName(world.traffic.color);
    brushHint.textContent = !brush ? "Drag across blueprints to erase them. Built tiles stay put."
      : brush === "road" ? "Choose a color in Belts & roads. Water needs 1 dirt fill under each road tile."
      : meadow ? "Drag across dirt, mud and shallows. Bring Blue home from Pine Key for more brushes."
      : brush === "field" ? "Drag across dirt, mud and shallows. Grind " + sources(brush).join(" or ") + " for fields."
      : "Drag over " + (brush === "grass" ? "mud" : "dirt") + " or shallows. Grind " + sources(brush).join(" or ") + " for " + fillTerrain(brush) + " fill.";
    const n = brush && brush !== "road" ? coastStrip(state, localCoast, brush, world).length : 0;
    preview.textContent = n ? "Plan " + n + (n === 1 ? " tile" : " tiles") : "Plan coast";
    preview.disabled = n === 0;
    island.disabled = !brush || brush === "road";
    island.textContent = brush === "field" ? "Plan farmland" : "Fill island";
    erase.setAttribute("aria-pressed", String(!brush));
    clear.disabled = !(state.plan.some(local) || paving.plan.some(local));

    const { next, short } = nextExpansion(state, circuits, coast, world);
    const required = { grass: 0, field: 0, mud: 0 };
    selected.clear();
    for (const site of state.plan) {
      required[site.terrain] += FILL_COST[site.terrain];
      selected.set(key(site), colors[site.terrain]);
    }
    for (const site of paving.plan) selected.set(key(site), { road: site.color });
    const bill = FILL_KINDS.filter(k => required[k]).map(k => required[k] + " " + fillTerrain(k) + " fill");
    const roads = paving.plan.length;
    if (roads) bill.push(roads * ROAD_COST + " metal or plans");
    total.textContent = "All islands · " + state.plan.length + (meadow ? " fields" : " land · " + roads + " roads") +
      " queued · " + (state.built + paving.built) + " built";
    cost.textContent = !planned() ? "Planning costs nothing." : "Needed · " +
      (meadow ? state.plan.length * mudPrice + " mud" : bill.join(", "));
    const job = state.job;
    const worker = job ? world.walkers.find(w => w.id === job.worker) : availableHauler(world);
    const name = worker && (animal(worker)?.name ?? "Muddy friend");
    crew.textContent = name ? name + " · " + (job ? "On delivery" : "Available") : "No free Muddy friend";
    crew.dataset.ready = String(!!worker);
    crew.hidden = !state.plan.length && !!roads;
    const step = !ready ? 0 : job || paving.job ? 2 : short ? 0 : next || roads ? 2 : 1;
    if (grinder) grinder.textContent = short && ready ? "Get " + fillTerrain(short) + " fill at the grinder" : "Open grinder";
    // Follow progress without interrupting someone reading another step.
    if (active !== step) {
      active = step;
      showStep(step);
    }
    function report(title: string, note: string) {
      if (status.textContent !== title) status.textContent = title;
      if (tip.textContent !== note) tip.textContent = note;
    }
    roadStatus.hidden = !ready || !roads || !state.plan.length;
    const pavingHint = !roadStatus.hidden ? pavingNote() : "";
    if (roadStatus.textContent !== pavingHint) roadStatus.textContent = pavingHint;
    if (!ready) {
      report("Unlock auto expansion", "Grind " + (EXPANSION_GOAL - circuits.ground) + " more gems. You can already paint a blueprint.");
    } else if (!planned()) {
      report("Plan your island", "Drag a rectangle or try Plan farmland for grazing plots. Yellow water touches reachable land.");
    } else if (!state.plan.length) {
      report(paving.job ? "Road crew at work" : "Roads queued", pavingNote());
    } else if (job && name && worker?.aboard) {
      report(name + " is crossing by " + PORTS[worker.aboard.route]!.vehicle.toLowerCase(),
        "The delivery to " + at(job.site) + " resumes on landing.");
    } else if (job && name) {
      const load = job.count + (job.mud ? " mud" : " " + fillTerrain(job.site.terrain) + " fill");
      const source = job.mud ? "mud pit" : "grinder";
      report(job.loaded ? "Carrying " + load : "Walking to the " + source,
        job.loaded ? name + " is taking " + load + " to the flag at " + at(job.site) + ". The tile changes on arrival."
          : name + " will pick up " + load + " at the " + source + " for the flag at " + at(job.site) + ".");
    } else if (short && meadow) {
      const need = mudPrice - meadow.mud;
      if (meadow.dirt < need) {
        report("The pit needs dirt", "Dig " + (need - meadow.dirt) + " more dirt in the mine. Piglets turn each lump into one mud.");
      } else if (!worker) {
        report("Waiting for a helper", "Make room for a Piglet to roll dirt into mud and deliver it.");
      } else {
        report("Waiting for mud", "Need " + need + " more mud. Tap a Piglet at the pit to help it roll the dirt.");
      }
    } else if (short) {
      const needed = state.reserve + FILL_COST[short];
      const inStock = circuits.fill[short];
      report("Waiting for " + fillTerrain(short) + " fill",
        needed > FILL_LIMIT ? "Lower the reserve. Even a full bin cannot supply this tile."
          : "Grind " + sources(short).join(" or ") + " for " + (needed - inStock) + " more " + fillTerrain(short) + " fill" +
            (inStock >= FILL_COST[short] ? ", or lower the reserve to " + (inStock - FILL_COST[short]) + "." : "."));
    } else if (!next) {
      report("No connected shore", "Clear occupied sites or drag from a yellow coast tile to your plan.");
    } else if (!worker) {
      report("Waiting for a helper", meadow ? "Make room for a Piglet to deliver mud."
        : "Make room for a Muddy Meadows friend or switch off Auto on an excavator to free its driver.");
    } else if (state.blocked === "route") {
      report("Path blocked", "Clear a walking route from the " + (meadow ? "mud pit" : "gem pool") + " to the marked tiles.");
    } else {
      const load = meadow ? mudPrice + " mud" : FILL_COST[next.terrain] + " " + fillTerrain(next.terrain) + " fill";
      report(state.enabled ? "Getting ready to collect" : "Ready to expand",
        name + " can bring " + load + " to " + at(next) + ". You pay one delivery at a time.");
    }
    run.textContent = state.enabled ? "Pause expansion" : "Start expansion";
    run.disabled = !state.enabled && (!ready || !planned());
    run.dataset.running = String(state.enabled);
    map.draw();
  }
  refresh();
  return refresh;
}
