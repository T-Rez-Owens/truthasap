import { FILL_KINDS, FILL_LIMIT, RECIPES, type Circuits, type FillKind } from "./circuits";
import {
  EXPANSION_GOAL, FILL_COST, SECONDS_PER_TILE, coastStrip, expansionCoast, nextExpansion,
  paintExpansion, type Expansion,
} from "./expansion";
import { globeEditor } from "./globe-editor";
import { GEM_LADDER } from "./palette";
import { COLS, terrainAt, type Pos, type World } from "./world";
import "./expansion.css";

const names = { field: "Field", grass: "Grass", mud: "Mud" };
const colors = { grass: "#53dc9a", field: "#ff95c2", mud: "#e39a57" };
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
): () => void {
  let coast = expansionCoast(world);
  let brush: FillKind | null = FILL_KINDS.find(k => circuits.fill[k] >= FILL_COST[k]) ?? "field";
  const selected = new Map<number, string>();
  const root = el("div", "root");
  const header = el("div", "header");
  const title = el("strong", "title", "Garden Isle shoreline");
  const milestone = el("span", "milestone");
  header.append(title, milestone);

  const choices = el("div", "choices");
  const materials = FILL_KINDS.map(kind => {
    const b = button("material", "", () => { brush = kind; refresh(); });
    b.style.setProperty("--land", colors[kind]);
    b.setAttribute("aria-label", "Paint " + kind);
    const stock = el("strong", "stock");
    const sources = RECIPES.flatMap((r, i) => r.kind === kind ? [GEM_LADDER[i]!.name] : []);
    b.append(stock, el("span", "cost", FILL_COST[kind] + " fill per tile"), el("small", "sources", sources.join(" · ")));
    choices.append(b);
    return { kind, b, stock };
  });

  const map = globeEditor(world, {
    cursor: state.plan[0] ?? coastStrip(state, coast, brush)[0] ?? { x: 16, y: 10 },
    label: "Shoreline plan", legend: "Open coast",
    coast: i => coast.has(i),
    begin() {
      if (state.enabled) {
        state.enabled = false;
        changed();
      }
    },
    preview(x, y, dragging) {
      if (terrainAt(world, x, y) !== "water") return undefined;
      return dragging ? brush ? colors[brush] : "#dceffd" : selected.get(y * COLS + x);
    },
    paint: mark,
  });
  const tools = el("div", "tools");
  const preview = button("suggest", "", () => {
    if (!brush) return;
    const strip = coastStrip(state, coast, brush);
    if (strip[0]) map.focus(strip[0]);
    mark(strip);
  });
  const erase = button("erase", "Eraser", () => { brush = brush ? null : "field"; refresh(); });
  const clear = button("clear", "Clear plan", () => {
    paintExpansion(state, world, state.plan, null);
    changed();
  });
  tools.append(preview, erase, clear);
  const editor = el("div", "editor");
  editor.append(map.board, tools);

  const info = el("div", "info");
  const status = el("strong", "status");
  status.setAttribute("role", "status");
  const tip = el("p", "tip");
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
    if (circuits.ground < EXPANSION_GOAL || !state.plan.length) return;
    state.enabled = !state.enabled;
    changed();
  });
  info.append(status, tip, total, cost, reserveLabel, run,
    el("small", "hint", "One tile every " + SECONDS_PER_TILE + "s. Editing pauses the crew. It stops when the plan is complete."));
  const layout = el("div", "layout");
  layout.append(editor, info);
  root.append(header, choices, layout);
  host.append(root);

  function changed() {
    change();
    refresh();
  }

  function mark(points: Pos[]) {
    paintExpansion(state, world, points, brush);
    changed();
  }

  function refresh() {
    coast = expansionCoast(world);
    const unlocked = circuits.ground >= EXPANSION_GOAL;
    milestone.textContent = unlocked ? "Auto unlocked" : circuits.ground + " / " + EXPANSION_GOAL + " gems ground";
    milestone.dataset.ready = String(unlocked);
    for (const { b, kind, stock } of materials) {
      b.setAttribute("aria-pressed", String(brush === kind));
      stock.textContent = names[kind] + " · " + circuits.fill[kind];
    }
    const n = brush ? coastStrip(state, coast, brush).length : 0;
    preview.textContent = n ? "Plan " + n + (n === 1 ? " tile" : " tiles") : "Plan coast";
    preview.disabled = n === 0;
    erase.setAttribute("aria-pressed", String(!brush));
    clear.disabled = !state.plan.length;
    const { next, short } = nextExpansion(state, circuits, coast);
    const required = { grass: 0, field: 0, mud: 0 };
    for (const s of state.plan) required[s.terrain] += FILL_COST[s.terrain];
    const bill = FILL_KINDS.filter(k => required[k]).map(k => required[k] + " " + k);
    total.textContent = state.plan.length + " planned · " + state.built + " built";
    cost.textContent = bill.length ? "Cost in fill · " + bill.join(", ") : "No fill committed";
    status.textContent = !unlocked ? "Unlock auto expansion" : !state.plan.length ? "Plan your shoreline"
      : short ? "Waiting for " + short + " fill" : !next ? "No connected shore"
      : state.enabled ? "Building " + next.terrain : "Ready to expand";
    tip.textContent = !unlocked ? "Grind " + (EXPANSION_GOAL - circuits.ground) + " more gems to unlock. You can mark tiles now."
      : short && state.reserve + FILL_COST[short] > FILL_LIMIT ? "Lower the reserve to let the crew use this bin."
      : short ? "Need " + (state.reserve + FILL_COST[short] - circuits.fill[short]) + " more " + short + " fill to build a tile and keep your reserve."
      : !next && state.plan.length ? "Connect the plan to a yellow coast tile. The crew needs a clear path from the garage."
      : "Choose a fill. Tap water or drag a rectangle from the yellow coast. Only marked tiles will change.";
    run.textContent = state.enabled ? "Pause expansion" : "Start expansion";
    run.disabled = !unlocked || (!state.enabled && !state.plan.length);
    run.dataset.running = String(state.enabled);
    selected.clear();
    for (const p of state.plan) selected.set(p.y * COLS + p.x, colors[p.terrain]);
    map.draw();
  }
  refresh();
  return refresh;
}
