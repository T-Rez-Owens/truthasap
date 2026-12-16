import { PORTS } from "./atlas";
import { onCurrentIsland } from "./blueprints";
import { ISLES } from "./geography";
import { globeEditor } from "./globe-editor";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { BLUE_STARTER, soilCount, soilSource, soilUnlocked, spreadSoil } from "./soil";
import type { SaveData } from "./save";
import { indexOfTile, plotAt, type Pos, type World } from "./world";
import "./soil.css";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const key = (p: Pos) => indexOfTile(p.x, p.y);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = "") {
  const node = document.createElement(tag);
  node.className = "fgst-soil-" + name;
  node.textContent = text;
  return node;
}

function button(name: string, text: string, act: () => void) {
  const b = el("button", name, text);
  b.type = "button";
  b.onclick = act;
  return b;
}

export function mountSoil(host: HTMLElement, save: SaveData, world: World, change: () => void): () => void {
  // Only Apply soil spends pigment. A preview never follows expansion into
  // new fields that the player didn't see when they chose the preset.
  const plan = new Map<number, number>();
  const localPlots = () => [...world.plots.values()].filter(p => onCurrentIsland(world, p));
  const name = PORTS[world.activeIsland]?.name ?? "Garden Isle";
  const levels = GEM_LADDER.map((_, i) => i);
  const available = () => levels.filter(i => soilUnlocked(save, i));
  let brush = available().reverse().find(i => soilCount(save, i) > 0) ?? 1;
  let notice = "";

  const root = el("div", "root");
  const guide = el("p", "guide");
  const palette = el("div", "palette");
  const swatches = GEM_LADDER.map((color, level) => {
    const choice = button("choice", "", () => {
      brush = level;
      notice = "";
      refresh();
    });
    choice.setAttribute("aria-label", color.name + " soil");
    const dot = el("span", "gem");
    dot.style.background = "linear-gradient(130deg," +
      (level === TOP_GEM ? RAINBOW_STOPS.join(",") : color.light + "," + color.fill + " 65%") + ")";
    const amount = el("small", "amount");
    choice.append(dot, el("strong", "name", color.name), amount);
    palette.append(choice);
    return { choice, amount, level };
  });

  const map = globeEditor(world, {
    label: "Gem soil preview · " + name, legend: name,
    cursor: localPlots()[0] ?? ISLES[world.activeIsland] ?? { x: 10, y: 1 },
    preview(x, y, dragging) {
      if (dragging && soilUnlocked(save, brush) && plotAt(world, x, y)) return brush;
      return plan.get(indexOfTile(x, y));
    },
    paint(tiles) {
      if (soilUnlocked(save, brush)) {
        let touched = false;
        for (const tile of tiles) {
          const plot = plotAt(world, tile.x, tile.y);
          if (!plot) continue;
          touched = true;
          if (plot.soil === brush || (tiles.length === 1 && plan.get(key(plot)) === brush)) plan.delete(key(plot));
          else plan.set(key(plot), brush);
        }
        notice = touched ? "" : "Choose a field plot. Add fields in Terraform or Auto expansion.";
      }
      refresh();
    },
  });

  function preset(stripes: boolean) {
    const colors = stripes ? available() : [brush];
    if (!stripes && !soilUnlocked(save, brush)) return;
    // Diagonal sweeps keep every unlocked color represented even when
    // the fields are unevenly distributed or concentrated near the shore.
    const plots = localPlots().sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.x - b.x);
    plan.clear();
    plots.forEach((plot, i) => {
      const band = Math.floor(i * colors.length / plots.length);
      const level = colors[band]!;
      if (plot.soil !== level) plan.set(key(plot), level);
    });
    notice = !plan.size ? "Those fields already match." : "";
    refresh();
  }

  const tools = el("div", "tools");
  const all = button("all", "All fields", () => preset(false));
  const rainbow = button("rainbow", "Rainbow stripes", () => preset(true));
  const clear = button("clear", "Clear preview", () => {
    plan.clear();
    notice = "";
    refresh();
  });
  tools.append(all, rainbow, clear);
  const editor = el("div", "editor");
  editor.append(map.board, tools);
  const panel = el("div", "panel");
  const heading = el("strong", "title");
  const tip = el("p", "tip");
  const stats = el("strong", "stats");
  const status = el("p", "status");
  status.setAttribute("role", "status");
  const bill = el("div", "bill");
  const costs = GEM_LADDER.map(color => {
    const row = el("span", "cost");
    row.style.setProperty("--color", color.fill);
    bill.append(row);
    return row;
  });
  const fit = button("fit", "Fit to stock", () => {
    const stock = levels.map(level => soilCount(save, level));
    for (const [i, level] of plan) {
      if (!stock[level]) plan.delete(i);
      else stock[level]!--;
    }
    notice = "";
    refresh();
  });
  const apply = button("apply", "Apply soil", () => {
    const groups = orders();
    if (!plan.size || groups.some((plots, i) => plots.length > soilCount(save, i))) return;
    let spent = 0;
    groups.forEach((plots, i) => { spent += spreadSoil(save, world, plots, i); });
    plan.clear();
    notice = "Colored " + spent + (spent === 1 ? " field." : " fields.") + " Harvest grass to feed the pantry.";
    change();
    refresh();
  });
  panel.append(heading, tip, stats, bill, status, fit, apply,
    el("small", "hint", "One ground gem gives soil plus fill. Soil stays through grass harvests. Repainting costs another dose."));
  const grid = el("div", "layout");
  grid.append(editor, panel);
  root.append(guide, palette, grid);
  host.append(root);

  function orders() {
    const groups = levels.map(() => [] as Pos[]);
    for (const [i, level] of plan) {
      const plot = world.plots.get(i);
      if (!plot || !onCurrentIsland(world, plot) || plot.soil === level) plan.delete(i);
      else groups[level]!.push(plot);
    }
    return groups;
  }

  function refresh() {
    const locked = !soilUnlocked(save, brush);
    const next = locked ? brush : save.atlas.routes.find(r => !soilUnlocked(save, r.specialty))?.specialty;
    if (!locked && brush === 4 && world.meadow && save.soilSpent[4]! < BLUE_STARTER) {
      guide.textContent = "Pine Key sent " + BLUE_STARTER + " free Blue soil. Tap a grazing plot and choose Apply soil for +4 food per harvest.";
    } else if (next !== undefined) {
      const port = soilSource(save, next);
      guide.textContent = "Unlock " + GEM_LADDER[next]!.name + " soil by bringing the " + port.vehicle.toLowerCase() +
        " home from " + port.name + " once. Then grind " + GEM_LADDER[next]!.name + " gems in Splitters & circuits.";
    } else guide.textContent = "All seven colors unlocked. Try Rainbow stripes to preview this island in color.";
    for (const { choice, level, amount } of swatches) {
      const ready = soilUnlocked(save, level);
      choice.setAttribute("aria-pressed", String(brush === level));
      choice.dataset.locked = String(!ready);
      const stock = soilCount(save, level);
      amount.textContent = ready ? compact.format(stock) + " soil" : soilSource(save, level).name;
      choice.title = ready ? stock.toLocaleString() + " available" : "First return from " + soilSource(save, level).name;
    }
    const name = GEM_LADDER[brush]!.name;
    heading.textContent = name + " soil · " + (brush ? "+" + brush + " food" : "Base yield") + (locked ? " · Locked" : "");
    const plots = localPlots();
    tip.textContent = !plots.length ? "Add fields in Terraform or Auto expansion."
      : locked ? "Choose an unlocked soil or open the atlas to start a delivery."
      : "Tap a field or drag across several. Tap again to unmark. White dots show your preview.";
    const groups = orders();
    let missing = 0, painted = 0;
    for (const p of plots) if (p.soil !== undefined) painted++;
    costs.forEach((row, i) => {
      const needed = groups[i]!.length;
      const shortage = Math.max(0, needed - soilCount(save, i));
      row.hidden = !needed;
      row.dataset.short = String(shortage > 0);
      row.textContent = GEM_LADDER[i]!.name + " × " + needed + (shortage ? " · need " + shortage + " more" : "");
      missing += shortage;
    });
    stats.textContent = plan.size ? "Soil cost · " + plan.size + (plan.size === 1 ? " field" : " fields")
      : painted + " of " + plots.length + " fields colored";
    status.textContent = notice || (missing ? "Grind the missing colors or trim the preview to available soil."
      : plan.size ? "Ready to apply." : soilCount(save, brush) ? "Choose fields to preview your soil." : "Grind matching gems in Splitters & circuits to make soil.");
    clear.disabled = !plan.size;
    all.disabled = locked || !plots.length;
    rainbow.disabled = !plots.length;
    fit.hidden = !missing || missing === plan.size;
    apply.disabled = !plan.size || missing > 0;
    map.draw();
  }
  refresh();
  return refresh;
}
