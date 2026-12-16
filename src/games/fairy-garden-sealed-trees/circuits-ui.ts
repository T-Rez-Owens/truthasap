import { fillTerrain } from "./expansion";
import { FILL_KINDS, FILL_LIMIT, OPERATORS, RECIPES, SHARES, circuitStatus, grindOne, type Circuits, type CircuitRule } from "./circuits";
import { TRAY_MAX } from "./economy";
import { EXPANSION_GOAL } from "./expansion";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM, shade } from "./palette";
import "./circuits.css";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat("en");
function display(n: number) {
  return n >= 1_000_000 ? compact.format(n) : exact.format(n);
}

function label(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = "") {
  const node = document.createElement(tag);
  node.className = "fgst-split-" + name;
  node.textContent = text;
  return node;
}

function button(name: string, label: string, click: () => void) {
  const b = el("button", name, label);
  b.type = "button";
  b.onclick = click;
  return b;
}

function gem(level: number) {
  const crystal = el("span", "gem");
  const { fill, light } = GEM_LADDER[level]!;
  const stops = level === TOP_GEM ? RAINBOW_STOPS : [light, fill, shade(fill, -0.22)];
  crystal.style.background = "linear-gradient(135deg, " + stops.join(",") + ")";
  return crystal;
}

// These two paths pulse on real arrivals only. CSS scales their endpoints
// with the output labels so the diagram works at phone widths as well.
function fork() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 80");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  function path(end: number) {
    const line = document.createElementNS(ns, "path");
    line.setAttribute("d", `M0 40 H24 C52 40 48 ${end} 75 ${end} H100`);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#d3cce6");
    line.setAttribute("stroke-width", "8");
    const dots = line.cloneNode() as SVGPathElement;
    dots.setAttribute("stroke-width", "4");
    dots.setAttribute("stroke-dasharray", "7 5");
    svg.append(line, dots);
    let pulse: Animation | undefined;
    let active: boolean | undefined;
    return (live: boolean, received: boolean) => {
      if (active !== live) {
        active = live;
        dots.setAttribute("stroke", live ? (end === 20 ? "#7646be" : "#147359") : "#f6efff");
      }
      // At most one animation per branch, even during a large delivery.
      if (received && !reduceMotion.matches && pulse?.playState !== "running") {
        if (!pulse) pulse = dots.animate([{ strokeDashoffset: "0" }, { strokeDashoffset: "-24" }], 240);
        else pulse.play();
      }
    };
  }
  return { svg, tray: path(20), grinder: path(60) };
}

