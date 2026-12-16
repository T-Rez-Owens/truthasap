import { findCreatureKind } from "./creatures";
import { drawCreature, drawGem, roundRect } from "./draw";
import { facingFor } from "./iso";
import { drawBoulder, drawMachine } from "./iso-draw";
import { gemColor } from "./palette";
import {
  delivered, drillSpot, HEIGHT, lessonBoard, lessonDigger, lessonLane, miningIssue, output, QUARRIES, recordShift, SHIFT, spotName, survey, WIDTH,
  type Quarries, type Quarry, type QuarryTool, type Trip,
} from "./quarry";
import "./quarry.css";

const tools = { d: "Excavator", r: "Truck lane", b: "Conveyor", ".": "Erase" } as const;
const names: Record<string, string> = { ...tools, ".": "Open ground", "#": "Rock", L: "Lift", G: "Gem seam" };
const CELL = 80;
const point = (i: number) => ({ x: (i % WIDTH + 0.5) * CELL, y: (Math.floor(i / WIDTH) + 0.5) * CELL });
type Ctx = CanvasRenderingContext2D;
type Survey = ReturnType<typeof survey>;
const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format;

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  roundRect(c, x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}

function tile(c: Ctx, q: Quarry, board: string, i: number, target: boolean, selected: boolean, time: number) {
  const { x, y } = point(i);
  c.save();
  c.translate(x, y);
  const code = board[i]!;
  const edge = selected ? "#4befff" : target ? "#ffe28b" : "#916057";
  box(c, -39, -39, 78, 79, 8, edge);
  const dirt = ["#dca273", "#eab783", "#e9ae7a"][(i * 13 + i % 2) % 3]!;
  const face = code === "L" ? "#9eece0" : code === "G" ? "#694f77" : target ? "#ffe0a2" : dirt;
  box(c, -37, -37, 74, 71, 7, face);
  if (code === "#") {
    c.scale(1.63, 1.63);
    drawBoulder(c, { x: -5, y: 8 });
    drawBoulder(c, { x: 7, y: 14 });
  } else if (code === "G") {
    const radius = 19 + Math.sin(time * 3 + i) * 1.5;
    drawGem(c, q.color, -17, 12, 13, time);
    drawGem(c, q.color, 18, 12, 12, time);
    drawGem(c, q.color, 0, -6, radius, time);
  } else if (code === "L") {
    box(c, -24, -29, 48, 56, 7, "#2c4d64");
    box(c, -19, -21, 38, 43, 3, "#ffcc60");
    box(c, -12, -13, 24, 30, 2, "#462f58");
    c.textAlign = "center";
    c.font = "bold 22px system-ui";
    c.fillStyle = "#fffceb";
    c.fillText("↑", 0, 7);
    box(c, -26, 12, 52, 20, 6, "#215064");
    c.fillStyle = "#fff";
    c.font = "bold 14px system-ui";
    c.fillText("LIFT", 0, 27);
  } else if (code === "b" || code === "r") {
    const belt = code === "b";
    const fill = belt ? "#466079" : "#9b7156";
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      if (i % WIDTH + dx < 0 || i % WIDTH + dx >= WIDTH) continue;
      const neighbor = board[i + dx + dy * WIDTH];
      if (neighbor !== code && neighbor !== "L" && neighbor !== "d") continue;
      c.save();
      c.rotate(Math.atan2(dy, dx));
      c.fillStyle = fill;
      c.fillRect(0, -16, 40, 32);
      if (belt) {
        c.fillStyle = "#70e0e9";
        for (const side of [-16, 12]) c.fillRect(0, side, 40, 4);
        c.fillStyle = "#b2b4cb";
        for (const mark of [20, 30]) c.fillRect(mark, -10, 4, 20);
      } else {
        c.fillStyle = "#ffd883";
        c.fillRect(21, -2, 13, 4);
      }
      c.restore();
    }
    box(c, -16, -16, 32, 32, 6, fill);
    if (belt) box(c, -10, -10, 20, 20, 5, "#8fdde2");
  } else {
    for (let k = 0; k < 4; k++) {
      const a = i + 5 * k;
      box(c, 29 * Math.sin(a), 25 * Math.cos(a * 3), k + 4, k + 2, 2, k % 2 ? "#fee1aa" : "#ad705754");
    }
    if (target) {
      box(c, -13, -3, 26, 6, 3, "#a06a2b");
      box(c, -3, -13, 6, 26, 3, "#a06a2b");
    }
  }
  c.restore();
}

