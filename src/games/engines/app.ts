/**
 * Engines: the page around the race. Title screen, car picker for up to four
 * players, the race in split screen with its HUD, pause and results.
 */
import * as THREE from "three";

import { ENGINE_LEVEL_NAMES, GameAudio } from "./audio";
import { TIPS, drawTip } from "./tips";
import { CARS, type CarDef, type CarId, findCar, hasActivePower } from "./cars";
import { ACTIONS, type Action, Controls, SCHEMES, keyName, resetKeys, setKey } from "./input";
import { type Car, type Race, type RaceEvent, createRace, stepRace } from "./race";
import { PLAYER_COLORS, RaceRenderer, splitLayout } from "./render";
import { Showroom } from "./showroom";
import { ENGINES_CSS } from "./styles";
import { CUPS, CUP_POINTS, type Cup } from "./cups";
import { type Track, type TrackDef, buildTrack } from "./track";
import { VERSION } from "./version";

/** Race events that are a car using its power, so its animal calls out. */
const POWER_CALL_EVENTS = new Set<RaceEvent["type"]>(["hop", "peel", "slime", "chomp", "fire", "roar"]);
/** Last glide and rough-ground state per car, for the passive power calls. */
const voiceState = new WeakMap<Car, { glide: boolean; rough: boolean }>();

type State = "title" | "select" | "race" | "paused" | "results";

const STORE_KEY = "engines.v1";
const STARTERS: CarId[] = CARS.filter((c) => c.starter).map((c) => c.id);
const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