export function mountCircuits(
  host: HTMLElement, state: Circuits, tray: number[], change: () => void,
  room = () => Math.max(0, TRAY_MAX - tray.reduce((sum, n) => sum + n, 0)),
  unlocked: (level: number) => boolean = () => true,
  sourceName: (level: number) => string = () => "the next island",
): () => void {
  const root = el("div", "panel");
  root.append(el("p", "intro", "Choose a color to split incoming gems. Each gem you grind makes fill and earns one matching soil for the Gem soil tab."));
  const colors = el("div", "colors");
  const choices = GEM_LADDER.map((color, i) => {
    const b = button("choice", "", () => select(i));
    const share = el("small", "share");
    b.setAttribute("aria-label", color.name + " splitter");
    b.append(gem(i), el("strong", "name", color.name), share);
    colors.append(b);
    return { b, share };
  });

  const flow = el("div", "flow");
  const source = el("div", "source");
  const tracks = fork();
  const toTray = el("div", "tray");
  const toGrinder = el("div", "grinder");
  const trayRate = el("strong", "rate");
  const grindRate = el("strong", "rate");
  const sent = el("span", "count");
  const ground = el("span", "count");
  toTray.append(trayRate, sent);
  toGrinder.append(grindRate, ground);
  flow.append(source, tracks.svg, toTray, toGrinder);

  let level = 0;
  let previousSent = 0;
  let previousGround = 0;
  const settings = el("div", "settings");
  const split = el("div", "ratio");
  split.append(el("strong", "label", "Grinder share"));
  const ratios = SHARES.map(n => {
    const b = button("percent", n + "%", () => {
      const rule = state.rules[level]!;
      if (!unlocked(level) || rule.share === n) return;
      rule.share = n;
      rule.phase = 0;
      apply();
    });
    split.append(b);
    return b;
  });

  const gate = el("div", "gate");
  const signal = el("select", "signal");
  signal.setAttribute("aria-label", "Circuit signal");
  const op = el("select", "operator");
  op.setAttribute("aria-label", "Circuit comparison");
  for (const sign of OPERATORS) op.add(new Option(sign === ">=" ? "≥" : sign === "<=" ? "≤" : sign, sign));
  const threshold = el("input", "threshold");
  threshold.type = "number";
  threshold.min = "0";
  threshold.inputMode = "numeric";
  threshold.required = true;
  threshold.setAttribute("aria-label", "Circuit threshold");
  gate.append(el("strong", "label", "Circuit"), signal, op, threshold);
  const reading = el("p", "reading");
  function syncGate(rule: CircuitRule) {
    op.hidden = threshold.hidden = rule.signal === "always";
    threshold.max = String(rule.signal === "fill" ? FILL_LIMIT : TRAY_MAX);
    threshold.value = String(rule.threshold);
    op.value = rule.op;
  }
  signal.onchange = () => {
    const rule = state.rules[level]!;
    rule.signal = signal.value as CircuitRule["signal"];
    rule.op = rule.signal === "stock" ? ">=" : "<";
    rule.threshold = rule.signal === "fill" ? 20 : 5;
    syncGate(rule);
    apply();
  };
  op.onchange = () => {
    state.rules[level]!.op = op.value as CircuitRule["op"];
    apply();
  };
  threshold.onchange = () => {
    const rule = state.rules[level]!;
    if (!threshold.validity.valid) {
      threshold.value = String(rule.threshold);
      return;
    }
    rule.threshold = threshold.valueAsNumber;
    apply();
  };
  settings.append(split, gate, reading);

  const manual = el("div", "manual");
  const recipeLabel = el("strong", "recipe");
  const grind = button("grind", "", () => {
    if (unlocked(level) && grindOne(state, tray, level)) apply();
  });
  manual.append(recipeLabel, grind);
  const progress = el("strong", "progress");
  const stock = el("div", "stock");
  const bins = FILL_KINDS.map(kind => {
    const item = el("span", "bin");
    item.dataset.kind = kind;
    const count = el("strong", "count");
    item.append(el("span", "material", fillTerrain(kind) + " fill"), count);
    stock.append(item);
    return count;
  });

  function select(i: number) {
    level = i;
    const { name } = GEM_LADDER[level]!;
    const recipe = RECIPES[level]!;
    const rule = state.rules[level]!;
    previousSent = rule.sent;
    previousGround = rule.ground;
    source.replaceChildren(gem(i), el("strong", "name", name));
    signal.replaceChildren(new Option("Always", "always"), new Option(name + " in tray", "stock"),
      new Option("Free tray slots", "room"), new Option(fillTerrain(recipe.kind) + " fill", "fill"));
    signal.value = rule.signal;
    syncGate(rule);
    recipeLabel.textContent = `1 ${name} → ${recipe.yield} ${fillTerrain(recipe.kind)} fill + 1 ${name} soil`;
    grind.textContent = `Grind 1 ${name}`;
    choices.forEach(({ b }, index) => b.setAttribute("aria-pressed", String(index === level)));
    refresh();
  }

  function apply() {
    change();
    refresh();
  }

  function refresh() {
    const rule = state.rules[level]!;
    const locked = !unlocked(level);
    choices.forEach(({ share }, i) => {
      const n = state.rules[i]!.share;
      label(share, !unlocked(i) ? "Locked" : n ? n + "% grind" : "Tray only");
    });
    if (signal.disabled !== locked) {
      for (const control of [...ratios, signal, op, threshold]) control.disabled = locked;
    }
    ratios.forEach((b, i) => {
      const pressed = String((locked ? 0 : rule.share) === SHARES[i]);
      if (b.getAttribute("aria-pressed") !== pressed) b.setAttribute("aria-pressed", pressed);
    });

    const status = circuitStatus(state, tray, level, room());
    const share = locked ? 0 : status.share;
    label(trayRate, (100 - share) + "% to tray");
    label(grindRate, share + "% to grinder");
    label(sent, `${display(rule.sent)} sent · ${display(tray[level] ?? 0)} in tray`);
    label(ground, display(rule.ground) + " ground");
    tracks.tray(share < 100, rule.sent > previousSent);
    tracks.grinder(share > 0, rule.ground > previousGround);
    previousSent = rule.sent;
    previousGround = rule.ground;
    const signalNote = rule.signal === "always" ? "" : `Signal ${display(status.signal)} · ${status.open ? "Open" : "Waiting"} · `;
    const next = status.next === "blocked" ? "Tray full. Star drives condense overflow. Other deliveries wait."
      : status.next === "ground" ? "Next gem goes to the grinder." : "Next gem goes to the tray.";
    label(reading, locked
      ? `The first shipment from ${sourceName(level)} unlocks ${GEM_LADDER[level]!.name} grinding. Open that route in World atlas.`
      : signalNote + (status.full ? "Fill bin full. " : "") + next);
    const disabled = locked || status.full || !tray[level];
    if (grind.disabled !== disabled) grind.disabled = disabled;
    bins.forEach((count, i) => label(count, display(state.fill[FILL_KINDS[i]!]) + " / " + display(FILL_LIMIT)));
    label(progress, state.ground < EXPANSION_GOAL
      ? `${state.ground} / ${EXPANSION_GOAL} gems ground to unlock Auto expansion`
      : `Auto expansion unlocked · ${display(state.ground)} gems ground`);
  }

  root.append(colors, flow, settings, manual, stock, progress,
    el("p", "hint", "Grind one from the tray by hand, or set a share above 0% to automate. When the condition fails or the fill bin is full, gems go to the tray."));
  host.append(root);
  const active = state.rules.findIndex((rule, i) => rule.share > 0 && unlocked(i));
  select(active >= 0 ? active : Math.max(0, tray.findIndex((n, i) => n > 0 && unlocked(i))));
  return refresh;
}
