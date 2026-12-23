/**
 * Engines: the page around the race. Title screen, car picker for up to four
 * players, the race in split screen with its HUD, pause and results.
 */
import * as THREE from "three";

import { GameAudio } from "./audio";
import { CARS, type CarDef, type CarId, findCar, hasActivePower } from "./cars";
import { Controls, SCHEMES } from "./input";
import { type Race, createRace, stepRace } from "./race";
import { PLAYER_COLORS, RaceRenderer, splitLayout } from "./render";
import { Showroom } from "./showroom";
import { ENGINES_CSS } from "./styles";
import { buildTrack } from "./track";
import { pebbleCreek } from "./tracks/pebble-creek";
import { VERSION } from "./version";

type State = "title" | "select" | "race" | "paused" | "results";

const STORE_KEY = "engines.v1";
/** Pixel rows the 3D view is drawn at, before it is scaled up chunky and sharp. */
const RETRO_HEIGHT = 432;
const STARTERS: CarId[] = CARS.filter((c) => c.starter).map((c) => c.id);
const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

interface Saved {
  unlocked: CarId[];
  unlockAll: boolean;
  muted: boolean;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Saved>;
      return { unlocked: s.unlocked ?? [...STARTERS], unlockAll: !!s.unlockAll, muted: !!s.muted };
    }
  } catch {
    /* storage can be blocked; play without saving */
  }
  return { unlocked: [...STARTERS], unlockAll: false, muted: false };
}

function save(s: Saved): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function hex(c: number): string {
  return `#${c.toString(16).padStart(6, "0")}`;
}

export interface EnginesGame {
  destroy(): void;
}