interface Saved {
  unlocked: CarId[];
  /** Cups won, and cups finished in the top three (which opens the next cup). */
  won: string[];
  podium: string[];
  unlockAll: boolean;
  muted: boolean;
  engineLevel: number;
  tipsSeen?: boolean;
  /** Which players' cars drive themselves. */
  autoDrive: boolean[];
  /** Show each player's controls in their own view. */
  showHints: boolean;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Saved>;
      return { unlocked: s.unlocked ?? [...STARTERS], won: s.won ?? [], podium: s.podium ?? [], unlockAll: !!s.unlockAll, muted: !!s.muted, engineLevel: typeof s.engineLevel === "number" ? s.engineLevel : 1, tipsSeen: !!s.tipsSeen,
        autoDrive: [0, 1, 2, 3].map((k) => !!s.autoDrive?.[k]), showHints: s.showHints !== false };
    }
  } catch {
    /* storage can be blocked; play without saving */
  }
  return { unlocked: [...STARTERS], won: [], podium: [], unlockAll: false, muted: false, engineLevel: 1, autoDrive: [false, false, false, false], showHints: true };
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
  audio.engineLevel = saved.engineLevel;
  const controls = new Controls();
  controls.capture = false;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    screen.innerHTML = "";
    screen.append(el("h2", "", "Engines needs 3D graphics"), el("p", "eng-error", "This browser couldn't start WebGL. Try Chrome, Edge, Firefox or Safari on a computer, with hardware acceleration turned on."));
    return { destroy: () => root.remove() };
  }
  const showroom = new Showroom(renderer);
  const built = new Map<string, Track>();
  const trackFor = (def: TrackDef) => {
    let t = built.get(def.id);
    if (!t) {
      t = buildTrack(def);
      built.set(def.id, t);
    }
    return t;
  };
  let track: Track = trackFor(CUPS[0]!.tracks[0]!);
  // Cup in progress: the same six drivers race all three tracks for points.
  let cup: Cup | null = null;
  let cupRace = 0;
  let field: CarId[] = [];
  const points = new Map<string, number>();
  const driverKey = (c: { player: number; def: CarDef }) => (c.player >= 0 ? `P${c.player}` : c.def.id);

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
  const cupOpen = (c: Cup) => saved.unlockAll || c.after === null || saved.podium.includes(c.after) || saved.won.includes(c.after);

  // ---------- Corner buttons
  const muteBtn = el("button", "", saved.muted ? "Sound off" : "Sound on");
  muteBtn.onclick = () => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    saved.muted = audio.muted;
    save(saved);
    muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";
  };
  const engBtn = el("button", "", ENGINE_LEVEL_NAMES[saved.engineLevel] ?? "Engines normal");
  engBtn.title = "How loud the engines are next to the music";
  engBtn.onclick = () => {
    audio.unlock();
    const next = (audio.engineLevel + 1) % ENGINE_LEVEL_NAMES.length;
    audio.setEngineLevel(next);
    saved.engineLevel = next;
    save(saved);
    engBtn.textContent = ENGINE_LEVEL_NAMES[next]!;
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
  corner.append(muteBtn, engBtn);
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
    const ctlRow = el("div", "eng-row");
    const ctl = el("button", "eng-btn eng-ghost", "Controls and auto drive");
    ctl.onclick = () => {
      audio.unlock();
      showControls(false);
    };
    ctlRow.append(ctl);
    screen.append(ctlRow);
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
    check.append(box, document.createTextNode("Unlock all cars and cups (test build)"));
    const wonCount = CUPS.filter((c) => saved.won.includes(c.id)).length;
    screen.append(check, el("p", "eng-small", `${CUPS.length} cups, ${CUPS.length * 3} tracks · ${wonCount} won · Version ${VERSION}`));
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
    // The first time, show how to use the power of the car you're on.
    if (!saved.tipsSeen) openTip(picks[0]!);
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
      const tipBtn = el("button", "eng-tipbtn", "How to use it");
      tipBtn.onclick = () => openTip(car.id);
      panel.append(tipBtn);
      const auto = el("label", "eng-check eng-auto");
      const abox = el("input");
      abox.type = "checkbox";
      abox.checked = saved.autoDrive[p]!;
      abox.onchange = () => setAutoDrive(p, abox.checked);
      auto.append(abox, document.createTextNode("Auto drive"));
      panel.append(auto);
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

  // ---------- Menus with arrow keys and gamepads
  function navigateMenus(padActs: string[]): void {
    const acts: string[] = [...padActs];
    if (controls.wasPressed("ArrowUp") || controls.wasPressed("ArrowLeft")) acts.push("up");
    if (controls.wasPressed("ArrowDown") || controls.wasPressed("ArrowRight")) acts.push("down");
    if (!acts.length) return;
    const box = tipBox ?? screen;
    const list = [...box.querySelectorAll("button")].filter((b) => !b.disabled && !b.classList.contains("locked")) as HTMLButtonElement[];
    if (!list.length) return;
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    for (const a of acts) {
      if (a === "up" || a === "left") list[(at - 1 + list.length) % list.length]!.focus();
      else if (a === "down" || a === "right") list[(at + 1) % list.length]!.focus();
      else if (a === "confirm") (at >= 0 ? list[at]! : list[0]!).click();
      else if (a === "back") {
        if (tipBox) closeTip();
        else list.find((b) => /^(Back|Main menu|Resume|Got it)/.test(b.textContent ?? ""))?.click();
      }
      return;
    }
  }

  // ---------- Power tips pop-up
  let tipCar: CarId | null = null;
  let tipBox: HTMLElement | null = null;
  let tipCanvas: HTMLCanvasElement | null = null;
  let tipTime = 0;
  function openTip(id: CarId): void {
    closeTip();
    const car = findCar(id);
    const tip = TIPS[id];
    tipCar = id;
    tipTime = 0;
    tipBox = el("div", "eng-tip");
    const card = el("div", "eng-tipcard");
    card.append(el("h3", "", `${car.name}: ${car.powerName}`));
    tipCanvas = document.createElement("canvas");
    tipCanvas.width = 280;
    tipCanvas.height = 160;
    tipCanvas.className = "eng-tipcanvas";
    card.append(tipCanvas);
    const when = el("p", "");
    when.append(el("strong", "", "Best time: "), document.createTextNode(tip.when));
    const how = el("p", "");
    how.append(el("strong", "", "How: "), document.createTextNode(tip.how));
    card.append(when, how);
    const ok = el("button", "eng-btn", "Got it");
    ok.onclick = () => closeTip();
    card.append(ok);
    tipBox.append(card);
    tipBox.onclick = (e) => {
      if (e.target === tipBox) closeTip();
    };
    root.append(tipBox);
    saved.tipsSeen = true;
    save(saved);
  }
  function closeTip(): void {
    tipBox?.remove();
    tipBox = null;
    tipCanvas = null;
    tipCar = null;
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
    showModes();
  }

  /** Pick a cup to race, or one track for a single race. */
  function showModes(): void {
    state = "select";
    screen.className = "eng-screen";
    screen.innerHTML = "";
    screen.append(el("h2", "", "Cups"));
    const cups = el("div", "eng-cups");
    for (const c of CUPS) {
      const open = cupOpen(c);
      const b = el("button", `eng-cup${open ? "" : " locked"}`);
      const won = saved.won.includes(c.id);
      b.append(el("strong", "", `${won ? "★ " : ""}${c.name}`));
      const prize = c.unlocks ? `Win to unlock the ${findCar(c.unlocks).name}` : "Win the trophy";
      const after = c.after ? CUPS.find((x) => x.id === c.after)!.name : "";
      b.append(el("span", "", open ? `${c.tracks.map((t) => t.name).join(" · ")}` : `Finish the ${after} in the top three to open`));
      b.append(el("em", "", open ? prize : ""));
      b.disabled = !open;
      b.onclick = () => startCup(c);
      cups.append(b);
    }
    screen.append(cups);
    screen.append(el("h2", "", "Single race"));
    const list = el("div", "eng-tracks");
    for (const c of CUPS) {
      if (!cupOpen(c)) continue;
      for (const t of c.tracks) {
        const b = el("button", "eng-btn eng-ghost eng-trackbtn", t.name);
        b.onclick = () => {
          cup = null;
          startRace(t);
        };
        list.append(b);
      }
    }
    screen.append(list);
    const back = el("button", "eng-btn eng-ghost", "Back to cars");
    back.onclick = () => showSelect();
    screen.append(back);
    // Gamepad and keyboard players can confirm the first open choice.
    (screen.querySelector(".eng-cup:not(.locked)") as HTMLButtonElement | null)?.focus();
  }

  function startCup(c: Cup): void {
    cup = c;
    cupRace = 0;
    points.clear();
    const chosen = picks.slice(0, players);
    // The car you can win always races here; computer drivers fill the rest.
    const pool = CARS.map((x) => x.id).filter((id) => !chosen.includes(id) && id !== c.unlocks);
    shuffle(pool);
    field = c.unlocks && !chosen.includes(c.unlocks) ? [c.unlocks, ...pool] : pool;
    startRace(c.tracks[0]!);
  }

  function shuffle<T>(a: T[]): void {
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [a[k], a[j]] = [a[j]!, a[k]!];
    }
  }

  function startRace(def?: TrackDef): void {
    endRace();
    if (def) track = trackFor(def);
    const chosen = picks.slice(0, players);
    let cpu: CarId[];
    if (cup) cpu = field;
    else {
      cpu = CARS.map((c) => c.id).filter((id) => !chosen.includes(id));
      shuffle(cpu);
    }
    // Computer drivers get tougher cup by cup: gentle in the Starter Cup.
    const home = CUPS.findIndex((c) => c.tracks.some((d) => d.id === track.def.id));
    const difficulty = Math.max(0, home) / Math.max(1, CUPS.length - 1);
    race = createRace({ track, players: chosen, cpuCars: cpu, seed: Math.floor(Math.random() * 1e9), difficulty, autoDrive: saved.autoDrive });
    view = new RaceRenderer(renderer, race, players);
    audio.startEngines(race.cars.map((c) => c.def));
    audio.playMusic("race", track.def.theme);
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
        <div class="eng-boost"><b>BOOST</b><div class="eng-meter"><i></i></div></div><div class="eng-pow"></div><div class="eng-msg"></div><div class="eng-hints"></div>`;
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
    const banner = el("div", "eng-banner", cup ? `${cup.name} · Race ${cupRace + 1} of 3 · ${track.def.name}` : track.def.name);
    hud.append(banner);
  }

  /** Each player's controls, shown small at the bottom of their view. */
  function hintText(p: number, car: { autoDrive: boolean; def: CarDef }): string {
    if (!saved.showHints || (touchMode && p === 0)) return "";
    const power = hasActivePower(car.def);
    if (controls.padCount() > p) {
      const drive = car.autoDrive ? "Auto drive on · LT brake" : "RT gas · LT brake · stick steer";
      return `${drive} · A jump · X boost${power ? " · B power" : ""} · Start pause`;
    }
    const n = SCHEMES[p]!.names;
    const both = players === 1 && p === 0 ? ` (or ${SCHEMES[1]!.names.drive})` : "";
    const drive = car.autoDrive ? `Auto drive on · brake ${keyName(SCHEMES[p]!.down[0] ?? "")}` : `Drive ${n.drive}${both}`;
    return `${drive} · Jump ${n.jump} · Boost ${n.boost}${power ? ` · Power ${n.power}` : ""} · Esc pause`;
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
      const hints = v.querySelector(".eng-hints") as HTMLElement;
      const text = hintText(p, car);
      hints.style.display = text ? "" : "none";
      if (hints.textContent !== text) hints.textContent = text;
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
    g.lineWidth = 6;
    for (const sp of t.spurs) {
      g.beginPath();
      g.moveTo(X(t.px[sp.from]!), Y(t.pz[sp.from]!));
      for (let i = sp.first; i <= sp.last; i += 3) g.lineTo(X(t.px[i]!), Y(t.pz[i]!));
      g.lineTo(X(t.px[sp.to]!), Y(t.pz[sp.to]!));
      g.stroke();
    }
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
    const ctl = el("button", "eng-btn eng-ghost", "Controls");
    ctl.onclick = () => showControls(true);
    row.append(resume, ctl, restart, quit);
    screen.append(row, el("p", "eng-small", "Esc to resume"));
    audio.stopEngines();
  }

  // ---------- Controls: set each player's keys, auto drive and on-screen hints
  let waitingKey: ((e: KeyboardEvent) => void) | null = null;
  function stopWaiting(): void {
    if (waitingKey) window.removeEventListener("keydown", waitingKey, true);
    waitingKey = null;
  }
  function showControls(fromPause: boolean, note = ""): void {
    stopWaiting();
    screen.className = "eng-screen eng-scroll";
    screen.innerHTML = "";
    screen.append(el("h2", "", "Controls"));
    const count = fromPause ? players : 4;
    const grid = el("div", "eng-ctlgrid");
    for (let p = 0; p < count; p++) {
      const panel = el("div", "eng-ctlpanel");
      panel.style.setProperty("--pc", hex(PLAYER_COLORS[p]!));
      const head = el("h3", "", `Player ${p + 1}`);
      head.style.color = hex(PLAYER_COLORS[p]!);
      panel.append(head);
      const auto = el("label", "eng-check eng-auto");
      const box = el("input");
      box.type = "checkbox";
      box.checked = saved.autoDrive[p]!;
      box.onchange = () => setAutoDrive(p, box.checked);
      auto.append(box, document.createTextNode("Auto drive (the car steers itself)"));
      panel.append(auto);
      for (const { id, label } of ACTIONS) {
        const row = el("div", "eng-ctlrow");
        row.append(el("span", "", label));
        const keys = SCHEMES[p]![id];
        const btn = el("button", "eng-keybtn", keys.length ? keys.map(keyName).join(" / ") : "(none)");
        btn.title = "Click, then press the new key";
        btn.onclick = () => waitForKey(fromPause, p, id, btn);
        row.append(btn);
        panel.append(row);
      }
      const reset = el("button", "eng-tipbtn", "Reset to the usual keys");
      reset.onclick = () => {
        resetKeys(p);
        showControls(fromPause, `Player ${p + 1}'s keys are back to the usual ones.`);
      };
      panel.append(reset);
      grid.append(panel);
    }
    screen.append(grid);
    if (note) screen.append(el("p", "eng-news", note));
    const hints = el("label", "eng-check");
    const hb = el("input");
    hb.type = "checkbox";
    hb.checked = saved.showHints;
    hb.onchange = () => {
      saved.showHints = hb.checked;
      save(saved);
    };
    hints.append(hb, document.createTextNode("Show each player's controls on screen during races"));
    screen.append(hints);
    screen.append(
      el("p", "eng-small", "Click a key, then press the new one (Esc to cancel). A key one player already uses swaps with them, so nobody is left without one. Changes save on this device and work straight away, even mid-race. Gamepads: right trigger gas, left trigger brake, stick or d-pad steer, A jump, X boost, B power."),
    );
    const row = el("div", "eng-row");
    const back = el("button", "eng-btn", fromPause ? "Back to the race menu" : "Back");
    back.onclick = () => {
      stopWaiting();
      if (fromPause) showPause();
      else showTitle();
    };
    row.append(back);
    screen.append(row);
    back.focus();
  }

  function waitForKey(fromPause: boolean, p: number, action: Action, btn: HTMLButtonElement): void {
    stopWaiting();
    btn.textContent = "Press a key…";
    btn.classList.add("eng-waiting");
    waitingKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      stopWaiting();
      if (e.code === "Escape") {
        showControls(fromPause);
        return;
      }
      const swap = setKey(p, action, e.code);
      const what = ACTIONS.find((a) => a.id === action)!.label;
      let note = `Player ${p + 1}'s ${what} is now ${keyName(e.code)}.`;
      if (swap) {
        const theirs = ACTIONS.find((a) => a.id === swap.action)!.label;
        const who = swap.player === p ? "their" : `Player ${swap.player + 1}'s`;
        note += swap.gets
          ? ` That key was ${who} ${theirs}, so ${who} ${theirs} now uses ${keyName(swap.gets)}.`
          : ` That key was ${who} ${theirs}, which now has no key: give it one.`;
      }
      showControls(fromPause, note);
    };
    window.addEventListener("keydown", waitingKey, true);
  }

  function setAutoDrive(p: number, on: boolean): void {
    saved.autoDrive[p] = on;
    save(saved);
    const car = race?.cars.find((c) => c.player === p);
    if (car) car.autoDrive = on;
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
    const order = [...race.cars].sort((a, b) => a.place - b.place);
    const humans = race.cars.filter((c) => c.player >= 0);
    const best = Math.min(...humans.map((c) => c.place));
    if (cup) for (const car of order) points.set(driverKey(car), (points.get(driverKey(car)) ?? 0) + CUP_POINTS[car.place - 1]!);
    const title = cup ? `${track.def.name}: ${ORDINAL[best]} place` : best === 1 ? "YOU WIN!" : "RESULTS";
    screen.append(el("h2", "eng-logo eng-logo--small", title));
    const table = el("table", "eng-results");
    table.innerHTML = cup ? "<tr><th>Place</th><th>Car</th><th>Driver</th><th>Time</th><th>Points</th></tr>" : "<tr><th>Place</th><th>Car</th><th>Driver</th><th>Time</th></tr>";
    for (const car of order) {
      const tr = el("tr", car.player >= 0 ? "me" : "");
      const who = car.player >= 0 ? `Player ${car.player + 1}` : "Computer";
      const time = car.finished ? `${car.finishTime.toFixed(2)} s` : "still racing";
      const cells = [ORDINAL[car.place]!, car.def.name, who, time];
      if (cup) cells.push(`+${CUP_POINTS[car.place - 1]} (${points.get(driverKey(car))})`);
      for (const v of cells) tr.append(el("td", "", v));
      if (car.player >= 0) tr.style.color = hex(PLAYER_COLORS[car.player]!);
      table.append(tr);
    }
    screen.append(table);
    const row = el("div", "eng-row");
    if (cup) {
      const last = cupRace >= cup.tracks.length - 1;
      const next = el("button", "eng-btn", last ? "Cup results" : `Next: ${cup.tracks[cupRace + 1]!.name}`);
      next.onclick = () => {
        if (last) showCupResults();
        else {
          cupRace++;
          startRace(cup!.tracks[cupRace]!);
        }
      };
      const quit = el("button", "eng-btn eng-ghost", "Quit cup");
      quit.onclick = () => {
        cup = null;
        showTitle();
      };
      row.append(next, quit);
    } else {
      const again = el("button", "eng-btn", "Race again");
      again.onclick = () => startRace();
      const other = el("button", "eng-btn eng-ghost", "Pick a track");
      other.onclick = () => showModes();
      const change = el("button", "eng-btn eng-ghost", "Change cars");
      change.onclick = () => showSelect();
      row.append(again, other, change);
    }
    screen.append(row);
    (row.querySelector("button") as HTMLButtonElement | null)?.focus();
  }

  function showCupResults(): void {
    if (!race || !cup) return;
    const c = cup;
    screen.innerHTML = "";
    const standings = race.cars
      .map((car) => ({ car, pts: points.get(driverKey(car)) ?? 0 }))
      .sort((a, b) => b.pts - a.pts || a.car.place - b.car.place);
    const winner = standings[0]!;
    const humanWon = winner.car.player >= 0;
    const humanPodium = standings.slice(0, 3).some((s2) => s2.car.player >= 0);
    screen.append(el("h2", "eng-logo eng-logo--small", humanWon ? `${c.name} WON!` : `${c.name} results`));
    // The podium: second, first and third, each in its car's colour.
    const podium = el("div", "eng-podium");
    for (const k of [1, 0, 2]) {
      const s2 = standings[k];
      if (!s2) continue;
      const step = el("div", `eng-step eng-step${k + 1}`);
      const carBox = el("div", "eng-stepcar");
      carBox.style.background = hex(s2.car.def.colors.body);
      step.append(el("div", "eng-stepname", s2.car.player >= 0 ? `${s2.car.def.name} (P${s2.car.player + 1})` : s2.car.def.name), carBox, el("div", "eng-stepblock", ORDINAL[k + 1]!));
      podium.append(step);
    }
    screen.append(podium);
    if (humanWon) {
      const confetti = el("div", "eng-confetti");
      const colors = ["#ff4d4d", "#ffd23d", "#5ee35e", "#4da6ff", "#ff8ad8"];
      for (let k = 0; k < 40; k++) {
        const bit = el("i", "");
        bit.style.left = `${(k * 37) % 100}%`;
        bit.style.background = colors[k % colors.length]!;
        bit.style.animationDelay = `${(k % 10) * 0.18}s`;
        confetti.append(bit);
      }
      screen.append(confetti);
      audio.fanfare();
    }
    const table = el("table", "eng-results");
    table.innerHTML = "<tr><th></th><th>Car</th><th>Driver</th><th>Points</th></tr>";
    standings.forEach((s2, k) => {
      const tr = el("tr", s2.car.player >= 0 ? "me" : "");
      for (const v of [ORDINAL[k + 1]!, s2.car.def.name, s2.car.player >= 0 ? `Player ${s2.car.player + 1}` : "Computer", String(s2.pts)]) tr.append(el("td", "", v));
      if (s2.car.player >= 0) tr.style.color = hex(PLAYER_COLORS[s2.car.player]!);
      table.append(tr);
    });
    screen.append(table);
    const news: string[] = [];
    if (humanPodium && !saved.podium.includes(c.id)) {
      saved.podium.push(c.id);
      const next = CUPS.find((x) => x.after === c.id);
      if (next) news.push(`The ${next.name} is open.`);
    }
    if (humanWon) {
      if (!saved.won.includes(c.id)) saved.won.push(c.id);
      if (c.unlocks && !saved.unlocked.includes(c.unlocks)) {
        saved.unlocked.push(c.unlocks);
        news.unshift(`You unlocked the ${findCar(c.unlocks).name}!`);
      }
    } else if (!humanPodium) {
      news.push("Finish in the top three to open the next cup.");
    } else if (c.unlocks) {
      news.push(`Win the cup to unlock the ${findCar(c.unlocks).name}.`);
    }
    save(saved);
    for (const line of news) screen.append(el("p", "eng-news", line));
    const row = el("div", "eng-row");
    const again = el("button", "eng-btn", "Race this cup again");
    again.onclick = () => startCup(c);
    const pick = el("button", "eng-btn eng-ghost", "Pick a cup");
    pick.onclick = () => {
      cup = null;
      showModes();
    };
    const menu = el("button", "eng-btn eng-ghost", "Main menu");
    menu.onclick = () => {
      cup = null;
      showTitle();
    };
    row.append(again, pick, menu);
    screen.append(row);
    again.focus();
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
    // Draw at the screen's full resolution so the flat faces have clean, crisp
    // edges (a little lower with three or four players, to keep the frame rate).
    const split = players >= 3 && state !== "select";
    const budget = split ? 2_100_000 : 3_200_000;
    const px = Math.max(1, Math.min(Math.max(1.25, window.devicePixelRatio || 1),
      split ? 1.5 : 2, Math.sqrt(budget / (w * h))));

    if (state === "select") handleSelectKeys();
    if (tipCar && tipCanvas) {
      tipTime += dt;
      const g = tipCanvas.getContext("2d");
      if (g) drawTip(g, findCar(tipCar), tipTime, tipCanvas.width, tipCanvas.height);
    }
    // Gamepads: Start pauses and resumes; elsewhere the d-pad and A/B work the menus.
    const pads = [0, 1, 2, 3].map((k) => (state === "select" ? [] : controls.padMenu(k)));
    const padStart = pads.some((a) => a.includes("start"));
    if ((state === "race" || state === "paused") && (controls.wasPressed("Escape") || padStart)) {
      if (state === "race") showPause();
      else resumeRace();
    } else if (state !== "select" && state !== "race") navigateMenus(pads.flat());

    if (state === "race" && race && view) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const inputs = [0, 1, 2, 3].map((p) => controls.read(p, players));
        view.beforeStep();
        stepRace(race, inputs, STEP);
        view.handleEvents(race.events);
        for (const e of race.events) {
          if (e.type === "go") audio.countdownBeep(true);
          else {
            const vol = eventVolume(e.car, e.x, e.y, e.z);
            audio.play(e, vol);
            voiceCall(e, vol);
          }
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
      if (state === "race") view.update(dt, acc / STEP);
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

  /** The animal's voice call when a car uses its power. */
  function voiceCall(e: RaceEvent, vol: number): void {
    const car = race && e.car >= 0 ? race.cars[e.car] : undefined;
    if (!car) return;
    if (POWER_CALL_EVENTS.has(e.type)) audio.powerCall(car.def, e.car, vol);
    else if (e.type === "jump" && car.def.id === "fairy") audio.powerCall(car.def, e.car, vol, 3);
  }

  /** Voice calls for the powers that have no button event: the ladybug opening
   * its wings and the monster truck rolling onto rough ground. */
  function passiveCalls(car: Car, k: number): void {
    const was = voiceState.get(car) ?? { glide: false, rough: false };
    const rough = car.grounded && car.offroad && Math.abs(car.speed) > 8;
    if (car.gliding && !was.glide) audio.powerCall(car.def, k, eventVolume(k, car.x, car.y, car.z));
    if (car.def.id === "monster" && rough && !was.rough) audio.powerCall(car.def, k, eventVolume(k, car.x, car.y, car.z), 4);
    voiceState.set(car, { glide: car.gliding, rough });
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
      passiveCalls(car, k);
    });
  }

  function handleSelectKeys(): void {
    if (tipCar) {
      for (let p = 0; p < players; p++) if (controls.menu(players === 1 ? -1 : p).some((a) => a === "confirm" || a === "back")) closeTip();
      return;
    }
    if (controls.wasPressed("KeyT")) openTip(picks[0]!);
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
