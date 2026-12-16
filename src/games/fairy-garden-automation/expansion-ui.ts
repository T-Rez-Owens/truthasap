import { planArea, planIsland, type Brush } from "./blueprints";
import { FILL_KINDS, FILL_LIMIT, RECIPES, type Circuits, type FillKind } from "./circuits";
import { ROAD_COST } from "./construction";
import { CREATURE_KINDS } from "./creatures";
import { drawCreature } from "./draw";
import { FILL_COLORS as colors } from "./delivery-art";
import {
  EXPANSION_GOAL, FILL_COST, availableHauler, coastStrip, expansionCoast, nextExpansion,
  canPlan, pauseExpansion, type Expansion,
} from "./expansion";
import { globePoint } from "./globe";
import { globeEditor, type GlobeMark } from "./globe-editor";
import { mudCost, PEACH_GOAL } from "./meadow";
import { GEM_LADDER } from "./palette";
import { canPlanRoad } from "./paving";
import { indexOfTile, type Pos, type Walker, type World } from "./world";
import "./expansion.css";

const names = { field: "Field", grass: "Grass", mud: "Mud" };
const animal = (walker: Walker) => CREATURE_KINDS.find(k => k.id === walker.kind);
const sources = (kind: FillKind) => RECIPES.flatMap((r, i) => r.kind === kind ? [GEM_LADDER[i]!.name] : []);
const roadName = (color: number) => GEM_LADDER[color]?.name ?? "Plain";
const roadColor = (color: number) => GEM_LADDER[color]?.fill ?? "#c9bce0";
const at = (p: Pos) => (p.x + 1) + ", " + (p.y + 1);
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
  for (const step of worker.path) {
    const p = globePoint(step.x, step.y);
    ctx.lineTo(p.x, p.y);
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
  node.className = "fga-coast-" + name;
  node.textContent = text;
  return node;
}

