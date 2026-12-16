import { findCreatureKind } from "./creatures";
import { dockIcon } from "./dock-art";
import { drawCreature } from "./draw";
import { recruitPrice } from "./economy";
import { metalBoost, mudCost, PEACH_GOAL, peachRate, pitSize, rollBoost } from "./meadow";
import type { SaveData } from "./save";
import { spyHint } from "./spy";
import type { World } from "./world";
import "./meadow.css";

interface MeadowActions {
  residents(): number;
  population(home: "muddy" | "emerald"): number;
  recruitPig(): void;
  recruitGardener(): void;
  mine(): void;
  planet(): void;
  splash(target: "pit" | "mountain"): void;
  changed(): void;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, style = "", text = "") {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}

function icon(kind: "piglet" | "bunny") {
  const art = node("canvas");
  art.setAttribute("aria-hidden", "true");
  art.width = art.height = 96;
  const ctx = art.getContext("2d")!;
  drawCreature(ctx, findCreatureKind(kind), 46, 85, 22, 0, { facing: 1, hop: 0, happy: true });
  return art;
}

function setText(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

export function renderMeadow(list: HTMLElement, world: World, save: SaveData, actions: MeadowActions): () => void {
  const meadow = world.meadow!;
  list.classList.add("fgst-meadow");
  function button(text: string, onClick: () => void, style = "") {
    const b = node("button", style, text);
    b.type = "button";
    b.onclick = () => { onClick(); refresh(); };
    return b;
  }

  const stats = node("div", "mud-stats");
  function stat(label: string) {
    const cell = node("div");
    const value = node("strong");
    cell.append(value, node("span", "", label));
    stats.append(cell);
    return value;
  }
  const dirt = stat("Dirt in pit");
  const mud = stat("Ready mud");
  const depth = stat("Mine depth");
  const mine = button("Mine", actions.mine, "mud-mine");
  mine.prepend(dockIcon("dig"));
  const next = node("span");
  const source = node("div", "mud-line mud-source");
  source.append(next, mine);
  const delivery = node("p", "mud-hint");
  delivery.setAttribute("role", "status");
  list.append(stats, source, delivery);

  const projects = node("div", "mud-pair");
  const reserved = () => save.expansion.job?.mud ? save.expansion.job.count : 0;
  function project(target: "pit" | "mountain", label: string) {
    const b = button(label, () => actions.splash(target), "mud-" + target);
    const cost = node("small");
    b.append(cost);
    projects.append(b);
    return () => {
      const price = mudCost(meadow, target);
      setText(cost, `${price} mud`);
      b.disabled = meadow.mud - reserved() < price || !!meadow.haul || !!meadow.flights.length;
    };
  }
  const pit = project("pit", "Widen mud pit");
  const mountain = project("mountain", "Raise mountain");
  const gains = node("div", "mud-pair mud-gains");
  const speed = node("small");
  const metals = node("small");
  gains.append(speed, metals);
  list.append(projects, gains, node("p", "mud-hint",
    "A wider pit speeds up rolling and opens the flight path. Each new slope adds a mine floor and helps dwarfs mine faster."));

  const helpers = node("div", "mud-pair");
  function recruit(kind: "piglet" | "bunny", action: () => void) {
    const b = button("", action, "mud-friend");
    const count = node("small");
    const name = node("span", "", "Recruit " + findCreatureKind(kind).name);
    name.append(count);
    b.append(icon(kind), name);
    helpers.append(b);
    return count;
  }
  const piglets = recruit("piglet", actions.recruitPig);
  const gardeners = recruit("bunny", actions.recruitGardener);
  const price = node("strong", "mud-label");
  list.append(price, helpers);

  const voyage = node("section", "mud-voyage");
  const title = node("div", "mud-line");
  const rate = node("strong");
  const planet = button("Routes", actions.planet, "mud-planet");
  planet.prepend(dockIcon("atlas"));
  title.append(dockIcon("terraform"), rate, planet);
  const meter = node("progress");
  meter.max = PEACH_GOAL;
  meter.setAttribute("aria-label", "Grass harvested per minute for Pine Key");
  const hint = node("p");
  voyage.append(title, meter, hint);
  const trail = node("p", "mud-blueprint");
  list.append(voyage, trail);

  function friends(home: "muddy" | "emerald", name: string) {
    const count = actions.population(home);
    return `${count} ${name} friend${count === 1 ? "" : "s"}`;
  }
  function refresh() {
    const current = peachRate(meadow);
    setText(rate, `${current} grass/min`);
    if (meter.value !== Math.min(PEACH_GOAL, current)) meter.value = current;
    setText(hint, meadow.blue ? "Grind gems into colored soil to grow more grass. Feed dwarfs grass and dirt to mine gems."
      : save.atlas.routes[0]?.unlocked ? "The Workshop opens when your boat brings Blue soil home from Pine Key."
      : meadow.peachReady ? "Ask a dwarf to build the boat to Pine Key."
      : `Harvest ${PEACH_GOAL} grass in 60 seconds to unlock Pine Key. Add fields and recruit Bunnies to help.`);
    setText(dirt, String(meadow.dirt));
    setText(mud, String(Math.max(0, meadow.mud - reserved())));
    setText(depth, String(meadow.depth));
    setText(next, !meadow.dirt ? "Pit empty. Dig in the mine to send dirt here."
      : "Pigs roll one dirt into one mud. Dwarfs use dirt to mine. Tap a Piglet in the pit to help.");
    const job = meadow.haul;
    const active = job ?? meadow.flights[0];
    const target = active?.target === "pit" ? "Mud Valley" : "Metal Mountain";
    setText(delivery, active ? (job && !job.loaded ? "Picking up" : "Delivering") + ` ${active.cost} mud for ${target}…`
      : reserved() ? "Two mud are on their way to a field."
      : !actions.population("muddy") ? "Recruit a Piglet to roll and carry mud."
      : !meadow.blue ? "Plan farmland above. A Muddy friend carries two mud to each field."
      : "Keep a Muddy friend on foot to carry mud from the shed.");
    pit();
    mountain();
    const bonus = (factor: number) => "+" + Math.round((factor - 1) * 100) + "%";
    setText(speed, `Pit ${pitSize(meadow)} · ${bonus(rollBoost(meadow))} rolling`);
    setText(metals, `Depth ${meadow.depth} · ${bonus(metalBoost(meadow))} mining`);
    setText(price, `Helpers · ${recruitPrice(1, actions.residents())} sparkle each`);
    setText(piglets, friends("muddy", "Muddy"));
    setText(gardeners, friends("emerald", "Emerald"));
    setText(trail, spyHint(world, save.deepest));
  }
  refresh();
  return refresh;
}