export function mountEngines(host: HTMLElement, opts: { fullWindow?: boolean } = {}): EnginesGame {
  if (!document.getElementById("engines-css")) {
    const style = el("style");
    style.id = "engines-css";
    style.textContent = ENGINES_CSS;
    document.head.appendChild(style);
  }
  const root = el("div", "eng-root" + (opts.fullWindow ? " eng-full" : ""));
  root.tabIndex = 0;
  const canvas = el("canvas", "eng-canvas");
  const hud = el("div", "eng-hud");
  const screen = el("div", "eng-screen");
  const corner = el("div", "eng-corner");
  const touchLayer = el("div", "eng-touch");
  const turn = el("div", "eng-turn", "Turn your phone sideways to race");
  root.append(canvas, hud, touchLayer, screen, corner, turn);
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  host.appendChild(root);

  const saved = load();
  const audio = new GameAudio();
  audio.muted = saved.muted;
  const controls = new Controls();
  controls.capture = false;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    screen.innerHTML = "";
    screen.append(el("h2", "", "Engines needs 3D graphics"), el("p", "eng-error", "This browser couldn't start WebGL. Try Chrome, Edge, Firefox or Safari on a computer, with hardware acceleration turned on."));
    return { destroy: () => root.remove() };
  }
  const showroom = new Showroom(renderer);
  const track = buildTrack(pebbleCreek);

  let state: State = "title";
  let players = 1;
  let picks: CarId[] = ["flea", "ladybug", "banana", "flea"];
  let ready: boolean[] = [false, false, false, false];
  let race: Race | null = null;
  let view: RaceRenderer | null = null;
  let hudViews: HTMLElement[] = [];
  let mapBox: { box: HTMLElement; canvas: HTMLCanvasElement; list: HTMLElement } | null = null;
  let countEl: HTMLElement | null = null;
  let lastCount = 4;
  let resultsTimer = -1;
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  let destroyed = false;

  // Touch controls appear on phones and tablets, or as soon as someone taps the game.
  let touchMode = false;
  function setTouchMode(on: boolean): void {
    if (touchMode === on) return;
    touchMode = on;
    root.classList.toggle("eng-touchmode", on);
    if (state === "race") buildTouch();
    if (state === "select") renderSelect();
  }
  try {
    if (window.matchMedia("(pointer: coarse)").matches) setTouchMode(true);
  } catch {
    /* old browser */
  }
  root.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") setTouchMode(true);
  });

  const isUnlocked = (id: CarId) => saved.unlockAll || saved.unlocked.includes(id);

  // ---------- Corner buttons
  const muteBtn = el("button", "", saved.muted ? "Sound off" : "Sound on");
  muteBtn.onclick = () => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    saved.muted = audio.muted;
    save(saved);
    muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";
  };
  const fullBtn = el("button", "", "Full screen");
  fullBtn.onclick = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void root.requestFullscreen();
    } catch {
      /* not allowed here */
    }
  };
  corner.append(muteBtn);
  if (!opts.fullWindow && document.fullscreenEnabled) corner.append(fullBtn);

  // ---------- Screens
  function showTitle(): void {
    state = "title";
    controls.capture = false;
    endRace();
    hud.innerHTML = "";
    screen.className = "eng-screen";
    screen.innerHTML = "";
    screen.append(el("h1", "eng-logo", "ENGINES"), el("p", "eng-sub", "Toy-car racing for 1 to 4 players on one keyboard. Squash your rivals flat!"));
    const row = el("div", "eng-row");
    for (let n = 1; n <= 4; n++) {
      const b = el("button", "eng-btn", n === 1 ? "1 player" : `${n} players`);
      b.onclick = () => {
        audio.unlock();
        audio.playMusic("menu");
        players = n;
        showSelect();
      };
      row.append(b);
    }
    screen.append(row);
    screen.append(
      el(
        "p",
        "eng-small eng-touch-note",
        "On a phone or tablet, turn it sideways. Your car drives forward by itself: steer with the arrows, and tap Brake, Jump, Boost and your power. Touch drives player 1; split screen needs a keyboard or gamepads.",
      ),
    );
    const keysWrap = el("div", "eng-keys-wrap");
    const keys = el("table", "eng-keys");
    keys.innerHTML = "<tr><th></th><th>Drive</th><th>Jump</th><th>Boost</th><th>Power</th></tr>";
    SCHEMES.forEach((s, k) => {
      const tr = el("tr");
      const name = el("td");
      name.textContent = s.label;
      name.style.color = hex(PLAYER_COLORS[k]!);
      tr.append(name);
      for (const v of [s.names.drive, s.names.jump, s.names.boost, s.names.power]) tr.append(el("td", "", v));
      keys.append(tr);
    });
    keysWrap.append(keys, el("p", "eng-small", "Gamepads work too: right trigger to drive, A jump, X boost, B power. Playing alone? WASD or the arrow keys both drive."));
    screen.append(keysWrap);
    const check = el("label", "eng-check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = saved.unlockAll;
    box.onchange = () => {
      saved.unlockAll = box.checked;
      save(saved);
    };
    check.append(box, document.createTextNode("Unlock all cars (test build)"));
    screen.append(check, el("p", "eng-small", `Track: ${track.def.name}, ${track.def.laps} laps · Version ${VERSION}`));
  }

  function showSelect(): void {
    state = "select";
    controls.capture = true;
    root.focus();
    endRace();
    hud.innerHTML = "";
    ready = [false, false, false, false];
    for (let p = 0; p < players; p++) if (!isUnlocked(picks[p]!)) picks[p] = STARTERS[p % STARTERS.length]!;
    showroom.setCars(picks.slice(0, players));
    screen.className = "eng-screen eng-clear";
    renderSelect();
  }

  function renderSelect(): void {
    screen.innerHTML = "";
    const title = el("h2", "", "Pick your car");
    title.style.margin = "0";
    title.style.textShadow = "0 2px 0 rgba(0,0,0,.6)";
    screen.append(title);
    const rowEl = el("div", "eng-panelrow");
    for (let p = 0; p < players; p++) {
      const car = findCar(picks[p]!);
      const panel = el("div", "eng-panel");
      panel.style.setProperty("--pc", hex(PLAYER_COLORS[p]!));
      panel.append(el("h3", "", `Player ${p + 1}`));
      const pick = el("div", "eng-pick");
      const prev = el("button", "eng-arrow", "‹");
      prev.onclick = () => cycle(p, -1);
      const next = el("button", "eng-arrow", "›");
      next.onclick = () => cycle(p, 1);
      pick.append(prev, el("strong", "", car.name), next);
      panel.append(pick);
      const labels: [keyof CarDef["stats"], string][] = [
        ["speed", "Speed"],
        ["accel", "Pickup"],
        ["steer", "Steering"],
        ["boost", "Boost"],
        ["jump", "Jump"],
      ];
      for (const [key, label] of labels) {
        const row = el("div", "eng-stat");
        row.append(el("span", "", label));
        const bar = el("div", "eng-bar");
        for (let k = 1; k <= 5; k++) bar.append(el("i", k <= car.stats[key] ? "on" : ""));
        row.append(bar);
        panel.append(row);
      }
      const pw = el("div", "eng-power");
      pw.innerHTML = "";
      pw.append(el("strong", "", car.powerName + ": "), document.createTextNode(car.powerHelp));
      panel.append(pw);
      if (!isUnlocked(car.id)) {
        panel.append(el("div", "eng-locked", `Locked: win the ${car.homeCup} to unlock`));
      } else {
        const r = el("button", ready[p] ? "eng-btn eng-ready eng-ghost" : "eng-btn eng-ready", ready[p] ? "Ready!" : "Ready");
        r.onclick = () => toggleReady(p);
        panel.append(r);
      }
      const s = SCHEMES[p]!;
      if (touchMode && p === 0) panel.append(el("div", "eng-hint", "Tap ‹ › to pick, then Ready"));
      else panel.append(el("div", "eng-hint", players === 1 ? "Arrows or A / D to pick, Space or Enter when ready" : `${s.names.pick} to pick, ${s.names.jump} when ready`));
      rowEl.append(panel);
    }
    screen.append(rowEl);
    const row = el("div", "eng-row");
    const back = el("button", "eng-btn eng-ghost", "Back");
    back.onclick = () => showTitle();
    const go = el("button", "eng-btn", "Start race");
    go.onclick = () => {
      for (let p = 0; p < players; p++) if (isUnlocked(picks[p]!)) ready[p] = true;
      tryStart();
    };
    row.append(back, go);
    screen.append(row);
  }

  function cycle(p: number, dir: number): void {
    const ids = CARS.map((c) => c.id);
    let k = ids.indexOf(picks[p]!);
    k = (k + dir + ids.length) % ids.length;
    picks[p] = ids[k]!;
    ready[p] = false;
    showroom.setCars(picks.slice(0, players));
    audio.unlock();
    if (isUnlocked(picks[p]!)) audio.rev(findCar(picks[p]!));
    renderSelect();
  }

  function toggleReady(p: number): void {
    if (!isUnlocked(picks[p]!)) return;
    ready[p] = !ready[p];
    if (ready[p]) audio.rev(findCar(picks[p]!));
    renderSelect();
    tryStart();
  }

  function tryStart(): void {
    for (let p = 0; p < players; p++) if (!ready[p] || !isUnlocked(picks[p]!)) return;
    startRace();
  }

  function startRace(): void {
    endRace();
    const chosen = picks.slice(0, players);
    // Computer drivers fill the field, including cars you haven't unlocked yet.
    const pool = CARS.map((c) => c.id).filter((id) => !chosen.includes(id));
    for (let k = pool.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [pool[k], pool[j]] = [pool[j]!, pool[k]!];
    }
    race = createRace({ track, players: chosen, cpuCars: pool, seed: Math.floor(Math.random() * 1e9) });
    view = new RaceRenderer(renderer, race, players);
    audio.startEngines(race.cars.map((c) => c.def));
    audio.playMusic("race");
    state = "race";
    controls.capture = true;
    root.focus();
    lastCount = 4;
    resultsTimer = -1;
    acc = 0;
    screen.className = "eng-screen eng-clear";
    screen.innerHTML = "";
    buildHud();
    buildTouch();
  }

  function releaseTouch(): void {
    const t = controls.touch;
    t.left = t.right = t.brake = t.jump = t.boost = t.power = false;
    for (const b of touchLayer.querySelectorAll(".eng-tb.on")) b.classList.remove("on");
  }

  /** On-screen buttons for player 1, shown during a race in touch mode. */
  function buildTouch(): void {
    touchLayer.innerHTML = "";
    touchLayer.style.display = "";
    releaseTouch();
    controls.touch.active = touchMode;
    if (!touchMode || !race) return;
    const car = race.cars.find((c) => c.player === 0)!;
    type Key = "left" | "right" | "brake" | "jump" | "boost" | "power";
    const make = (key: Key, cls: string, label: string) => {
      const b = el("button", `eng-tb ${cls}`, label);
      b.setAttribute("aria-label", label);
      const held = new Set<number>();
      const set = () => {
        controls.touch[key] = held.size > 0;
        b.classList.toggle("on", held.size > 0);
      };
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        held.add(e.pointerId);
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          /* fine without capture */
        }
        set();
      });
      const up = (e: PointerEvent) => {
        held.delete(e.pointerId);
        set();
      };
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("lostpointercapture", up);
      touchLayer.append(b);
    };
    make("left", "steer left", "‹");
    make("right", "steer right", "›");
    make("brake", "brake", "Brake");
    make("jump", "jump", "Jump");
    make("boost", "boost", "Boost");
    if (hasActivePower(car.def)) make("power", "power", car.def.power === "glide" ? "Glide" : car.def.powerName.split(" ").pop()!);
    const pause = el("button", "eng-tb pause", "Pause");
    pause.addEventListener("click", () => {
      if (state === "race") showPause();
    });
    touchLayer.append(pause);
  }

  function endRace(): void {
    touchLayer.innerHTML = "";
    releaseTouch();
    controls.touch.active = false;
    if (view) view.dispose();
    view = null;
    race = null;
    audio.stopEngines();
  }

  function buildHud(): void {
    hud.innerHTML = "";
    hudViews = [];
    for (let p = 0; p < players; p++) {
      const v = el("div", "eng-view");
      v.innerHTML = `<div class="eng-place"></div><div class="eng-lap"></div><div class="eng-tag"></div>
        <div class="eng-boost"><b>BOOST</b><div class="eng-meter"><i></i></div></div><div class="eng-pow"></div><div class="eng-msg"></div>`;
      const tag = v.querySelector(".eng-tag") as HTMLElement;
      tag.textContent = `P${p + 1} · ${findCar(picks[p]!).name}`;
      tag.style.color = hex(PLAYER_COLORS[p]!);
      hud.append(v);
      hudViews.push(v);
    }
    mapBox = null;
    if (players === 3 || players === 1) {
      const box = el("div", "eng-mapbox");
      const c = el("canvas");
      c.width = 320;
      c.height = 320;
      const list = el("div", "eng-standings");
      box.append(c, list);
      if (players === 1) {
        box.classList.add("eng-corner-map");
        box.style.background = "transparent";
        list.style.display = "none";
      }
      hud.append(box);
      mapBox = { box, canvas: c, list };
    }
    countEl = el("div", "eng-count");
    hud.append(countEl);
  }

  function updateHud(w: number, h: number): void {
    if (!race) return;
    const { views, spare } = splitLayout(players, w, h);
    views.forEach((r, p) => {
      const v = hudViews[p]!;
      v.style.left = `${r.x}px`;
      v.style.top = `${r.y}px`;
      v.style.width = `${r.w}px`;
      v.style.height = `${r.h}px`;
      const car = race!.cars.find((c) => c.player === p)!;
      (v.querySelector(".eng-place") as HTMLElement).innerHTML = `${ORDINAL[car.place]}<small> / ${race!.cars.length}</small>`;
      const lap = Math.max(1, Math.min(race!.laps, car.lap));
      (v.querySelector(".eng-lap") as HTMLElement).textContent = car.finished ? "Finished" : `Lap ${lap} / ${race!.laps}`;
      (v.querySelector(".eng-meter i") as HTMLElement).style.width = `${Math.round(car.boost * 100)}%`;
      const pow = v.querySelector(".eng-pow") as HTMLElement;
      if (!hasActivePower(car.def)) {
        pow.textContent = car.def.powerName;
        pow.className = "eng-pow";
      } else if (car.def.power === "glide") {
        pow.textContent = car.gliding ? "Gliding!" : "Glide: hold power in the air";
        pow.className = "eng-pow";
      } else {
        pow.textContent = car.powerCd > 0 ? `${car.def.powerName} ${Math.ceil(car.powerCd)}` : `${car.def.powerName} ready`;
        pow.className = car.powerCd > 0 ? "eng-pow off" : "eng-pow";
      }
      const msg = v.querySelector(".eng-msg") as HTMLElement;
      if (car.finished) msg.textContent = `${ORDINAL[car.place]} place!`;
      else if (car.exploded > 0) msg.textContent = "KABOOM!";
      else if (car.flat > 0) msg.textContent = "SQUASHED!";
      else if (car.spin > 0) msg.textContent = "Slipped on a peel!";
      else if (race!.countdown <= 0 && race!.time < 1.2) msg.textContent = "GO!";
      else msg.textContent = "";
    });
    if (mapBox) {
      const r = spare ?? { x: w - Math.min(w, h) * 0.3 - 10, y: h - Math.min(w, h) * 0.3 - 10, w: Math.min(w, h) * 0.3, h: Math.min(w, h) * 0.3 };
      mapBox.box.style.left = `${r.x}px`;
      mapBox.box.style.top = `${r.y}px`;
      mapBox.box.style.width = `${r.w}px`;
      mapBox.box.style.height = `${r.h}px`;
      drawMap(mapBox.canvas);
      if (players === 3) {
        const sorted = [...race.cars].sort((a, b) => a.place - b.place);
        mapBox.list.innerHTML = sorted
          .map((c) => `<div style="color:${c.player >= 0 ? hex(PLAYER_COLORS[c.player]!) : "#ccc"}">${c.place}. ${c.def.name}${c.player >= 0 ? ` (P${c.player + 1})` : ""}</div>`)
          .join("");
      }
    }
    if (countEl) {
      const c = race.countdown;
      countEl.textContent = c > 0 && c <= 3 ? String(Math.ceil(c)) : "";
    }
  }

  function drawMap(c: HTMLCanvasElement): void {
    if (!race) return;
    const g = c.getContext("2d")!;
    const t = race.track;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < t.n; i += 4) {
      minX = Math.min(minX, t.px[i]!);
      maxX = Math.max(maxX, t.px[i]!);
      minZ = Math.min(minZ, t.pz[i]!);
      maxZ = Math.max(maxZ, t.pz[i]!);
    }
    const s = 280 / Math.max(maxX - minX, maxZ - minZ);
    // Mirror x so the map turns the same way you do when it faces up the screen.
    const X = (x: number) => 160 + (((minX + maxX) / 2 - x) * s);
    const Y = (z: number) => 160 - (z - (minZ + maxZ) / 2) * s;
    g.clearRect(0, 0, 320, 320);
    g.lineWidth = 9;
    g.lineJoin = "round";
    g.strokeStyle = "rgba(255,255,255,.85)";
    g.beginPath();
    for (let i = 0; i <= t.n; i += 3) {
      const k = i % t.n;
      if (i === 0) g.moveTo(X(t.px[k]!), Y(t.pz[k]!));
      else g.lineTo(X(t.px[k]!), Y(t.pz[k]!));
    }
    g.closePath();
    g.stroke();
    for (const car of race.cars) {
      g.fillStyle = car.player >= 0 ? hex(PLAYER_COLORS[car.player]!) : hex(car.def.colors.body);
      g.beginPath();
      g.arc(X(car.x), Y(car.z), car.player >= 0 ? 9 : 6, 0, Math.PI * 2);
      g.fill();
      if (car.player >= 0) {
        g.strokeStyle = "#000";
        g.lineWidth = 2;
        g.stroke();
      }
    }
  }

  function showPause(): void {
    state = "paused";
    releaseTouch();
    touchLayer.style.display = "none";
    screen.className = "eng-screen";
    screen.innerHTML = "";
    screen.append(el("h2", "", "Paused"));
    const row = el("div", "eng-row");
    const resume = el("button", "eng-btn", "Resume");
    resume.onclick = () => resumeRace();
    const restart = el("button", "eng-btn eng-ghost", "Restart race");
    restart.onclick = () => startRace();
    const quit = el("button", "eng-btn eng-ghost", "Quit to menu");
    quit.onclick = () => {
      audio.playMusic("menu");
      showTitle();
    };
    row.append(resume, restart, quit);
    screen.append(row, el("p", "eng-small", "Esc to resume"));
    audio.stopEngines();
  }

  function resumeRace(): void {
    if (!race) return;
    state = "race";
    touchLayer.style.display = "";
    screen.className = "eng-screen eng-clear";
    screen.innerHTML = "";
    audio.startEngines(race.cars.map((c) => c.def));
    last = performance.now();
  }

  function showResults(): void {
    if (!race) return;
    state = "results";
    touchLayer.innerHTML = "";
    releaseTouch();
    audio.stopEngines();
    audio.playMusic("menu");
    screen.className = "eng-screen";
    screen.innerHTML = "";
    const humans = race.cars.filter((c) => c.player >= 0);
    const best = Math.min(...humans.map((c) => c.place));
    screen.append(el("h2", "eng-logo", best === 1 ? "YOU WIN!" : "RESULTS"));
    const table = el("table", "eng-results");
    table.innerHTML = "<tr><th>Place</th><th>Car</th><th>Driver</th><th>Time</th></tr>";
    for (const car of [...race.cars].sort((a, b) => a.place - b.place)) {
      const tr = el("tr", car.player >= 0 ? "me" : "");
      const who = car.player >= 0 ? `Player ${car.player + 1}` : "Computer";
      const time = car.finished ? `${car.finishTime.toFixed(2)} s` : "still racing";
      for (const v of [ORDINAL[car.place]!, car.def.name, who, time]) tr.append(el("td", "", v));
      if (car.player >= 0) tr.style.color = hex(PLAYER_COLORS[car.player]!);
      table.append(tr);
    }
    screen.append(table);
    screen.append(el("p", "eng-small", "Cups and car unlocks come next: win a cup on a car's home turf to unlock it."));
    const row = el("div", "eng-row");
    const again = el("button", "eng-btn", "Race again");
    again.onclick = () => startRace();
    const change = el("button", "eng-btn eng-ghost", "Change cars");
    change.onclick = () => showSelect();
    const menu = el("button", "eng-btn eng-ghost", "Main menu");
    menu.onclick = () => showTitle();
    row.append(again, change, menu);
    screen.append(row);
  }

  // ---------- Main loop
  const STEP = 1 / 60;
  function frame(now: number): void {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const w = Math.max(1, Math.floor(root.clientWidth));
    const h = Math.max(1, Math.floor(root.clientHeight));
    // Draw at a low resolution and let the canvas show big, sharp pixels.
    const px = Math.min(1, RETRO_HEIGHT / h);

    if (state === "select") handleSelectKeys();
    if ((state === "race" || state === "paused") && controls.wasPressed("Escape")) {
      if (state === "race") showPause();
      else resumeRace();
    }

    if (state === "race" && race && view) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const inputs = [0, 1, 2, 3].map((p) => controls.read(p, players));
        stepRace(race, inputs, STEP);
        view.handleEvents(race.events);
        for (const e of race.events) {
          if (e.type === "go") audio.countdownBeep(true);
          else audio.play(e, eventVolume(e.car, e.x, e.y, e.z));
        }
      }
      const c = Math.ceil(race.countdown);
      if (race.countdown > 0 && c < lastCount && c <= 3) audio.countdownBeep(false);
      lastCount = c;
      updateEngines();
      if (resultsTimer < 0 && race.cars.filter((c2) => c2.player >= 0).every((c2) => c2.finished)) resultsTimer = 3;
      if (resultsTimer >= 0) {
        resultsTimer -= dt;
        if (resultsTimer < 0) showResults();
      }
    }
    if ((state === "race" || state === "paused" || state === "results") && view) {
      if (state === "race") view.update(dt);
      view.render(Math.floor(w * px), Math.floor(h * px));
      if (state === "race") updateHud(w, h);
    } else {
      showroom.render(Math.floor(w * px), Math.floor(h * px), dt);
    }
    controls.endFrame();
  }

  function eventVolume(carIndex: number, x: number, y: number, z: number): number {
    if (!race) return 0;
    const car = carIndex >= 0 ? race.cars[carIndex] : undefined;
    if (car && car.player >= 0) return 1;
    let d = Infinity;
    for (const c of race.cars) if (c.player >= 0) d = Math.min(d, Math.hypot(c.x - x, c.y - y, c.z - z));
    return Math.max(0, 1 - d / 70);
  }

  function updateEngines(): void {
    if (!race) return;
    const humans = race.cars.filter((c) => c.player >= 0);
    race.cars.forEach((car, k) => {
      let vol: number;
      if (car.player >= 0) vol = 0.5 / Math.sqrt(players);
      else {
        let d = Infinity;
        for (const hcar of humans) d = Math.min(d, Math.hypot(hcar.x - car.x, hcar.y - car.y, hcar.z - car.z));
        vol = 0.32 * Math.max(0, 1 - d / 45);
      }
      if (car.exploded > 0) vol = 0;
      if (car.flat > 0) vol *= 0.3;
      audio.updateEngine(k, Math.abs(car.speed) / car.tune.maxSpeed, car.throttleIn, !car.grounded, vol);
    });
  }

  function handleSelectKeys(): void {
    for (let p = 0; p < players; p++) {
      const acts = controls.menu(players === 1 ? -1 : p);
      for (const a of acts) {
        if (a === "left" || a === "up") cycle(p, -1);
        else if (a === "right" || a === "down") cycle(p, 1);
        else if (a === "confirm") toggleReady(p);
        else if (a === "back" && p === 0) {
          showTitle();
          return;
        }
        if (state !== "select") return;
      }
    }
  }

  // Resize happens through clientWidth each frame; keep the canvas buffer in step.
  root.addEventListener("pointerdown", () => audio.unlock());

  // For automated checks: lets a test script look at the race in progress.
  Object.defineProperty(root, "enginesRace", { get: () => race });

  showTitle();
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      endRace();
      audio.dispose();
      controls.dispose();
      renderer.dispose();
      root.remove();
    },
  };
}