function button(name: string, text: string, act: () => void) {
  const b = el("button", name, text);
  b.type = "button";
  b.onclick = act;
  return b;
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
  let coast = expansionCoast(world);
  let brush: Brush = "field";
  const selected = new Map<number, GlobeMark>();
  const root = el("div", "root");
  const header = el("div", "header");
  const milestone = el("span", "milestone");
  header.append(el("strong", "title", "Garden Isle blueprints"), milestone);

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
    meadow ? "Tap piglets in Mud play for mud. Each field needs " + mudPrice + " mud. Grow " + PEACH_GOAL +
      " Peach per minute and bring Blue home from Pine Key for roads and more land types."
      : "Grind " + EXPANSION_GOAL + " gems in Splitters & circuits to unlock deliveries. Try Peach from your tray for fields, or set a grinder share for incoming gems.",
    "Drag a rectangle across grass, mud or water. Plan farmland fills every free space around your designs. Trim with the Eraser." +
      (world.meadow ? " New plans switch automatic field splashes to Save mud." : ""),
    meadow ? "Recruit a Piglet in Mud play. Start expansion sends a Muddy friend to the shed and then to the flag. Each trip makes one field."
      : "Tap Start expansion. Muddy friends carry fill from the grinder by the gem pool. Dwarves bring materials for roads. Recruit helpers in the Shop.",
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
    b.setAttribute("aria-label", "Paint " + kind);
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
    if (!brush) return selected.has(key(p));
    return brush === "road" ? canPlanRoad(world, p, world.traffic.color) : canPlan(world, p, brush);
  }

  const map = globeEditor(world, {
    cursor: state.plan[0] ?? paving.plan[0] ?? coastStrip(state, coast, "field")[0] ?? { x: 16, y: 10 },
    label: "Garden Isle blueprint", legend: "Open coast",
    coast: i => coast.has(i),
    begin() {
      if (state.enabled) {
        pauseExpansion(state, world);
        changed();
      }
    },
    overlay(ctx, scale) {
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
  const tools = el("div", "tools");
  const preview = button("suggest", "", () => {
    if (!brush || brush === "road") return;
    const strip = coastStrip(state, coast, brush);
    if (strip[0]) map.focus(strip[0]);
    mark(strip);
  });
  const island = button("island", "Plan farmland", () => {
    if (!brush || brush === "road") return;
    planIsland(state, world, brush);
    changed();
  });
  island.title = "Cover all eligible tiles, keeping your existing blueprints.";
  const erase = button("erase", "Eraser", () => choose(brush ? null : "field"));
  const clear = button("clear", "Clear plan", () => {
    planArea(state, world, [...state.plan, ...paving.plan], null);
    changed();
  });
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
  info.append(run, el("small", "hint", "Editing pauses both crews. They wait for supplies and stop after the last tile."));
  const layout = el("div", "layout");
  layout.append(guide, editor, info);
  root.append(header, layout);
  host.append(root);

  function changed() {
    change();
    refresh();
  }

  function mark(points: Pos[]) {
    planArea(state, world, points.filter(valid), brush);
    changed();
  }

  function pavingNote() {
    const job = paving.job;
    if (job) {
      const worker = world.walkers.find(w => w.id === job.worker);
      const name = worker && animal(worker)?.name || "A dwarf";
      return name + (job.loaded ? " is paving a " + roadName(job.site.color) + " road at " + at(job.site) + "."
        : " is fetching materials at the Workshop.");
    }
    if (paving.blocked === "water") return "Roads over water wait for grass fill underneath.";
    if (paving.blocked === "occupied") return "Clear the marked road tiles so a dwarf can pave them.";
    if (paving.blocked === "route") return "Clear a path between the Workshop and the road.";
    if (paving.blocked === "material" || (wallet && wallet.metal + world.plans < ROAD_COST)) {
      return "Roads wait until you have " + ROAD_COST + " metal or a construction plan.";
    }
    if (paving.blocked === "worker" || !world.walkers.some(w => w.home === "mountain" && !w.site && !w.hauling)) {
      return "Roads need a free dwarf. Recruit one in the Shop.";
    }
    return "A dwarf will bring materials from the Workshop, one tile at a time.";
  }

  function refresh() {
    coast = expansionCoast(world);
    const ready = unlocked();
    milestone.textContent = meadow ? "Mud deliveries" : ready ? "Deliveries unlocked"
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
      : brush === "road" ? "Choose a color in Belts & roads. Water needs 1 grass fill under each road tile."
      : meadow ? "Drag across grass, mud and water. Bring Blue home from Pine Key for more brushes."
      : brush === "field" ? "Drag across grass, mud and water. Grind " + sources(brush).join(" or ") + " for fields."
      : "Drag over " + (brush === "grass" ? "mud" : "grass") + " or water. Grind " + sources(brush).join(" or ") + " for " + brush + " fill.";
    const n = brush && brush !== "road" ? coastStrip(state, coast, brush).length : 0;
    preview.textContent = n ? "Plan " + n + (n === 1 ? " tile" : " tiles") : "Plan coast";
    preview.disabled = n === 0;
    island.disabled = !brush || brush === "road";
    island.textContent = brush === "field" ? "Plan farmland" : "Fill island";
    erase.setAttribute("aria-pressed", String(!brush));
    clear.disabled = !planned();

    const { next, short } = nextExpansion(state, circuits, coast, world);
    const required = { grass: 0, field: 0, mud: 0 };
    selected.clear();
    for (const site of state.plan) {
      required[site.terrain] += FILL_COST[site.terrain];
      selected.set(key(site), colors[site.terrain]);
    }
    for (const site of paving.plan) selected.set(key(site), { road: site.color });
    const bill = FILL_KINDS.filter(k => required[k]).map(k => required[k] + " " + k + " fill");
    const roads = paving.plan.length;
    if (roads) bill.push(roads * ROAD_COST + " metal or plans");
    total.textContent = state.plan.length + (meadow ? " fields" : " land · " + roads + " roads") +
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
    if (grinder) grinder.textContent = short && ready ? "Get " + short + " fill at the grinder" : "Open grinder";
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
      report("Plan your island", "Drag a rectangle or try Plan farmland. Yellow water touches reachable land.");
    } else if (!state.plan.length) {
      report(paving.job ? "Road crew at work" : "Roads queued", pavingNote());
    } else if (job && name) {
      const load = job.count + (job.mud ? " mud" : " " + job.site.terrain + " fill");
      const source = job.mud ? "shed" : "grinder";
      report(job.loaded ? "Carrying " + load : "Walking to the " + source,
        job.loaded ? name + " is taking " + load + " to the flag at " + at(job.site) + ". The tile changes on arrival."
          : name + " will pick up " + load + " at the " + source + " for the flag at " + at(job.site) + ".");
    } else if (short && meadow) {
      report("Waiting for mud", "Need " + (mudPrice - meadow.mud) + " more mud. Choose Save mud in Mud play and tap a piglet.");
    } else if (short) {
      const needed = state.reserve + FILL_COST[short];
      const inStock = circuits.fill[short];
      report("Waiting for " + short + " fill",
        needed > FILL_LIMIT ? "Lower the reserve. Even a full bin cannot supply this tile."
          : "Grind " + sources(short).join(" or ") + " for " + (needed - inStock) + " more " + short + " fill" +
            (inStock >= FILL_COST[short] ? ", or lower the reserve to " + (inStock - FILL_COST[short]) + "." : "."));
    } else if (!next) {
      report("No connected shore", "Clear occupied sites or drag from a yellow coast tile to your plan.");
    } else if (!worker) {
      report("Waiting for a helper", meadow ? "Recruit a Piglet in Mud play to deliver mud."
        : "Recruit a Muddy Meadows friend in the Shop or switch off Auto on an excavator to free its driver.");
    } else if (state.blocked === "route") {
      report("Path blocked", "Clear a walking route from the " + (meadow ? "shed" : "gem pool") + " to the marked tiles.");
    } else {
      const load = meadow ? mudPrice + " mud" : FILL_COST[next.terrain] + " " + next.terrain + " fill";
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
