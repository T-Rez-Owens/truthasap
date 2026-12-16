import { drawGem, roundRect, star } from "./draw";
import { drawFieldPlot, drawMachine, drawWorkshop } from "./iso-draw";
import { UPGRADE_KEYS, canUpgrade, upgradeOffer, type UpgradeKey, type UpgradeWallet } from "./upgrades";
import type { World } from "./world";
import "./upgrades.css";

function node<K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text = "") {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}

function icon(key: UpgradeKey): HTMLCanvasElement {
  const canvas = node("canvas", "fgst-upgrade-art");
  canvas.width = canvas.height = 112;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  if (key === "width" || key === "beds") {
    drawMachine(ctx, key === "width" ? "tiller" : "truck", { x: 28, y: 35 }, "se", 0, {
      scale: 1.05, working: false, cargo: key === "beds" ? 2 : 0, selected: false, driver: null,
    });
  } else if (key === "workshop") {
    drawWorkshop(ctx, { x: 28, y: 43 }, 0, { color: "#ff9f6e", t: 0.65 });
  } else if (key === "sunroot") {
    drawFieldPlot(ctx, { x: 28, y: 39 }, "growing", 0.9, true, 0);
    star(ctx, 28, 19, 18, 10, 0.68);
    ctx.fillStyle = "#ffc44d";
    ctx.fill();
    ctx.strokeStyle = "#c56b34";
    ctx.stroke();
    drawGem(ctx, 2, 28, 19, 10, 0);
  } else if (key === "belts") {
    roundRect(ctx, 5, 28, 46, 14, 7);
    ctx.fillStyle = "#554c71";
    ctx.fill();
    ctx.fillStyle = "#deceff";
    for (let x = 10; x < 46; x += 8) ctx.fillRect(x, 31, 3, 8);
    drawGem(ctx, 1, 21, 20, 8, 0);
    drawGem(ctx, 0, 36, 22, 6, 0);
  } else {
    const soil = key === "soil";
    drawFieldPlot(ctx, { x: 28, y: soil ? 29 : 36 }, soil ? "tilled" : "growing", 0.75, !soil, 0);
  }
  return canvas;
}

function visibleUpgrades(world: World): readonly UpgradeKey[] {
  return world.meadow && !world.meadow.blue ? ["sunroot"] : UPGRADE_KEYS;
}

export function renderUpgradeLink(list: HTMLElement, world: World, wallet: UpgradeWallet, open: () => void) {
  const link = node("button", "fgst-button fgst-upgrade-link");
  link.type = "button";
  link.setAttribute("aria-label", "Farm upgrades");
  link.onclick = open;
  const badge = node("span", "");
  link.append(node("strong", "", "Farm upgrades"), badge);
  list.append(link);
  const refresh = () => {
    const ready = visibleUpgrades(world).filter(key => canUpgrade(world, wallet, key)).length;
    const label = ready ? `${ready} ready` : visibleUpgrades(world).some(key => upgradeOffer(world, key).cost) ? "View costs" : "All fitted";
    if (badge.textContent !== label) {
      link.dataset.ready = String(ready > 0);
      badge.textContent = label;
    }
  };
  refresh();
  return refresh;
}

export function renderUpgrades(
  list: HTMLElement, world: World, wallet: UpgradeWallet, from: "farm" | "workshop",
  close: () => void, buy: (key: UpgradeKey) => void,
) {
  const header = node("div", "fgst-upgrades-head");
  const back = node("button", "fgst-button fgst-button--small", from === "farm" ? "‹ Emerald Valley" : "‹ Workshop");
  back.type = "button";
  back.onclick = close;
  const stock = node("span", "");
  header.append(back, node("strong", "", "Farm upgrades"), stock);
  list.append(header);
  if (world.meadow && !world.meadow.blue) {
    list.append(node("p", "fgst-shop__note", "Bring Blue soil home from Pine Key to open the Workshop and machine upgrades."));
  }
  const offers = visibleUpgrades(world).map(key => {
    const { name, level, max, description, effect, next, cost, requiredHeat } = upgradeOffer(world, key);
    const card = node("section", "fgst-upgrade");
    card.dataset.upgrade = key;
    const title = node("strong", "fgst-upgrade-title", name);
    title.append(node("small", "", next ? `${level}/${max}` : "✓ Fitted"));
    const benefit = node("span", "fgst-upgrade-benefit", next ? effect + " → " : "");
    benefit.append(node("b", "", next ?? effect));
    card.append(icon(key), title, benefit, node("p", "", description));
    list.append(card);
    if (!cost) return;
    const purchase = node("div", "fgst-upgrade-cost");
    if (requiredHeat) {
      const cleared = wallet.siegeHeat ?? 0;
      const gate = node("span", "", cleared >= requiredHeat
        ? `✓ Heat ${requiredHeat}` : `Clear Heat ${requiredHeat} · Best ${cleared}`);
      gate.dataset.short = String(cleared < requiredHeat);
      purchase.append(gate);
    }
    const items = (["metal", "wood", "plans"] as const).map(resource => {
      const n = cost[resource];
      const noun = resource === "plans" && n === 1 ? "plan" : resource;
      const chip = node("span", "", `${n} ${noun}`);
      purchase.append(chip);
      return { chip, resource, n };
    });
    const button = node("button", "fgst-button fgst-button--small fgst-button--buy", "Buy");
    button.type = "button";
    button.setAttribute("aria-label", `Buy ${name} for ${items.map(item => item.chip.textContent).join(", ")}`);
    button.onclick = () => buy(key);
    purchase.append(button);
    card.append(purchase);
    return () => {
      button.disabled = !canUpgrade(world, wallet, key);
      for (const { chip, resource, n } of items) {
        const have = resource === "metal" ? wallet.metal : world[resource];
        chip.dataset.short = String(have < n);
        chip.title = have < n ? `Need ${n - have} more ${resource}` : `${have} in stock`;
      }
    };
  });
  list.append(node("p", "fgst-shop__note", "Gather wood in Forestry, mine metal with dwarves and dig for construction supplies in Mud Valley."));
  const refresh = () => {
    const label = `You have ${wallet.metal} metal · ${world.wood} wood · ${world.plans} plans`;
    if (stock.textContent === label) return;
    stock.textContent = label;
    for (const update of offers) update?.();
  };
  refresh();
  return refresh;
}
