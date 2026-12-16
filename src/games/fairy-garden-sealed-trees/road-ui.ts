import { roadColors, type Circuits } from "./circuits";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { roadReach } from "./road-traffic";
import type { World } from "./world";
import "./road-ui.css";

const modes = {
  free: ["Free", "Auto takes the shortest path, even off road."],
  prefer: ["Prefer roads", "Auto takes the fastest route, including longer trips by road."],
  strict: ["Strict", "Auto stays within road reach. Connect your machines to their jobs."],
} as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function label(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

function select(button: HTMLButtonElement, active: boolean) {
  if (button.getAttribute("aria-pressed") !== String(active)) button.setAttribute("aria-pressed", String(active));
}

function reach(color: number) {
  const n = roadReach(color);
  return n ? n + (n === 1 ? " tile" : " tiles") + " away" : "Road only";
}

export function mountTraffic(host: HTMLElement, world: World, circuits: Circuits, changed: () => void): () => void {
  const root = el("section");
  root.className = "fgst-traffic";
  root.setAttribute("aria-label", "Road settings");
  function group(name: string) {
    const row = el("div");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", name);
    return row;
  }
  function button(parent: HTMLElement, name: string, click: () => void) {
    const node = el("button", name);
    node.type = "button";
    node.onclick = click;
    parent.append(node);
    return node;
  }

  const header = el("header");
  const range = el("strong");
  header.append(el("strong", "Road color"), range);
  const swatches = group("Road color");
  swatches.className = "traffic-colors";
  const note = el("p");
  note.setAttribute("role", "status");
  let inspected: number | undefined;
  const palette = [{ name: "Plain", fill: "#bdb4ce" }, ...GEM_LADDER].map(({ name, fill }, i) => {
    const color = i - 1;
    const b = button(swatches, name, () => {
      if (!roadColors(circuits).includes(color)) {
        inspected = color;
        refresh();
        return;
      }
      inspected = undefined;
      world.traffic.color = color;
      apply();
    });
    b.dataset.color = String(color);
    const stripe = el("span");
    stripe.setAttribute("aria-hidden", "true");
    stripe.style.background = color === TOP_GEM ? "linear-gradient(90deg," + RAINBOW_STOPS.join(",") + ")" : fill;
    b.prepend(stripe);
    return { b, color, name };
  });

  const routes = group("Auto routing");
  routes.className = "traffic-routes";
  routes.append(el("strong", "Auto"));
  const choices = (Object.keys(modes) as (keyof typeof modes)[]).map(mode => {
    const b = button(routes, modes[mode][0], () => { world.traffic.mode = mode; apply(); });
    b.dataset.mode = mode;
    b.title = modes[mode][1];
    return { b, mode };
  });
  const routing = el("p");
  const switches = el("div");
  function toggle(key: "protect" | "manual", name: string) {
    const row = el("label", name);
    const check = el("input");
    check.type = "checkbox";
    check.setAttribute("role", "switch");
    check.onchange = () => { world.traffic[key] = check.checked; apply(); };
    row.append(check);
    switches.append(row);
    return check;
  }
  const protect = toggle("protect", "Auto avoids tilled plots except to plant");
  const manual = toggle("manual", "Keep my driving within road reach");
  root.append(header, swatches, note, routes, routing, switches,
    el("p", "Driving over tilled ground turns it wild. Growing and ripe crops stay safe."));
  host.append(root);

  function apply() {
    refresh();
    changed();
  }
  function refresh() {
    const traffic = world.traffic;
    const unlocked = roadColors(circuits);
    if (inspected !== undefined && unlocked.includes(inspected)) inspected = undefined;
    for (const { b, color, name } of palette) {
      const locked = !unlocked.includes(color);
      if (b.dataset.locked !== String(locked)) {
        b.dataset.locked = String(locked);
        b.title = name + " road · " + reach(color) + (locked ? " · Grind 1 " + name + " to unlock" : "");
        b.setAttribute("aria-label", b.title);
      }
      select(b, traffic.color === color);
    }
    for (const { b, mode } of choices) select(b, traffic.mode === mode);
    label(range, (GEM_LADDER[traffic.color]?.name ?? "Plain") + " · " + reach(traffic.color));
    const clue = traffic.color < 0 ? "Tap a lock for its recipe." : "Machines in reach drive ×1.25 off road.";
    label(note, inspected === undefined
      ? clue + " Upgrades cost the usual tile price. Reach can only increase."
      : "Grind 1 " + GEM_LADDER[inspected]!.name + " in Splitters & circuits to reach " + reach(inspected) + ".");
    label(routing, modes[traffic.mode][1]);
    protect.checked = traffic.protect;
    manual.checked = traffic.manual;
  }
  refresh();
  return refresh;
}
