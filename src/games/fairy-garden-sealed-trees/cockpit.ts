import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { roadReach } from "./road-traffic";
import "./cockpit.css";

const paths = {
  forward: "M5 12 12 5 19 12M12 5V20",
  left: "M12 5 5 12 12 19M5 12H20",
  right: "M12 5 19 12 12 19M19 12H4",
  back: "M5 12 12 19 19 12M12 19V4",
  turnLeft: "M4 4V11H11M4 11A8.5 8.5 0 1 1 9 20",
  turnRight: "M20 4V11H13M20 11A8.5 8.5 0 1 0 15 20",
  road: "M4 21 8 3M20 21 16 3M12 4V7M12 11V14M12 18V21",
  color: "M3 9 8 3H16L21 9 12 21ZM3 9H21M8 3 6 9 12 21 18 9 16 3",
  rail: "M7 3V21M17 3V21M4 6H20M4 12H20M4 18H20",
  locked: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17",
  remove: "M4 8H20M6 8 7 21H17L18 8M9 8V4H15V8M10 12V17M14 12V17",
  scoop: "M20 3 16 11 3 15 8 20H17Q21 18 16 11M8 4V11M5 8 8 11 11 8",
  dump: "M3 3 7 9 19 5 17 13 9 15Q5 15 7 9M13 18V19M18 17V18M21 20V21",
  exit: "M13 4H4V20H13M9 12H21M16 7 21 12 16 17",
};

function icon(key: keyof typeof paths) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", paths[key]);
  svg.append(path);
  return svg;
}

export function mountCockpit(root: HTMLElement, mode: "sandbox" | "dwarf", action: (key: string) => void) {
  const digging = mode === "sandbox";
  const deck = document.createElement("section");
  deck.className = "fgst-cockpit";
  deck.setAttribute("aria-label", digging ? "Excavator controls" : "Dwarf controls");
  function group(name: string, label: string) {
    const row = document.createElement("div");
    row.className = "cab-" + name;
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", label);
    deck.append(row);
    return row;
  }
  function button(parent: HTMLElement, key: keyof typeof paths | "work", text: string) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.action = key;
    if (key !== "work") b.append(icon(key));
    b.append(text);
    b.onclick = () => action(key);
    parent.append(b);
    return b;
  }

  const status = group("status", digging ? "Excavator" : "Dwarf");
  const resource = document.createElement("strong");
  const message = document.createElement("span");
  message.setAttribute("role", "status");
  status.append(resource, message);
  const exit = button(status, "exit", "Exit");
  exit.title = "Exit to the map";

  const pad = group("pad", "Movement");
  const turn = digging ? "Orbit" : "Turn";
  const move = digging ? "Drive" : "Strafe";
  for (const [key, label] of [
    ["turnLeft", turn + " left"], ["forward", "Move forward"], ["turnRight", turn + " right"],
    ["left", move + " left"], ["back", "Move back"], ["right", move + " right"],
  ] as const) {
    const b = button(pad, key, "");
    b.title = label;
    b.setAttribute("aria-label", label);
  }

  const tools = group("tools", "Choose a tool");
  const options = digging
    ? [button(tools, "scoop", "Scoop"), button(tools, "dump", "Dump")]
    : [button(tools, "road", "Road"), button(tools, "rail", "Rail"), button(tools, "remove", "Remove")];
  const rail = digging ? undefined : options[1];
  const build = group("build", digging ? "Dig" : "Paving");
  const color = digging ? null : button(build, "color", "");
  const gemName = document.createElement("span");
  const range = document.createElement("small");
  if (color) {
    color.title = "Cycle road color (C). Grind gems to unlock new colors.";
    color.setAttribute("aria-keyshortcuts", "C");
    color.append(gemName, range);
  }
  const work = button(build, "work", "Use tool");
  work.disabled = true;
  root.append(deck);

  const labels: Record<string, string> = {
    scoop: "Scoop soil", dump: "Dump soil", road: "Lay road", rail: "Lay track", remove: "Remove path",
  };
  function refresh(
    tool: string, label: string, hint: string, canBuild: boolean, railLocked: boolean,
    level = -1, upgrading = false,
  ) {
    if (color && color.dataset.level !== String(level)) {
      const gem = GEM_LADDER[level];
      const reach = roadReach(level);
      color.dataset.level = String(level);
      color.style.setProperty("--cab-color", gem?.fill ?? "#e4ae71");
      color.style.setProperty("--cab-gem", level === TOP_GEM
        ? "linear-gradient(135deg," + RAINBOW_STOPS.join(",") + ")" : "var(--cab-color)");
      gemName.textContent = gem?.name ?? "Plain";
      range.textContent = reach + (reach === 1 ? " tile" : " tiles");
      color.setAttribute("aria-label", "Cycle road color · " + gemName.textContent + " · " + range.textContent);
    }
    if (resource.textContent !== label) resource.textContent = label;
    if (message.textContent !== hint) message.textContent = hint;
    for (const option of options) {
      const selected = String(option.dataset.action === tool);
      if (option.getAttribute("aria-pressed") !== selected) option.setAttribute("aria-pressed", selected);
    }
    if (rail && rail.dataset.locked !== String(railLocked)) {
      rail.dataset.locked = String(railLocked);
      rail.firstChild!.replaceWith(icon(railLocked ? "locked" : "rail"));
      rail.title = railLocked ? "Rail locked · Show how to unlock" : "Rail";
      rail.setAttribute("aria-label", rail.title);
    }
    const caption = upgrading ? "Upgrade road" : labels[tool] ?? "Use tool";
    if (work.textContent !== caption) work.textContent = caption;
    if (work.disabled === canBuild) work.disabled = !canBuild;
  }

  return { refresh, destroy: () => deck.remove() };
}
