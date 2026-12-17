import { BELT_REACH, beltPath, inReach } from "./belts";
import { onCurrentIsland, planArea } from "./blueprints";
import { BELT_COST, ROAD_COST } from "./construction";
import { star } from "./draw";
import { FILL_COST, canPlan, type Expansion } from "./expansion";
import { ISLES } from "./geography";
import { globePath, globePoint } from "./globe";
import { mudCost } from "./meadow";
import { GEM_LADDER } from "./palette";
import { SEATS_PER_BLANKET } from "./picnic";
import { canPlanRoad } from "./paving";
import { roadReach } from "./road-traffic";
import { roadAt } from "./roads";
import {
  serviceSite, COLS, ROWS, gemFields, inMap, indexOfTile, machineCanEnter, reachable, terrainAt, type Pos, type World,
} from "./world";

// The practice board and the suggested blueprint share the same pattern.
// A lane is left clear for future paving when the garden only has animals.
export function layoutAt(center: Pos, vertical: boolean) {
  const offset = (along: number, across = 0) => ({
    x: center.x + (vertical ? across : along),
    y: center.y + (vertical ? along : across),
  });
  const steps = [-1, 0, 1];
  const lane = steps.map(d => offset(d));
  const fields = steps.flatMap(d => [offset(d, -1), offset(d, 1)]);
  return { center, vertical, fields, lane, ends: [offset(-2), offset(2)] };
}

type Layout = ReturnType<typeof layoutAt>;
const key = (p: Pos) => indexOfTile(p.x, p.y);
const early = (world: World) => !!world.meadow && !world.meadow.blue;
const reserved = (state: Expansion, world: World) => new Set([...state.plan, ...world.paving.plan].map(key));

function fits(world: World, site: Layout, taken: Set<number>): boolean {
  if (![...site.fields, ...site.lane].every(p => onCurrentIsland(world, p))) return false;
  // The entire lane must already be walkable. Every field can then be
  // delivered from its own lane tile, even if a row extends over the shore.
  return site.lane.every(p => terrainAt(world, p.x, p.y) === "dirt" && !taken.has(key(p)) &&
    !world.paths.has(key(p)) && !world.sculpt.has(key(p)) && canPlanRoad(world, p, world.traffic.color)) &&
    site.fields.every(p => !taken.has(key(p)) && terrainAt(world, p.x, p.y) !== "mud" && canPlan(world, p, "field")) &&
    site.ends.some(p => machineCanEnter(world, p.x, p.y) && terrainAt(world, p.x, p.y) !== "field");
}

