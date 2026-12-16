import { ISLAND_TRIPS, LAST_ISLAND, PORTS, projectHint, spaceUnlocked } from "./atlas";
import { BELT_COST } from "./construction";
import { findCreatureKind } from "./creatures";
import { drawCreature, drawGem } from "./draw";
import { ISLES, regionIndex } from "./geography";
import { gemColor } from "./palette";
import { HIRE_FOOD, SEATS_PER_BLANKET, picnicCapacity } from "./picnic";
import { inLane } from "./road-traffic";
import type { SaveData } from "./save";
import { gemFields, type World } from "./world";
import "./island-guide.css";

type Action = "layout" | "build" | "farm" | "workshop" | "travel" | "home" | "close" | "picnic";
type Actions = Record<Action, () => void>;

const teachers = ["otter", "gearbeard", "hippo", "dragonling", "bunny"] as const;

// Lessons describe the live farm. A home belt, an unfinished job or an
// undriven machine never counts as successful automation on this island.
export function islandGuideState(world: World, save: SaveData, index: number) {
  const center = ISLES[index];
  const route = save.atlas.routes[index];
  if (!center || !route || !route.trips || !(world.opened & (1 << index))) return;
  const color = gemColor(route.specialty);
  const harvested = !!((world.harvested & (1 << index)) || route.farmed);
  const food = world.picnic.food;
  const seats = picnicCapacity(world);
  const blankets = world.picnic.blankets.length;
  const { covered } = gemFields(world);
  let fields = 0, ready = 0, native = 0, wired = 0, lanes = 0;
  const colors = new Set<number>();
  for (const plot of world.plots.values()) {
    if (regionIndex(plot.x, plot.y) !== index) continue;
    fields++;
    if (plot.stage === "ripe") ready++;
    if (plot.soil === route.specialty) native++;
    if (plot.soil !== undefined) colors.add(plot.soil);
    if (covered.has(plot)) wired++;
    if (index === 1 && inLane(world, plot.x, plot.y)) lanes++;
  }
  const drivers = new Set(world.machines.filter(m => m.auto && m.driver > 0 &&
    regionIndex(Math.round(m.x), Math.round(m.y)) === index).map(m => m.kind));
  const tending = Number(drivers.has("tiller")) + Number(drivers.has("spreader"));
  const lesson = [
    { title: "Stock the pantry", done: wired > 0, action: "build", label: "Build a grass belt",
      tip: "Let’s pack a picnic! Place a Grass belt within two steps of a grazing plot. A dwarf wires it for " +
        BELT_COST + " metal or plans. The arm cuts ripe grass and sends food to our shared pantry." },
    { title: "Give the wheels room", done: lanes > 0, action: "build", label: "Choose a road",
      tip: "Grind one Pink gem to unlock Pink roads. Pave beside the fields for one tile of reach. Use Prefer roads until the lane connects. Driving across tilled soil makes it wild." },
    { title: "Grow striped pastures", done: colors.size >= 2, action: "farm", label: "Open Emerald Valley",
      tip: "Let’s grow stripes! Grind a second gem color in Splitters & circuits. In Emerald Valley, paint one field with that soil. Keep a " + color.name + " plot too for +" + route.specialty + " food per harvest." },
    { title: "Fly in a farm crew", done: tending === 2, action: "workshop", label: "Open Workshop",
      tip: "Find blue spy footprints for designs. Print a tiller and spreader. Bring both here and turn on Auto with two Emerald friends. One tills wild plots, the other plants and feeds." },
    { title: "Six plots in reach", done: wired >= 6, action: "layout", label: "Plan six fields",
      tip: "Hop into the layout guide and try the middle tile. Plan six grazing plots around a road and start expansion. Put a Grass belt at the center of the paved lane to cut both rows." },
  ] as const;
  const task = lesson[index]!;
  const next = PORTS[index + 1]!;
  const onward = save.atlas.routes[index + 1]!;
  const trips = index === LAST_ISLAND ? ISLAND_TRIPS : next.trips;
  const unlocked = index === LAST_ISLAND ? spaceUnlocked(save.atlas) : onward.unlocked;
  const travel = unlocked
    ? index === LAST_ISLAND ? "Space is open! Visit Ember by rocket from the Space tab." : "The crossing to " + next.name + " is open."
    : onward.build ? "Your dwarf is building the next crossing."
    : onward.suitReady ? "Your bunny suit is ready. Hop through the gem portal at home."
    : !route.auto && route.trips < trips ? "Choose Run on Auto on this island’s route to keep sending loads."
    : index === LAST_ISLAND ? "Harvest grass and finish " + trips + " trips to open Space."
    : projectHint(save.atlas, index + 1, world) || "Build the next crossing from Islands. A free dwarf will take the job.";
  return {
    name: PORTS[index]!.name, teacher: findCreatureKind(teachers[index]!), color, level: route.specialty,
    fields, ready, native, wired, harvested, task, food, seats, blankets,
    progress: [wired + " fields in reach", lanes + " fields in a lane", colors.size + " soil colors",
      tending + " / 2 machines driven here", wired + " / 6 fields in reach"][index]!,
    next: next.name, travel, trips: Math.min(route.trips, trips) + " / " + trips + " trips", unlocked,
  };
}

