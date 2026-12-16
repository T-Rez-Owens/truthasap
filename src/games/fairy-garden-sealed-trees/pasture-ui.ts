import { PORTS } from "./atlas";
import { findCreatureKind } from "./creatures";
import { drawCreature } from "./draw";
import { regionIndex } from "./geography";
import { PEACH_GOAL, peachRate } from "./meadow";
import { HIRE_FOOD, SEATS_PER_BLANKET, SEATS_PER_FIELD, picnicCapacity, picnicGuests } from "./picnic";
import { minerStatus } from "./provision";
import type { SaveData } from "./save";
import { cropSeconds, type PlotStage, type World } from "./world";
import "./pasture.css";

interface PastureActions {
  residents(): number;
  dwarfs(): number;
  room(): number;
  blanket(): void;
  recruit(): void;
  fields(): void;
  upgrades(): void;
  soil(): void;
  build(): void;
  freight(): void;
  focus(stage: PlotStage): void;
  mine(): void;
  quarries(): void;
  change(): void;
}

const requirements = new Intl.ListFormat("en", { type: "conjunction" });

// The pantry and picnic seats are shared. Clicking a crop stage must find
// a field on the shore where the fairy is actually standing.
export function pastureState(world: World, residents: number) {
  const counts: Record<PlotStage, number> = { wild: 0, tilled: 0, growing: 0, ripe: 0 };
  let next = Infinity;
  for (const plot of world.plots.values()) {
    if (regionIndex(plot.x, plot.y) !== world.activeIsland) continue;
    counts[plot.stage]++;
    if (plot.stage === "growing") next = Math.min(next, (1 - plot.grow) * cropSeconds(world, plot));
  }
  const capacity = picnicCapacity(world);
  const seats = SEATS_PER_BLANKET * world.picnic.blankets.length;
  const plots = Math.max(0, Math.ceil((residents + 1) / SEATS_PER_FIELD) - world.plots.size);
  const blankets = Math.max(0, Math.ceil((residents + 1 - seats) / SEATS_PER_BLANKET));
  const food = Math.max(0, HIRE_FOOD - world.picnic.food);
  const needs = [
    plots && `${plots} grass plot${plots === 1 ? "" : "s"}`,
    blankets && `${blankets} blanket${blankets === 1 ? "" : "s"}`,
    food && `${food} more food`,
  ].filter((need): need is string => typeof need === "string");
  const tip = needs.length ? "For another friend, add " + requirements.format(needs) + "."
    : `Each friend needs a plot and a picnic seat. Set aside ${HIRE_FOOD} food per recruit level.`;
  const field = counts.ripe ? "Clip ripe grass to refill the pantry."
    : counts.tilled ? "Tap tilled plots to sow grass."
    : counts.wild ? "Tap wild plots to till them."
    : Number.isFinite(next) ? `Next cut in ${Math.ceil(next)}s. Grass nearby helps it grow.`
    : "Plan your first grass plots here.";
  return { counts, capacity, seats, plots, blankets, food, tip, field };
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function put(el: HTMLElement, value: string | number) {
  if (el.textContent !== String(value)) el.textContent = String(value);
}
function button(label: string, action: () => void) {
  const b = node("button", label);
  b.type = "button";
  b.onclick = action;
  return b;
}

export function renderPasture(list: HTMLElement, world: World, save: SaveData, actions: PastureActions): () => void {
  const area = node("section");
  area.className = "fgst-pasture";
  area.setAttribute("aria-label", "Food and picnic seats");

  const picnic = node("header");
  const portrait = node("canvas");
  portrait.width = 170;
  portrait.height = 148;
  portrait.setAttribute("aria-hidden", "true");
  const summary = node("div");
  const friends = node("strong");
  const pantry = node("span");
  const meal = node("small");
  summary.append(friends, pantry, meal);
  picnic.append(portrait, summary);
  const capacity = node("div");
  const numbers = node("strong");
  const tip = node("p");
  const choices = node("nav");
  const plan = button("Plan plots", actions.fields);
  const blanket = button("Place blanket", actions.blanket);
  const hire = button("Recruit", actions.recruit);
  choices.append(plan, blanket, hire);
  capacity.append(numbers, tip, choices);

  const fields = node("article");
  const fieldName = node("strong", (PORTS[world.activeIsland]?.name ?? "Garden Isle") + " grass");
  const fieldTip = node("p");
  const stages = node("nav");
  const tiles = (["wild", "tilled", "growing", "ripe"] as const).map(stage => {
    const tile = button(stage[0]!.toUpperCase() + stage.slice(1), () => actions.focus(stage));
    const count = node("strong");
    tile.prepend(count);
    tile.dataset.stage = stage;
    stages.append(tile);
    return { tile, count, stage };
  });
  const rate = node("small");
  fields.append(fieldName, stages, fieldTip, rate);
  if (!world.meadow || world.meadow.blue) {
    const tools = node("nav");
    tools.className = "pasture-tools";
    tools.append(button("Farm upgrades", actions.upgrades), button("Paint soil", actions.soil),
      button("Belts & roads", actions.build), button("Freight", actions.freight));
    fields.append(tools);
  }

  const mine = node("aside");
  const stock = node("small");
  const toggle = button("", () => {
    world.provision.enabled = !world.provision.enabled;
    actions.change();
    refresh();
  });
  toggle.setAttribute("aria-label", "Feed dwarfs");
  const supplies = node("p", "Dwarfs spend 1 food and 1 dirt to mine gems and metal. Every third load brings helium.");
  const state = node("strong");
  const dig = node("nav");
  dig.append(button("Dig for dirt", actions.mine), button("Machine levels", actions.quarries));
  mine.append(toggle, node("strong", "Metal Mountain"), stock, supplies, state, dig);
  area.append(picnic, capacity, fields, mine);
  list.append(area);

  let shown = "";
  function refresh() {
    const pop = actions.residents();
    const snapshot = pastureState(world, pop);
    const { counts, seats } = snapshot;
    const guests = picnicGuests(world);
    const current = guests[0]?.kind ?? "bunny";
    if (current !== shown) {
      const c = portrait.getContext("2d")!;
      c.clearRect(0, 0, portrait.width, portrait.height);
      drawCreature(c, findCreatureKind(current), 83, 122, 30, .3, { facing: 1, hop: 0, happy: true });
      shown = current;
    }
    put(friends, `${pop} / ${snapshot.capacity} friends`);
    put(pantry, `${world.picnic.food} food in the pantry`);
    put(meal, guests.length ? `${guests.length} at the picnic`
      : !seats ? "Lay a blanket on raw dirt."
      : !world.picnic.food ? "Cut grass for the picnic."
      : !pop ? "Recruit a picnic guest." : `Next picnic in ${Math.ceil(world.picnic.next)}s`);
    put(numbers, `${world.plots.size} plots · ${seats} seats · ${SEATS_PER_BLANKET} per blanket`);
    put(tip, snapshot.tip);
    plan.dataset.need = String(snapshot.plots > 0);
    blanket.dataset.need = String(snapshot.blankets > 0);
    hire.dataset.need = String(pop < snapshot.capacity && !snapshot.food);
    for (const { tile, count, stage } of tiles) {
      put(count, counts[stage]);
      tile.disabled = !counts[stage];
      tile.setAttribute("aria-label", `${stage} grass · ${counts[stage]} plots · Find next`);
    }
    put(fieldTip, snapshot.field + " Choose a stage above to find the next plot.");
    const m = world.meadow;
    rate.hidden = !m;
    if (m) put(rate, !m.peachReady ? `Boat goal · ${peachRate(m)} / ${PEACH_GOAL} grass in the last minute`
      : !m.blue ? "Boat goal met! Visit Pine Key from Planet." : `All islands · ${peachRate(m)} grass in the last minute`);
    put(stock, `${world.meadow?.dirt ?? 0} dirt · ${save.metal} metal`);
    put(state, minerStatus(world, actions.dwarfs(), actions.room()));
    toggle.setAttribute("aria-pressed", String(world.provision.enabled));
    put(toggle, world.provision.enabled ? "Feeding on" : "Feeding off");
  }
  refresh();
  return refresh;
}