function transit(c: Ctx, q: Quarry, trip: Trip, elapsed: number) {
  const phase = elapsed % trip.period / trip.period;
  const out = trip.belt || phase < .62;
  const distance = trip.belt ? phase : out ? phase / .62 : (1 - phase) / .38;
  const scaled = distance * (trip.path.length - 1);
  const step = Math.min(trip.path.length - 2, Math.floor(scaled));
  const a = point(trip.path[step]!), b = point(trip.path[step + 1]!);
  const dx = b.x - a.x, dy = b.y - a.y;
  const x = a.x + dx * (scaled - step), y = a.y + dy * (scaled - step);
  if (trip.belt) drawGem(c, q.color, x, y - 3, 14, elapsed);
  else drawMachine(c, "truck", { x, y: y + 10 }, facingFor(out ? dx : -dx, out ? dy : -dy), elapsed, {
    working: true, selected: false, cargo: 0, gems: out ? [q.color, q.color] : [], driver: null, scale: 1.18,
  });
}

function paint(c: Ctx, q: Quarry, board: string, result: Survey, tool: QuarryTool, moving: number, seconds: number, elapsed: number) {
  c.fillStyle = "#594056";
  c.fillRect(0, 0, WIDTH * CELL, HEIGHT * CELL);
  for (let i = 0; i < board.length; i++) {
    const target = elapsed < 0 && tool === "d" && board[i] !== "d" && drillSpot(q, i);
    tile(c, q, board, i, target, moving === i, seconds);
  }
  for (const i of result.diggers) {
    const trip = result.trips.find(t => t.digger === i);
    const p = point(i);
    const source = result.assignments.find(a => a.digger === i)?.seam;
    const seam = source === undefined ? undefined : point(source);
    drawMachine(c, "digger", { x: p.x, y: p.y + 16 }, seam ? facingFor(seam.x - p.x, seam.y - p.y) : "se", seconds, {
      driver: null, selected: moving === i, working: !!trip && elapsed >= 0, cargo: 0, scale: 1.32,
      digTarget: seam, digPhase: trip && elapsed >= 0 ? elapsed % trip.period / trip.period : undefined,
    });
    if (!trip) {
      box(c, p.x - 31, p.y - 32, 24, 23, 7, "#a44555");
      c.fillStyle = "white";
      c.textAlign = "center";
      c.font = "bold 17px system-ui";
      c.fillText("!", p.x - 19, p.y - 15);
    }
  }
  // Match each machine to its deposit, even before a route exists.
  for (const [n, seam] of q.seams.entries()) {
    const clash = result.conflicts.some(conflict => conflict.seam === seam);
    const crew = result.assignments.filter(a => a.seam === seam);
    const color = clash ? "#a22846" : ["#245083", "#116450", "#674394", "#804021"][n]!;
    for (const i of [seam, ...crew.map(a => a.digger)]) {
      const p = point(i);
      if (clash) {
        c.strokeStyle = color;
        c.lineWidth = 4;
        c.strokeRect(p.x - 36, p.y - 36, 72, 72);
      }
      box(c, p.x + 9, p.y - 35, 27, 19, 5, color);
      c.fillStyle = "#fff";
      c.font = "bold 13px system-ui";
      c.textAlign = "center";
      c.fillText(spotName(seam), p.x + 22, p.y - 21);
    }
  }
  if (elapsed >= 0) for (const trip of result.trips) {
    if (elapsed < trip.period * trip.loads) transit(c, q, trip, elapsed);
  }
}

function guidance(q: Quarry, result: Survey, moving: number): string {
  if (moving >= 0) return "Choose a highlighted spot to move this excavator. Tap it again to cancel.";
  if (!result.diggers.length) return "Place an excavator on a gold + beside a gem seam. Each seam supplies one machine.";
  if (result.broken.length) return miningIssue(q, result);
  if (result.diggers.length < q.seams.length) return "Run now or reach another seam for more loads. Routes of the same type can share a stretch.";
  if (result.loads === q.max) return "All seams at full speed. Run the shift to lock in maximum imports.";
  const slow = result.trips.find(t => t.loads < 4)!;
  return spotName(slow.digger) + " takes " + (slow.path.length - 1) + " steps. Move it closer or shorten the route. For four loads, use up to 5 truck steps or 8 conveyor steps.";
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = "") {
  const el = document.createElement(tag);
  el.className = "quarry-" + cls;
  el.textContent = text;
  return el;
}
function button(label: string, action: () => void, cls = "button") {
  const b = make("button", cls, label);
  b.type = "button";
  b.onclick = action;
  return b;
}

