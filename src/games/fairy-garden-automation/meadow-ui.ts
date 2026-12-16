import { findCreatureKind } from "./creatures";
import { dockIcon } from "./dock-art";
import { drawCreature, drawGem } from "./draw";
import { recruitPrice } from "./economy";
import { machineDepth, mudCost, PEACH_GOAL, peachRate } from "./meadow";
import type { SaveData } from "./save";
import { DESIGNS, type World } from "./world";
import "./meadow.css";

interface MeadowActions {
  residents(): number;
  population(home: "muddy" | "emerald"): number;
  recruitPig(): void;
  recruitGardener(): void;
  mine(): void;
  planet(): void;
  splash(target: "field" | "mountain"): void;
  changed(): void;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, style = "", text = "") {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}

function icon(kind: "piglet" | "bunny" | "peach") {
  const art = node("canvas");
  art.setAttribute("aria-hidden", "true");
  art.width = art.height = 96;
  const ctx = art.getContext("2d")!;
  if (kind === "peach") drawGem(ctx, 1, 48, 48, 39, 0);
  else drawCreature(ctx, findCreatureKind(kind), 46, 85, 22, 0, { facing: 1, hop: 0, happy: true });
  return art;
}

function setText(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

export function renderMeadow(list: HTMLElement, world: World, save: SaveData, actions: MeadowActions): () => void {
  const meadow = world.meadow!;
  list.classList.add("fga-meadow");
  function button(text: string, onClick: () => void, style = "") {
    const b = node("button", style, text);
    b.type = "button";
    b.onclick = () => { onClick(); refresh(); };
    return b;
  }

  const voyage = node("section", "mud-voyage");
  const title = node("div", "mud-line");
  const rate = node("strong");
  const planet = button("Visit planet", actions.planet, "mud-planet");
  planet.prepend(dockIcon("atlas"));
  title.append(icon("peach"), rate, planet);
  const meter = node("progress");
  meter.max = PEACH_GOAL;
  meter.setAttribute("aria-label", "Peach gems per minute for Pine Key");
  const hint = node("p");
  voyage.append(title, meter, hint);

  const stats = node("div", "mud-stats");
  function stat(label: string) {
    const cell = node("div");
    const value = node("strong");
    cell.append(value, node("span", "", label));
    stats.append(cell);
    return value;
  }
  const mud = stat("Mud in stock");
  const depth = stat("Mine depth");
  const basket = stat("Basket gems");
  list.append(voyage, stats);

  const manual = node("div", "mud-pair");
  function splash(target: "field" | "mountain", label: string) {
    const b = button(label, () => actions.splash(target), "mud-" + target);
    const cost = node("small");
    b.append(cost);
    manual.append(b);
    return () => {
      const price = mudCost(meadow, target);
      setText(cost, `${price} mud`);
      b.disabled = meadow.mud < price;
    };
  }
  const field = splash("field", "Splash field");
  const mountain = splash("mountain", "Raise mountain");

  // Update the pressed state in place so a moving meter never steals scroll or focus.
  function choices<T extends string>(label: string, options: [T, string][], choose: (value: T) => void) {
    const group = node("div", "mud-choices");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    const buttons = options.map(([value, caption]) => {
      const b = button(caption, () => { choose(value); actions.changed(); });
      if (caption.length === 1) {
        b.title = value[0]!.toUpperCase() + value.slice(1);
        b.setAttribute("aria-label", b.title);
      }
      group.append(b);
      return { b, value };
    });
    list.append(node("strong", "mud-label", label), group);
    return (current: T) => {
      for (const { b, value } of buttons) {
        const pressed = String(current === value);
        if (b.getAttribute("aria-pressed") !== pressed) b.setAttribute("aria-pressed", pressed);
      }
    };
  }
  const target = choices<typeof meadow.target>("Auto splash", [
    ["field", "Fields"], ["mountain", "Mountain"], ["stock", "Save mud"],
  ], value => meadow.target = value);
  const tutorial = node("p", "mud-hint");
  list.append(tutorial, manual);
  const direction = choices<typeof meadow.direction>("Field direction", [
    ["all", "All"], ["north", "N"], ["south", "S"], ["east", "E"], ["west", "W"],
  ], value => meadow.direction = value);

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
  const mine = button("Mine", actions.mine, "mud-mine");
  mine.prepend(dockIcon("dig"));
  const next = node("span");
  const blueprints = node("div", "mud-line mud-blueprint");
  blueprints.append(next, mine);
  list.append(price, helpers, blueprints);

  const plans = DESIGNS.map(d => ({ name: d.name, depth: machineDepth(d.kind) })).sort((a, b) => a.depth - b.depth);
  function friends(home: "muddy" | "emerald", name: string) {
    const count = actions.population(home);
    return `${count} ${name} friend${count === 1 ? "" : "s"}`;
  }
  function refresh() {
    const current = peachRate(meadow);
    setText(rate, `${current} Peach/min`);
    if (meter.value !== Math.min(PEACH_GOAL, current)) meter.value = current;
    setText(hint, meadow.blue ? "Blue soil arrived! Print your machines in the Workshop."
      : save.atlas.routes[0]?.unlocked ? "The Workshop opens when your boat brings Blue soil home from Pine Key."
      : meadow.peachReady ? "Visit the planet and pick Pine Key. Build a free boat route to bring Blue soil home."
      : `Harvest ${PEACH_GOAL} Peach in 60 seconds to unlock Pine Key. More fields and Bunnies help.`);
    setText(mud, String(meadow.mud));
    setText(depth, String(meadow.depth));
    setText(basket, String(meadow.basket.reduce((a, b) => a + b, 0)));
    field();
    mountain();
    target(meadow.target);
    direction(meadow.direction);
    setText(tutorial, meadow.target === "stock"
      ? `Tap Piglet to roll mud. Tap shore water to place a field for ${mudCost(meadow, "field")} mud.`
      : "Tap Piglet to roll mud faster. Choose Save mud to place a field by tapping a gold shore tile.");
    setText(price, `Helpers · ${recruitPrice(1, actions.residents())} sparkle each`);
    setText(piglets, friends("muddy", "Muddy"));
    setText(gardeners, friends("emerald", "Emerald"));
    const pending = plans.find(plan => plan.depth > save.deepest);
    const designs = plans.filter(p => p.depth === pending?.depth).map(p => p.name).join(" & ");
    setText(next, pending ? `Depth ${pending.depth} · ${designs}. ` +
      (pending.depth > meadow.depth ? "Raise the mountain to reach the blueprint." : "Mine for blueprints!")
      : "All blueprint depths cleared!");
  }
  refresh();
  return refresh;
}