// Run only on request. Prefer a direct road connection and then a short
// trip to the pool. Verify the actual belt route before showing a preview.
export function suggestLayout(state: Expansion, world: World): Layout | undefined {
  const taken = reserved(state, world);
  const target = ISLES[world.activeIsland] ?? serviceSite(world, "pit");
  const candidates: { site: Layout; score: number }[] = [];
  for (const center of reachable(world, serviceSite(world, "garage"), COLS * ROWS)) {
    if (!onCurrentIsland(world, center) || taken.has(key(center)) || terrainAt(world, center.x, center.y) !== "dirt") continue;
    for (const vertical of [false, true]) {
      const site = layoutAt(center, vertical);
      if (!fits(world, site, taken)) continue;
      const score = Math.abs(center.x - target.x) + Math.abs(center.y - target.y) +
        (site.ends.some(p => roadAt(world, p.x, p.y)) ? 0 : COLS + ROWS);
      candidates.push({ site, score });
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  return candidates.find(({ site: { center } }) => beltPath(world, "gem", center.x, center.y))?.site;
}

export function queueLayout(state: Expansion, world: World, site: Layout): boolean {
  // The game keeps running during preview. Reject the entire suggestion if
  // a walker, new tree or another plan now occupies any of the nine tiles.
  if (!fits(world, site, reserved(state, world)) ||
      !reachable(world, serviceSite(world, "garage"), COLS * ROWS).some(p => key(p) === key(site.center)) ||
      !beltPath(world, "gem", site.center.x, site.center.y)) return false;
  if (!early(world)) planArea(state, world, site.lane, "road");
  planArea(state, world, site.fields, "field");
  return true;
}

// Count uncovered fields from the crop side, visiting at most thirteen
// candidate tiles per plot. Skip arms already waiting on a dwarf as well.
export function suggestArm(state: Expansion, world: World) {
  const taken = reserved(state, world);
  const pending = world.belts.filter(b => b.kind === "gem" && !b.draining && (b.build ?? 1) < 1);
  const sites = new Map<number, { center: Pos; fields: Pos[]; distance: number }>();
  const { x, y } = ISLES[world.activeIsland] ?? serviceSite(world, "pit");
  for (const field of gemFields(world).outside) {
    if (!onCurrentIsland(world, field) || pending.some(arm => inReach(arm, field))) continue;
    for (let dx = -BELT_REACH; dx <= BELT_REACH; dx++) {
      const range = BELT_REACH - Math.abs(dx);
      for (let dy = -range; dy <= range; dy++) {
        const center = { x: field.x + dx, y: field.y + dy };
        if (!inMap(center.x, center.y) || !onCurrentIsland(world, center) || taken.has(key(center))) continue;
        const id = key(center);
        const previous = sites.get(id);
        if (previous) previous.fields.push(field);
        else if (machineCanEnter(world, center.x, center.y)) {
          sites.set(id, { center, fields: [field], distance: Math.abs(center.x - x) + Math.abs(center.y - y) });
        }
      }
    }
  }
  // A route across a queued site would block its delivery.
  const ranked = [...sites.values()].sort((a, b) => b.fields.length - a.fields.length || a.distance - b.distance);
  return ranked.find(({ center }) => beltPath(world, "gem", center.x, center.y)?.every(p => !taken.has(key(p))));
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  if (el instanceof HTMLButtonElement) el.type = "button";
  return el;
}

export function mountLayoutGuide(host: HTMLElement, state: Expansion, world: World,
  redraw: (focus?: Pos) => void, changed: () => void) {
  const lesson = node("details");
  lesson.className = "fgst-layout-guide";
  const summary = node("summary", "Machine layout guide");
  const practice = node("div");
  practice.className = "fgst-layout-practice";
  const grid = node("div");
  const score = node("strong");
  score.setAttribute("role", "status");
  const tip = node("p");
  const copy = node("div");
  copy.append(score, tip);
  practice.append(grid, copy);
  const demo = layoutAt({ x: 1, y: 1 }, false);
  const tiles = demo.fields.map(p => {
    const tile = node("canvas");
    tile.width = tile.height = 72;
    tile.setAttribute("aria-hidden", "true");
    tile.style.gridArea = (p.y + 1) + " / " + (p.x + 1);
    const ctx = tile.getContext("2d")!;
    ctx.fillStyle = "#89582f";
    ctx.beginPath();
    ctx.ellipse(36, 53, 27, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const lean of [-2, 2, 0]) {
      const x = 36 + lean * 5;
      const tip = x + lean * 9;
      ctx.beginPath();
      ctx.moveTo(x - 7, 53);
      ctx.quadraticCurveTo(x - 8, 25, tip, lean ? 21 : 9);
      ctx.quadraticCurveTo(x + 10, 28, x + 7, 53);
      ctx.fillStyle = lean ? "#84d453" : "#c3ed5f";
      ctx.fill();
      ctx.strokeStyle = "#227446";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    grid.append(tile);
    return { p, tile };
  });
  const buttons = demo.lane.map((p, i) => {
    const b = node("button");
    b.style.gridArea = "2 / " + (i + 1);
    b.setAttribute("aria-label", "Try the inserter on the " + ["left", "middle", "right"][i] + " road tile");
    b.onclick = () => tryArm(p);
    grid.append(b);
    return { p, b };
  });
  function tryArm(arm: Pos) {
    let count = 0;
    for (const { p, tile } of tiles) {
      const covers = inReach(arm, p);
      tile.dataset.covered = String(covers);
      if (covers) count++;
    }
    for (const { p, b } of buttons) {
      b.setAttribute("aria-pressed", String(p === arm));
      b.textContent = p === arm ? "Arm" : "–";
    }
    score.textContent = count + " / 6 fields in reach";
    tip.textContent = count === 6
      ? "One grass belt here can feed the pantry from both rows. Every corner is just two steps away."
      : "Tap the middle road tile. An inserter reaches " + BELT_REACH + " steps. A diagonal takes two.";
  }
  tryArm(demo.lane[0]!);

  let preview: Layout | undefined;
  let arm: ReturnType<typeof suggestArm>;
  const status = node("p");
  status.setAttribute("role", "status");
  const find = node("button", "Find space for 6 fields");
  const inspect = node("button", "Find belt site");
  const queue = node("button", early(world) ? "Plan 6 fields" : "Plan fields + road");
  const cancel = node("button", "Cancel");
  const controls = node("div");
  controls.className = "fgst-layout-actions";
  if (!early(world)) {
    find.textContent = "Find space for 6";
    controls.append(inspect);
  }
  controls.prepend(find);
  controls.append(queue, cancel);
  const label = (p: Pos) => "(" + (p.x + 1) + ", " + (p.y + 1) + ")";
  const color = GEM_LADDER[world.traffic.color]?.name ?? "Plain";
  function reset(note = "") {
    preview = undefined;
    arm = undefined;
    find.hidden = inspect.hidden = false;
    cancel.textContent = "Cancel";
    queue.hidden = cancel.hidden = true;
    status.hidden = !note;
    status.textContent = note;
  }
  reset();
  inspect.onclick = () => {
    arm = suggestArm(state, world);
    if (!arm) {
      reset("No new coverage available. Check for a clear belt route or finish existing plans first.");
      return;
    }
    status.textContent = "Choose Grass belt in Belts & roads. The gold star at " + label(arm.center) +
      " covers " + arm.fields.length + (arm.fields.length === 1 ? " more field." : " more fields.");
    status.hidden = cancel.hidden = false;
    cancel.textContent = "Got it";
    find.hidden = inspect.hidden = true;
    redraw(arm.center);
  };
  find.onclick = () => {
    preview = suggestLayout(state, world);
    if (!preview) {
      reset("No open 3 × 3 spot. Leave a strip of three dirt tiles connected to the garage with space on both sides.");
      return;
    }
    tryArm(demo.lane[1]!);
    const cost = early(world) ? 6 * mudCost(world.meadow!, "field") + " mud. Leave the lane clear for paving after Blue."
      : 6 * FILL_COST.field + " field fill and " + 3 * ROAD_COST + " metal or plans for a " + color + " road.";
    status.textContent = "Preview at " + label(preview.center) + " · " + cost;
    status.hidden = queue.hidden = cancel.hidden = false;
    find.hidden = inspect.hidden = true;
    redraw(preview.center);
  };
  cancel.onclick = () => { reset(); redraw(); };
  queue.onclick = () => {
    if (!preview) return;
    const center = label(preview.center);
    if (queueLayout(state, world, preview)) {
      reset("Queued. Tap Start expansion. " + (early(world) ? "Pave the lane after Blue. " : "") +
        "After paving, choose Grass belt at " + center + " in Belts & roads.");
      changed();
    } else {
      reset("This spot changed. Find another free patch.");
      redraw();
    }
  };
  const tips = node("details");
  const reach = roadReach(world.traffic.color);
  tips.append(node("summary", "Feeding your friends"),
    node("p", "Harvest ripe grass for the shared pantry. Each grazing plot supports one seat, up to " + SEATS_PER_BLANKET + " per picnic blanket. Leave bare dirt for blankets."),
    node("p", "Follow blue spy footprints for designs. After Blue, print a tiller and spreader. Turn on Auto with an Emerald friend for each."),
    node("p", "Use Prefer roads to reach fields. Connect the lane before using Strict. " +
      (reach ? color + " reaches " + reach + (reach === 1 ? " tile." : " tiles.") : "Plain stays on the road. Grind Pink for one tile of reach.")),
    node("p", "A grass belt costs " + BELT_COST + " metal or plans. A dwarf wires the arm to send food to the pantry. Use harvesters outside arm coverage and freight belts near logging trucks."));
  lesson.append(summary, practice, status, controls, tips);
  host.append(lesson);
  lesson.ontoggle = () => { if (!lesson.open && (preview || arm)) cancel.click(); };

  function overlay(ctx: CanvasRenderingContext2D) {
    const site = preview ?? arm;
    if (!site) return;
    ctx.save();
    for (const p of [...site.fields, ...(preview?.lane ?? [])]) {
      globePath(ctx, p.x, p.y);
      ctx.fillStyle = site.fields.includes(p) ? "#ffad58" : "#5a488a";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    const { x, y } = globePoint(site.center.x, site.center.y);
    star(ctx, x, y, 11, 5);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#392254";
    ctx.fillStyle = "#ffdc53";
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  return { reset, overlay };
}