export function openQuarries(root: HTMLElement, state: Quarries, depth: number, close: () => void): void {
  const panel = make("dialog", "dialog");
  panel.setAttribute("aria-label", "Machine mining");
  const header = make("header", "header");
  const title = make("h2", "title", "Machine mining");
  const done = button("Back", () => panel.close());
  header.append(title, make("span", "depth", "Depth " + Math.max(1, depth)), done);
  const nav = make("nav", "tabs");
  nav.setAttribute("aria-label", "Mine levels");
  const game = make("div", "game");
  const boardSide = make("div", "board-side");
  const coach = make("div", "coach");
  const portrait = make("canvas", "portrait");
  portrait.width = portrait.height = 120;
  portrait.setAttribute("aria-hidden", "true");
  drawCreature(portrait.getContext("2d")!, findCreatureKind("tinker"), 60, 73, 34, 0,
    { facing: 1, hop: 0, happy: true });
  const speech = make("div", "speech");
  speech.setAttribute("role", "status");
  const lesson = button("Build with Tinker", toggleLesson, "lesson");
  coach.append(portrait, speech, lesson);
  const boardEl = make("div", "board");
  const canvas = make("canvas", "canvas");
  canvas.width = CELL * WIDTH * 1.5;
  canvas.height = CELL * HEIGHT * 1.5;
  canvas.setAttribute("aria-hidden", "true");
  const c = canvas.getContext("2d")!;
  c.scale(1.5, 1.5);
  const grid = make("div", "grid");
  boardEl.append(canvas, grid);
  const toolbox = make("div", "tools");
  const hint = make("p", "hint");
  hint.setAttribute("role", "status");
  const side = make("div", "side");
  const rank = make("strong", "rank");
  const score = make("span", "score");
  const meter = make("progress", "meter");
  meter.setAttribute("aria-label", "Delivered loads");
  const run = button("Run shift", start, "run");
  const restore = button("Load best", () => reset(state.best[index]?.board ?? q.board));
  const clear = button("Clear", () => reset(q.board));
  const edit = make("div", "edit");
  edit.append(restore, clear);
  const rewards = make("section", "rewards");
  const details = make("p", "details", "Only better shifts raise steady imports. The lift sends gems to your tray. Overflow waits in the basket. Open Gem pool, pick a gem and tap the water. Later the automatic chute can drop them for you.");
  boardSide.append(coach, toolbox, boardEl, hint);
  side.append(rank, score, meter, run, edit, rewards, details);
  game.append(boardSide, side);
  panel.append(header, nav, game);
  root.append(panel);

  let index = 0, q = QUARRIES[0]!, board = q.board, result = survey(q, board);
  let tool: QuarryTool = "d";
  let moving = -1, drag = -1, elapsed = -1, startTime = 0, frame = 0;
  let previous: { index: number; board: string; tool: QuarryTool; moving: number } | null = null;
  let finished = false;
  function toggleLesson() {
    if (elapsed >= 0) return;
    if (previous) {
      ({ index, board, tool, moving } = previous);
      previous = null;
      q = QUARRIES[index]!;
      update();
    } else {
      previous = { index, board, tool, moving };
      finished = false;
      index = 0;
      q = QUARRIES[0]!;
      reset(lessonBoard);
      game.scrollTop = 0;
    }
  }
  function lessonTarget(i: number) {
    if (board[lessonDigger] !== "d") return i === lessonDigger;
    return tool === "b" && lessonLane.includes(i) && board[i] !== "b";
  }
  function teach(running: boolean) {
    lesson.disabled = running;
    lesson.textContent = !previous ? "Build with Tinker" : finished ? "Back to my plan" : "Skip lesson";
    const dig = board[lessonDigger] !== "d";
    const open = lessonLane.filter(i => board[i] !== "b");
    const selectBelt = !dig && open.length && tool !== "b";
    const ready = !dig && !open.length;
    const message = !previous ? "Matching labels pair each excavator with its seam. A truck carries four loads within 5 steps, a conveyor within 8." :
      finished ? "You did it! This shift earns 12 Peach gems a minute. Back in the garden, open Gem pool, choose a gem in your tray and tap the water." :
      running ? "Watch those gems ride up to the lift! Your best shift sets the rate for the garden." :
      dig ? "My truck serves the bottom seam. Tap B2 beside the left gems to park your excavator. Each seam needs its own machine." :
      selectBelt ? "Seven loads! That long road only delivers three. Choose Conveyor to replace it with a faster belt." :
      !ready ? "Drag across the glowing road or tap each square from C2 to G2. Use only belts all the way to the lift. " + open.length + " left." :
      "Eight loads! The conveyor delivers four instead of three. Tap Run shift and follow a gem to the lift.";
    speech.replaceChildren(make("strong", "speaker", "Tinker · "), message);
    run.classList.toggle("quarry-next", !!previous && ready && !running && !finished);
    for (const { code, b } of brushes) {
      b.classList.toggle("quarry-next", !!previous && !!selectBelt && code === "b");
      if (previous) b.disabled = running || code !== (dig ? "d" : "b") || ready;
    }
    cells.forEach((cell, i) => {
      const target = !!previous && !running && lessonTarget(i);
      cell.classList.toggle("quarry-next", target);
      if (previous) cell.setAttribute("aria-disabled", String(!target));
      else cell.removeAttribute("aria-disabled");
    });
    if (previous) {
      restore.disabled = clear.disabled = true;
      run.disabled = !ready || running || finished;
      for (const tab of levels) tab.disabled = true;
      hint.textContent = running ? "The belt keeps moving while the truck returns for another load." :
        finished ? "Your best is saved. Return to your plan without losing your edits." :
        dig ? "Step 1 of 3 · Place the second excavator." :
        ready ? "Step 3 of 3 · Run the shift to secure your imports." :
        "Step 2 of 3 · Upgrade the long truck lane to a conveyor.";
    }
  }
  const cells = Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
    const b = button("", () => {}, "cell");
    b.onclick = e => { if (e.detail === 0) apply(i); };
    grid.append(b);
    return b;
  });
  const levels = QUARRIES.map((level, i) => {
    const locked = Math.max(1, depth) < level.depth;
    const tab = button(level.name + (locked ? " · Depth " + level.depth : ""), () => {
      if (elapsed >= 0) return;
      index = i;
      q = level;
      reset(state.best[i]?.board ?? q.board);
    }, "tab");
    tab.disabled = locked;
    nav.append(tab);
    return tab;
  });
  const brushes = (Object.keys(tools) as QuarryTool[]).map(code => {
    const b = button(tools[code], () => {
      tool = code;
      moving = -1;
      update();
    }, "tool");
    toolbox.append(b);
    return { code, b };
  });
  function reset(layout: string) {
    board = layout;
    tool = !previous && board.includes("d") ? "r" : "d";
    moving = -1;
    update();
  }

  function update(note = "") {
    result = survey(q, board);
    const best = state.best[index];
    const running = elapsed >= 0;
    const ready = !!result.loads && !result.broken.length && !result.invalid;
    levels.forEach((tab, i) => {
      tab.setAttribute("aria-pressed", String(i === index));
      tab.disabled = running || Math.max(1, depth) < QUARRIES[i]!.depth;
    });
    for (const { code, b } of brushes) {
      b.setAttribute("aria-pressed", String(tool === code));
      b.disabled = running;
      b.textContent = tools[code] + (code === "d" ? " " + result.diggers.length + "/" + q.seams.length
        : code === "b" ? " " + result.belts + "/" + q.belts : "");
    }
    cells.forEach((b, i) => {
      b.setAttribute("aria-label", spotName(i) + " · " + names[board[i]!] + (drillSpot(q, i) && board[i] === "." ? " beside a seam" : ""));
      const source = result.assignments.find(a => a.digger === i)?.seam;
      if (source !== undefined) b.setAttribute("aria-label", b.getAttribute("aria-label") + ", mining " + spotName(source));
      b.disabled = running;
    });
    restore.disabled = !best || running;
    clear.disabled = running;
    run.disabled = !ready || running;
    run.textContent = running ? "Shift running…" : "Run shift · 6 s";
    const maxed = best?.board === board && result.loads === q.max;
    hint.textContent = note || (maxed && moving < 0
      ? "Maximum imports secured. Try another level or add mud to Metal Mountain to open deeper seams."
      : guidance(q, result, moving));
    rank.textContent = running ? "In transit" : result.conflicts.length ? "Shared seam" :
      result.broken.length ? "Route incomplete" : !ready ? "Plan a route" :
      result.rank + (best?.board === board ? " · Personal best" : " forecast");
    hint.classList.toggle("quarry-problem", !!result.conflicts.length && moving < 0);
    meter.max = q.max;
    meter.value = running ? 0 : ready ? result.loads : 0;
    score.textContent = meter.value + " / " + q.max + " loads";
    rewards.replaceChildren();
    const rates = output(q, best?.loads ?? 0);
    const plan = output(q, result.loads);
    const head = make("strong", "line");
    head.append(make("span", "name", "Imports / min"), make("span", "amount", "Plan"), make("span", "amount", "Best"), make("span", "amount", "Max"));
    rewards.append(head);
    for (const key of ["gems", "metal", "helium", "dirt"] as const) {
      const row = make("div", "line");
      const name = key === "gems" ? gemColor(q.color).name : key[0]!.toUpperCase() + key.slice(1);
      row.append(make("span", "name", name), make("span", "amount", ready ? format(plan[key]) : "—"), make("span", "amount", format(rates[key])), make("span", "amount", format(q.rates[key])));
      rewards.append(row);
    }
    teach(running);
    paint(c, q, board, result, tool, moving, 0, elapsed);
  }

  function apply(i: number) {
    if (elapsed >= 0 || i < 0 || i >= cells.length) return;
    if (previous && !lessonTarget(i)) return;
    if (q.board[i] !== ".") return;
    const replace = (p: number, v: string) => { board = board.slice(0, p) + v + board.slice(p + 1); };
    if (tool === "d") {
      if (board[i] === "d") {
        moving = moving === i ? -1 : i;
        return update();
      }
      if (!drillSpot(q, i)) return update("Park beside a gem seam. Gold + tiles are in digging range.");
      if (moving < 0 && result.diggers.length === q.seams.length) {
        return update("All excavators are in use. Tap one, then tap a new parking spot to move it.");
      }
      if (moving >= 0) replace(moving, ".");
      moving = -1;
      tool = "r";
      replace(i, "d");
    } else {
      if (board[i] === "d" && tool !== ".") return;
      if (board[i] === tool) return;
      if (tool === "b" && result.belts >= q.belts) return update("All conveyor sections are in use. Erase one or shorten a shared route.");
      replace(i, tool);
    }
    update();
  }

  function indexAt(e: PointerEvent) {
    const r = grid.getBoundingClientRect();
    const col = Math.floor((e.clientX - r.left) * WIDTH / r.width);
    const row = Math.floor((e.clientY - r.top) * HEIGHT / r.height);
    return col >= 0 && col < WIDTH && row >= 0 && row < HEIGHT ? col + WIDTH * row : -1;
  }
  grid.onpointerdown = e => {
    if (!e.isPrimary || e.button || elapsed >= 0) return;
    const i = indexAt(e);
    if (tool !== "d") {
      grid.setPointerCapture(e.pointerId);
      drag = i;
    }
    apply(i);
  };
  grid.onpointermove = e => {
    if (drag < 0 || !grid.hasPointerCapture(e.pointerId)) return;
    const i = indexAt(e);
    if (i < 0 || i === drag) return;
    const jump = Math.floor(drag / WIDTH) === Math.floor(i / WIDTH) ? 1 : drag % WIDTH === i % WIDTH ? WIDTH : 0;
    if (jump) for (let n = drag + Math.sign(i - drag) * jump; n !== i; n += Math.sign(i - drag) * jump) apply(n);
    drag = i;
    apply(i);
  };
  grid.onlostpointercapture = grid.onpointercancel = grid.onpointerup = () => { drag = -1; };

  function start() {
    if (run.disabled || elapsed >= 0) return;
    elapsed = 0;
    startTime = performance.now();
    update("Diggers are loading. Follow each shipment to the lift.");
    frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    if (!panel.open || !panel.isConnected) return;
    elapsed = Math.max(0, Math.min(SHIFT, (now - startTime) / 500));
    const count = result.trips.reduce((n, trip) => n + delivered(trip, elapsed), 0);
    paint(c, q, board, result, tool, moving, elapsed, elapsed);
    if (meter.value !== count) {
      meter.value = count;
      score.textContent = count + " / " + q.max + " loads";
    }
    if (elapsed < SHIFT) { frame = requestAnimationFrame(tick); return; }
    const improved = recordShift(state, index, board, depth, elapsed);
    if (previous) finished = true;
    elapsed = -1;
    update((improved ? "New best! " : "Best kept. ") + result.rank + " · " + count + " loads. " +
      (result.loads < q.max ? guidance(q, result, -1) : "Maximum imports reached on this level."));
  }
  panel.onkeydown = panel.onkeyup = e => e.stopPropagation();
  panel.onclose = () => { cancelAnimationFrame(frame); panel.remove(); close(); };
  reset(state.best[index]?.board ?? q.board);
  if (!state.best.some(Boolean)) toggleLesson();
  panel.showModal();
}