export function renderIslandGuide(list: HTMLElement, world: World, save: SaveData, index: number, actions: Actions): () => void {
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function button(text: string, handler: () => void) {
    const b = el("button", text);
    b.type = "button";
    b.onclick = handler;
    return b;
  }
  const first = islandGuideState(world, save, index);
  if (!first) return () => {};
  const guide = el("section");
  guide.className = "fgst-island-guide";
  guide.style.setProperty("--mist", first.color.light);
  guide.style.setProperty("--jewel", first.color.fill);
  guide.setAttribute("aria-label", first.name + " guide");
  const greeting = el("header");
  const portrait = el("canvas");
  portrait.width = portrait.height = 156;
  portrait.setAttribute("aria-hidden", "true");
  const ctx = portrait.getContext("2d")!;
  drawCreature(ctx, first.teacher, 66, 137, 33, .3, { facing: 1, hop: 0, happy: true });
  drawGem(ctx, first.level, 124, 106, 20, 0);
  const intro = el("div");
  const counts = el("span");
  intro.append(el("strong", first.teacher.name + " · " + first.name), counts);
  greeting.append(portrait, intro);
  const steps = el("nav");
  steps.setAttribute("aria-label", "Island lessons");
  let selected: number | undefined;
  const tabs = ["Harvest", "Automate", "Travel"].map((label, i) => {
    const b = button(label, () => { selected = i; refresh(); });
    steps.append(b);
    return { b, label };
  });
  const card = el("article");
  const title = el("strong");
  const status = el("small");
  status.setAttribute("role", "status");
  const tip = el("p");
  const action = button("", actions.close);
  card.append(title, status, tip, action);
  const links = el("footer");
  const pantry = el("small");
  pantry.className = "fgst-island-pantry";
  const layout = button("Layout guide", actions.layout);
  const build = button("Belts & roads", actions.build);
  links.append(layout, build, button("Picnic blanket", actions.picnic), button("Garden Isle", actions.home));
  guide.append(greeting, steps, card, pantry, links);
  list.append(guide);
  function put(node: HTMLElement, value: string) {
    if (node.textContent !== value) node.textContent = value;
  }
  function refresh() {
    const state = islandGuideState(world, save, index);
    if (!state) return;
    const { harvested, fields, native, wired, ready, task, color } = state;
    const active = selected ?? (!harvested ? 0 : !task.done ? 1 : 2);
    const completed = [harvested, task.done, state.unlocked];
    tabs.forEach(({ b, label }, i) => {
      put(b, (completed[i] ? "✓ " : "") + label);
      b.setAttribute("aria-pressed", String(active === i));
    });
    put(counts, native + " " + color.name + " plots · +" + state.level + " food each · " + wired + "/" + fields + " in reach");
    put(pantry, "Shared pantry · " + state.food + " food · " + state.seats + " seats · " +
      state.blankets + (state.blankets === 1 ? " blanket" : " blankets"));
    const harvestTip = harvested
      ? "Your harvest boosted exports! Each new friend needs " + HIRE_FOOD + " food per level. Each grazing plot supports one seat, up to " +
        SEATS_PER_BLANKET + " per blanket. " + (world.plots.size > state.blankets * SEATS_PER_BLANKET
          ? "Place a blanket on bare dirt for more seats." : "Add fields to fill our blankets.")
      : !fields ? "Plan a grazing plot first. Once it’s delivered, till it and plant grass."
      : ready ? "Tap a ripe patch of grass here to stock the pantry and boost exports. Come back to my beacon for the next lesson."
      : "Tap a wild field to till, then tap again to plant. Harvest ripe grass to stock the pantry and boost exports.";
    const lesson = [
      { title: harvested ? "First harvest complete" : "Gather grass", progress: ready + " ripe",
        tip: harvestTip, label: !fields ? "Plan a field" : harvested ? "Open Emerald Valley" : "Back to the pasture",
        action: !fields ? "layout" : harvested ? "farm" : "close" },
      { ...task, progress: state.progress },
      { title: "Next stop · " + state.next, progress: state.trips,
        tip: state.travel, label: "Open travel map", action: "travel" },
    ] as const;
    const current = lesson[active]!;
    put(title, current.title);
    put(status, current.progress);
    put(tip, current.tip);
    put(action, current.label);
    action.onclick = actions[current.action];
    layout.hidden = current.action === "layout";
    build.hidden = current.action === "build";
  }
  refresh();
  return refresh;
}
