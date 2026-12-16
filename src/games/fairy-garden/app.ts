// Fairy Garden: the whole game, drawn on one canvas with a small strip of
// buttons underneath. Scenes: the garden with its gem ball pit, the world
// map you explore, the Dwarf Metal Mountain dig game, a place to tie
// balloons, and a friend book.

import {
  CREATURE_KINDS,
  findCreatureKind,
  gemFromCreature,
  pickCreatureKind,
  type CreatureKind,
} from "./creatures";
import {
  DIG_COLS,
  DIG_ROWS,
  ORE,
  TUNNEL,
  cellAt,
  createDigRound,
  findHoseTarget,
  pumpDig,
  stepDig,
  type Dir,
  type DigEvent,
  type DigState,
} from "./dig";
import {
  circle,
  drawBalloon,
  drawCreature,
  drawDwarf,
  drawFairy,
  drawGem,
  drawGrumpling,
  ellipse,
  heart,
  roundRect,
  star,
} from "./draw";
import {
  GARDEN_STAGES,
  MAX_GARDEN_SIZE,
  gardenRoom,
  gardenStage,
  growGarden,
  lerpBounds,
  nextGrowCost,
  type GardenBounds,
} from "./garden";
import { addGem, createPit, dropGem, isPitFull, stepPit, type Pit, type PitEvent } from "./gem-pit";
import {
  BALLOON_SPOTS,
  GEM_LADDER,
  RAINBOW_STOPS,
  REGION_NAMES,
  TOP_GEM,
  gemColor,
  shade,
  type BalloonSpot,
} from "./palette";
import { loadSave, writeSave, type SaveData } from "./save";
import { VERSION_LABEL } from "./version";

type Scene = "garden" | "explore" | "dig" | "balloons" | "book";

interface Resident {
  id: number;
  kind: CreatureKind;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: 1 | -1;
  hop: number;
  pets: number;
  bubble: number | null;
  nextGemAt: number;
  wait: number;
  happyFor: number;
}

interface Wild {
  id: number;
  kind: CreatureKind;
  x: number;
  y: number;
  spot: BalloonSpot;
}

interface Follower {
  kind: CreatureKind;
  x: number;
  y: number;
  facing: 1 | -1;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  kind: "heart" | "sparkle" | "confetti";
  color: string;
  size: number;
}

interface FlyingBalloon {
  color: string;
  spot: BalloonSpot;
  t: number;
}

interface Decor {
  x: number;
  y: number;
  color: string;
  size: number;
}

export interface FairyGardenHandle {
  destroy(): void;
}

const W = 360;
const H = 600;
const PIT_BOX = { x: 22, y: 335, w: 316, h: 240 };
const GATE = { x: 180, y: 548 };
const MINE = { x: 180, y: 168 };
const GROW_SECONDS = 1.4;
// Where each garden size's new thing sits (centre and half size), by garden size.
const ADDITION_SPOTS: Record<number, { x: number; y: number; rx: number; ry: number }> = {
  1: { x: 106, y: 286, rx: 32, ry: 18 },
  2: { x: 274, y: 214, rx: 22, ry: 28 },
  3: { x: 80, y: 210, rx: 28, ry: 36 },
  4: { x: 300, y: 262, rx: 26, ry: 24 },
  5: { x: 180, y: 168, rx: 26, ry: 20 },
};
const MAX_PARADE = 3;
const MAX_BASKET = 40;
const SPAWN_AREAS: Record<BalloonSpot, { x0: number; y0: number; x1: number; y1: number }> = {
  mountain: { x0: 50, y0: 105, x1: 310, y1: 150 },
  emerald: { x0: 30, y0: 260, x1: 160, y1: 420 },
  muddy: { x0: 200, y0: 260, x1: 330, y1: 420 },
};
const BALLOON_POSTS: Record<BalloonSpot, { x: number; y: number }> = {
  mountain: { x: 290, y: 132 },
  emerald: { x: 40, y: 262 },
  muddy: { x: 320, y: 262 },
};
const TIE_PANELS: Record<BalloonSpot, { y: number; h: number }> = {
  mountain: { y: 46, h: 140 },
  emerald: { y: 196, h: 140 },
  muddy: { y: 346, h: 140 },
};
const DIG_TOP = 96;
const BOOK_PLACE: Record<BalloonSpot, string> = { mountain: "mountain", emerald: "valley", muddy: "meadows" };
const CELL = W / DIG_COLS;

const TIPS: Record<string, string> = {
  garden:
    "Tap a friend to play. Tap a gem bubble to keep it, then tap the ball pit to drop the gem in. Three of one color that touch make the next color!",
  explore:
    "Tap anywhere to fly there. Fly into a friend and they follow you. Bring them home through the garden gate.",
  dig: "Dig with the arrows. Face a Grumpling and press Pump four times. It turns into a balloon!",
  balloons: "Tap a place to tie a balloon there. More friends come to visit places with balloons.",
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function mountFairyGarden(host: HTMLElement): FairyGardenHandle {
  const app = new FairyGardenApp(host);
  return { destroy: () => app.destroy() };
}

class FairyGardenApp {
  host: HTMLElement;
  root: HTMLDivElement;
  hud: HTMLDivElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  bar: HTMLDivElement;
  toastEl: HTMLDivElement;
  dpr = 1;
  frameId = 0;
  lastFrame = 0;
  time = 0;
  saveTimer = 0;
  dirty = false;
  destroyed = false;
  audio: AudioContext | null = null;

  save: SaveData;
  scene: Scene = "garden";
  pit: Pit;
  residents: Resident[] = [];
  selectedGem = 0;
  particles: Particle[] = [];
  toastTimer = 0;
  noticeCooldown = 0;
  flowers: Decor[] = [];
  growFrom: GardenBounds | null = null;
  growT = 1;
  mapTrees: Decor[] = [];
  tufts: Decor[] = [];

  fairy = { x: GATE.x, y: GATE.y - 30, tx: GATE.x, ty: GATE.y - 30, facing: 1 as 1 | -1 };
  wild: Wild[] = [];
  parade: Follower[] = [];
  spawnTimer = 0;
  nextWildId = 1;

  dig: DigState | null = null;
  digDir: Dir | null = null;
  digStartBasket = 0;

  flying: FlyingBalloon[] = [];

  onKeyDown: (event: KeyboardEvent) => void;
  onKeyUp: (event: KeyboardEvent) => void;
  onResize: () => void;

  constructor(host: HTMLElement) {
    this.host = host;
    this.save = loadSave();

    this.root = el("div", "fg");
    this.hud = el("div", "fg-hud");
    const stage = el("div", "fg-stage");
    this.canvas = el("canvas", "fg-canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Fairy Garden play area");
    this.toastEl = el("div", "fg-toast");
    this.toastEl.setAttribute("role", "status");
    this.toastEl.setAttribute("aria-live", "polite");
    this.toastEl.textContent = "Welcome to your Fairy Garden!";
    this.bar = el("div", "fg-bar");
    // Messages get their own strip above the canvas, so they never cover the game.
    stage.append(this.canvas);
    const version = el("p", "fg-version", VERSION_LABEL);
    this.root.append(this.hud, this.toastEl, stage, this.bar, version);
    host.append(this.root);

    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    this.ctx = ctx;

    this.pit = createPit(PIT_BOX.w, PIT_BOX.h);
    this.pit.wishStars = this.save.wishStars;
    for (const gem of this.save.pit) {
      addGem(this.pit, gem.level, gem.x, gem.y).age = 2;
    }
    this.residents = this.save.residents.map((saved) => this.makeResident(saved.id, saved.kind));
    this.selectedGem = this.firstGemLevel() ?? 0;

    let seed = 7;
    const seeded = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const flowerColors = ["#ff9ecf", "#ffd84a", "#b79cff", "#ffffff", "#7cc8ff"];
    for (let i = 0; i < 40; i += 1) {
      this.tufts.push({
        x: 8 + seeded() * (W - 16),
        y: 132 + seeded() * 180,
        color: i % 3 === 0 ? "#5fa85a" : "#77b866",
        size: 8 + seeded() * 6,
      });
    }
    for (let i = 0; i < 40; i += 1) {
      this.flowers.push({
        x: 10 + seeded() * (W - 20),
        y: 120 + seeded() * 190,
        color: flowerColors[i % flowerColors.length] ?? "#ffffff",
        size: 3 + seeded() * 3,
      });
    }
    for (let i = 0; i < 9; i += 1) {
      this.mapTrees.push({ x: 18 + seeded() * 150, y: 250 + seeded() * 170, color: "#3fae6a", size: 10 + seeded() * 6 });
    }

    this.onKeyDown = (event) => this.handleKey(event, true);
    this.onKeyUp = (event) => this.handleKey(event, false);
    this.onResize = () => this.resize();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.wakeAudio();
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((event.clientX - rect.left) / rect.width) * W;
      const y = ((event.clientY - rect.top) / rect.height) * H;
      this.handleTap(x, y);
    });

    this.resize();
    this.setScene("garden");
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    this.persist();
    void this.audio?.close();
    this.root.remove();
  }

  // ---------- setup helpers ----------

  makeResident(id: number, kindId: string): Resident {
    const lawn = this.walkArea();
    const x = randomBetween(lawn.left, lawn.right);
    const y = randomBetween(lawn.top, lawn.bottom);
    return {
      id,
      kind: findCreatureKind(kindId),
      x,
      y,
      tx: x,
      ty: y,
      facing: Math.random() < 0.5 ? 1 : -1,
      hop: 0,
      pets: 0,
      bubble: null,
      nextGemAt: this.time + randomBetween(4, 12),
      wait: randomBetween(0, 2),
      happyFor: 0,
    };
  }

  resize(): void {
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
  }

  // The hedge around the garden right now, including while it grows.
  hedge(): GardenBounds {
    const target = gardenStage(this.save.gardenSize).bounds;
    return this.growFrom ? lerpBounds(this.growFrom, target, this.growT) : target;
  }

  // Where friends can wander: inside the hedge with a little margin.
  walkArea(): GardenBounds {
    const hedge = this.hedge();
    return { left: hedge.left + 18, right: hedge.right - 18, top: hedge.top + 20, bottom: hedge.bottom - 6 };
  }

  room(): number {
    return gardenRoom(this.save.gardenSize);
  }

  growTheGarden(): void {
    const cost = nextGrowCost(this.save.gardenSize);
    if (cost === null) {
      this.toast("The garden is as big as it can grow.");
      return;
    }
    const result = growGarden(this.save.gardenSize, this.pit.wishStars);
    if (!result.grew) {
      const need = cost - this.pit.wishStars;
      this.toast(
        `Growing the garden takes ${cost} wish star${cost === 1 ? "" : "s"}. You need ${need} more. Make a new gem color or three Rainbow gems to earn one.`,
        5,
      );
      return;
    }
    this.growFrom = this.hedge();
    this.growT = 0;
    this.save.gardenSize = result.size;
    this.pit.wishStars = result.wishStars;
    this.save.wishStars = result.wishStars;
    const stage = gardenStage(result.size);
    const hedge = stage.bounds;
    for (let i = 0; i < 6; i += 1) {
      this.burst(randomBetween(hedge.left, hedge.right), randomBetween(hedge.top, hedge.bottom), "confetti", RAINBOW_STOPS[i % RAINBOW_STOPS.length] ?? "#fff", 6);
    }
    this.chime(523, 0.25);
    this.chime(659, 0.3);
    this.chime(784, 0.35);
    this.chime(1047, 0.45);
    this.dirty = true;
    this.toast(`The garden grew! Now there is room for ${stage.room} friends, and ${stage.adds}.`, 5);
    this.renderHud();
    this.renderBar();
  }

  firstGemLevel(): number | undefined {
    const index = this.save.gemsToPlace.findIndex((count) => count > 0);
    return index >= 0 ? index : undefined;
  }

  totalGemsToPlace(): number {
    return this.save.gemsToPlace.reduce((sum, count) => sum + count, 0);
  }

  persist(): void {
    this.save.pit = this.pit.gems
      .filter((gem) => gem.y > -gem.r)
      .map((gem) => ({ level: gem.level, x: Math.round(gem.x), y: Math.round(gem.y) }));
    this.save.wishStars = this.pit.wishStars;
    this.save.residents = this.residents.map((resident) => ({ id: resident.id, kind: resident.kind.id }));
    writeSave(this.save);
    this.dirty = false;
  }

  showTipOnce(key: string): void {
    if (this.save.tips.includes(key)) return;
    const tip = TIPS[key];
    if (!tip) return;
    this.save.tips.push(key);
    this.dirty = true;
    this.toast(tip, 7);
  }

  toast(message: string, seconds = 3.2): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add("fg-toast--show");
    this.toastTimer = seconds;
  }

  // ---------- sound ----------

  wakeAudio(): void {
    if (!this.save.sound || this.audio) return;
    const audioWindow = window as unknown as { webkitAudioContext?: typeof AudioContext };
    const AudioCtor = window.AudioContext ?? audioWindow.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      this.audio = new AudioCtor();
    } catch {
      this.audio = null;
    }
  }

  chime(frequency: number, duration = 0.18, type: OscillatorType = "sine", volume = 0.07): void {
    if (!this.save.sound || !this.audio) return;
    try {
      const now = this.audio.currentTime;
      const oscillator = this.audio.createOscillator();
      const gain = this.audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.audio.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // Sound is optional.
    }
  }

  // ---------- particles ----------

  burst(x: number, y: number, kind: Particle["kind"], color: string, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = kind === "confetti" ? randomBetween(80, 220) : randomBetween(20, 70);
      const life = kind === "confetti" ? randomBetween(1, 1.6) : randomBetween(0.6, 1.1);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === "heart" ? 40 : 0),
        life,
        max: life,
        kind,
        color: kind === "confetti" ? (RAINBOW_STOPS[i % RAINBOW_STOPS.length] ?? color) : color,
        size: kind === "heart" ? randomBetween(5, 8) : randomBetween(3, 6),
      });
    }
  }

  // ---------- scenes and buttons ----------

  setScene(scene: Scene): void {
    this.scene = scene;
    this.digDir = null;
    if (scene === "explore") {
      this.fairy = { x: GATE.x, y: GATE.y - 52, tx: GATE.x, ty: GATE.y - 52, facing: 1 };
      for (const spot of BALLOON_SPOTS) {
        if (!this.wild.some((wild) => wild.spot === spot)) this.spawnWild(spot);
      }
    }
    this.renderHud();
    this.renderBar();
    if (scene === "garden" || scene === "explore" || scene === "dig" || scene === "balloons") {
      this.showTipOnce(scene);
    }
  }

  button(label: string, onClick: () => void, className = "fg-button"): HTMLButtonElement {
    const node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", () => {
      this.wakeAudio();
      onClick();
    });
    return node;
  }

  renderHud(): void {
    this.hud.replaceChildren();
    const stats = el("div", "fg-stats");
    const stat = (label: string, value: string): HTMLSpanElement => {
      const node = el("span", "fg-stat");
      node.append(el("span", "fg-stat__label", label), el("strong", "", value));
      return node;
    };
    stats.append(
      stat("Gems to place", String(this.totalGemsToPlace())),
      stat("Wish stars", String(this.pit.wishStars)),
      stat("Balloons", String(this.save.basket.length)),
      stat("Friends", `${this.save.found.length}/${CREATURE_KINDS.length}`),
    );
    const sound = this.button(this.save.sound ? "Sound on" : "Sound off", () => {
      this.save.sound = !this.save.sound;
      this.dirty = true;
      if (this.save.sound) this.wakeAudio();
      this.renderHud();
    }, "fg-button fg-button--small");
    sound.setAttribute("aria-pressed", String(this.save.sound));
    this.hud.append(stats, sound);
  }

  renderBar(): void {
    this.bar.replaceChildren();
    this.bar.dataset.scene = this.scene;
    switch (this.scene) {
      case "garden":
        this.renderGardenBar();
        break;
      case "explore": {
        const row = el("div", "fg-row");
        row.append(
          this.button("Home to the garden", () => {
            this.bringParadeHome();
            this.setScene("garden");
          }, "fg-button fg-button--primary"),
          this.button("Go to the mine", () => this.enterDig()),
        );
        if (this.save.basket.length > 0) {
          row.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
        }
        this.bar.append(row);
        break;
      }
      case "dig":
        this.renderDigBar();
        break;
      case "balloons": {
        const row = el("div", "fg-row");
        for (const spot of BALLOON_SPOTS) {
          row.append(this.button(`Tie to ${REGION_NAMES[spot]}`, () => this.tieBalloon(spot)));
        }
        row.append(this.button("Done", () => this.setScene("explore"), "fg-button fg-button--primary"));
        this.bar.append(row);
        break;
      }
      case "book": {
        const row = el("div", "fg-row");
        row.append(this.button("Back to the garden", () => this.setScene("garden"), "fg-button fg-button--primary"));
        this.bar.append(row);
        break;
      }
    }
  }

  renderGardenBar(): void {
    const chips = el("div", "fg-chips");
    chips.setAttribute("aria-label", "Sparkle gems to place");
    let any = false;
    GEM_LADDER.forEach((color, level) => {
      const count = this.save.gemsToPlace[level] ?? 0;
      if (count <= 0) return;
      any = true;
      const chip = this.button("", () => {
        this.selectedGem = level;
        this.renderBar();
      }, `fg-chip${this.selectedGem === level ? " fg-chip--selected" : ""}`);
      const dot = el("span", "fg-dot");
      dot.style.background =
        level >= TOP_GEM ? `conic-gradient(${RAINBOW_STOPS.join(", ")}, ${RAINBOW_STOPS[0] ?? "#fff"})` : color.fill;
      chip.append(dot, el("span", "", `${color.name} ×${count}`));
      chip.setAttribute("aria-pressed", String(this.selectedGem === level));
      chips.append(chip);
    });
    if (!any) {
      chips.append(el("span", "fg-hint", "Play with your friends to earn sparkle gems."));
    }
    const row = el("div", "fg-row");
    row.append(
      this.button("Explore the world", () => this.setScene("explore"), "fg-button fg-button--primary"),
      this.button("Friend book", () => this.setScene("book")),
    );
    const cost = nextGrowCost(this.save.gardenSize);
    if (cost !== null) {
      const ready = this.pit.wishStars >= cost;
      const grow = this.button(
        `Grow the garden (${cost} ⭐)`,
        () => this.growTheGarden(),
        `fg-button${ready ? " fg-button--grow" : " fg-button--waiting"}`,
      );
      grow.setAttribute("aria-label", `Grow the garden for ${cost} wish star${cost === 1 ? "" : "s"}. You have ${this.pit.wishStars}.`);
      row.append(grow);
    }
    this.bar.append(chips, row);
  }

  renderDigBar(): void {
    const dig = this.dig;
    if (!dig) return;
    if (dig.phase !== "play") {
      const row = el("div", "fg-row");
      if (dig.phase === "cleared") {
        row.append(this.button("Dig deeper", () => this.nextDigLevel(), "fg-button fg-button--primary"));
      } else {
        row.append(this.button("Try again", () => this.enterDig(), "fg-button fg-button--primary"));
      }
      if (this.save.basket.length > 0) {
        row.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
      }
      row.append(this.button("Back to the map", () => this.setScene("explore")));
      this.bar.append(row);
      return;
    }
    const controls = el("div", "fg-dig-controls");
    const pad = el("div", "fg-pad");
    const arrows: [Dir, string, string][] = [
      ["up", "▲", "Dig up"],
      ["left", "◀", "Dig left"],
      ["right", "▶", "Dig right"],
      ["down", "▼", "Dig down"],
    ];
    for (const [dir, symbol, label] of arrows) {
      const key = el("button", `fg-pad__key fg-pad__key--${dir}`, symbol);
      key.type = "button";
      key.setAttribute("aria-label", label);
      const press = (event: PointerEvent): void => {
        event.preventDefault();
        this.wakeAudio();
        this.digDir = dir;
        key.setPointerCapture?.(event.pointerId);
      };
      const release = (): void => {
        if (this.digDir === dir) this.digDir = null;
      };
      key.addEventListener("pointerdown", press);
      key.addEventListener("pointerup", release);
      key.addEventListener("pointercancel", release);
      key.addEventListener("lostpointercapture", release);
      pad.append(key);
    }
    const pump = el("button", "fg-pump", "Pump!");
    pump.type = "button";
    pump.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.wakeAudio();
      this.doPump();
    });
    const side = el("div", "fg-dig-side");
    side.append(pump, this.button("Leave the mine", () => this.setScene("explore"), "fg-button fg-button--small"));
    controls.append(pad, side);
    this.bar.append(controls);
  }

  handleKey(event: KeyboardEvent, down: boolean): void {
    if (this.scene !== "dig" || !this.root.isConnected) return;
    const map: Record<string, Dir> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      s: "down",
      a: "left",
      d: "right",
    };
    const dir = map[event.key];
    if (dir) {
      event.preventDefault();
      if (down) this.digDir = dir;
      else if (this.digDir === dir) this.digDir = null;
      return;
    }
    if (down && (event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      this.doPump();
    }
  }

  // ---------- taps ----------

  handleTap(x: number, y: number): void {
    switch (this.scene) {
      case "garden":
        this.tapGarden(x, y);
        break;
      case "explore":
        this.fairy.tx = Math.max(14, Math.min(W - 14, x));
        this.fairy.ty = Math.max(30, Math.min(H - 14, y));
        break;
      case "balloons":
        for (const spot of BALLOON_SPOTS) {
          const panel = TIE_PANELS[spot];
          if (y >= panel.y && y <= panel.y + panel.h) {
            this.tieBalloon(spot);
            return;
          }
        }
        break;
      default:
        break;
    }
  }

  tapGarden(x: number, y: number): void {
    // Gem bubbles first, then friends, then the ball pit.
    for (const resident of this.residents) {
      if (resident.bubble !== null && dist(x, y, resident.x, resident.y - 64) < 22) {
        const level = resident.bubble;
        resident.bubble = null;
        this.save.gemsToPlace[level] = (this.save.gemsToPlace[level] ?? 0) + 1;
        if ((this.save.gemsToPlace[this.selectedGem] ?? 0) <= 0) this.selectedGem = level;
        this.burst(resident.x, resident.y - 64, "sparkle", gemColor(level).fill, 10);
        this.chime(880 + level * 80, 0.2);
        this.dirty = true;
        this.renderHud();
        this.renderBar();
        return;
      }
    }
    const petted = [...this.residents]
      .sort((a, b) => b.y - a.y)
      .find((resident) => dist(x, y, resident.x, resident.y - 22) < 28);
    if (petted) {
      this.petResident(petted);
      return;
    }
    if (x >= PIT_BOX.x - 10 && x <= PIT_BOX.x + PIT_BOX.w + 10 && y >= PIT_BOX.y - 40) {
      this.dropSelectedGem(x - PIT_BOX.x);
    }
  }

  petResident(resident: Resident): void {
    resident.hop = 0.001;
    resident.happyFor = 1.4;
    resident.pets += 1;
    resident.wait = 1.5;
    this.burst(resident.x, resident.y - 40, "heart", "#ff6fa8", 4);
    this.chime(660 + Math.random() * 200, 0.15, "triangle");
    if (resident.pets % 3 === 0 && resident.bubble === null) {
      resident.bubble = gemFromCreature(resident.kind);
    }
  }

  dropSelectedGem(localX: number): void {
    if (isPitFull(this.pit)) {
      this.toast("The ball pit is full! Make matches of three to make room.");
      return;
    }
    let level = this.selectedGem;
    if ((this.save.gemsToPlace[level] ?? 0) <= 0) {
      const first = this.firstGemLevel();
      if (first === undefined) {
        this.toast("No gems to place yet. Tap your friends to play, and they make sparkle gems.");
        return;
      }
      level = first;
      this.selectedGem = first;
    }
    this.save.gemsToPlace[level] = (this.save.gemsToPlace[level] ?? 1) - 1;
    dropGem(this.pit, level, localX);
    this.chime(520 + level * 60, 0.12, "triangle");
    if ((this.save.gemsToPlace[level] ?? 0) <= 0) {
      this.selectedGem = this.firstGemLevel() ?? 0;
    }
    this.dirty = true;
    this.renderHud();
    this.renderBar();
  }

  // ---------- explore ----------

  maxWild(spot: BalloonSpot): number {
    return 2 + Math.min(3, this.save.tied[spot].length);
  }

  spawnWild(spot: BalloonSpot): void {
    const area = SPAWN_AREAS[spot];
    let x = randomBetween(area.x0, area.x1);
    let y = randomBetween(area.y0, area.y1);
    for (let attempt = 0; attempt < 8 && dist(x, y, MINE.x, MINE.y) < 50; attempt += 1) {
      x = randomBetween(area.x0, area.x1);
      y = randomBetween(area.y0, area.y1);
    }
    this.wild.push({
      id: this.nextWildId,
      kind: pickCreatureKind(spot, this.save.bestGem, this.save.found),
      x,
      y,
      spot,
    });
    this.nextWildId += 1;
  }

  bringParadeHome(): void {
    if (this.parade.length === 0) return;
    const movedIn: string[] = [];
    const noRoom: string[] = [];
    for (const follower of this.parade) {
      const isNew = !this.save.found.includes(follower.kind.id);
      if (isNew) this.save.found.push(follower.kind.id);
      const name = isNew ? `${follower.kind.name} (new friend!)` : follower.kind.name;
      if (this.residents.length < this.room()) {
        const resident = this.makeResident(this.save.nextResidentId, follower.kind.id);
        this.save.nextResidentId += 1;
        resident.x = GATE.x;
        resident.y = this.walkArea().bottom;
        resident.happyFor = 2;
        this.residents.push(resident);
        movedIn.push(name);
      } else {
        noRoom.push(name);
      }
    }
    this.parade = [];
    this.dirty = true;
    this.chime(784, 0.25);
    this.chime(988, 0.3);
    const parts: string[] = [];
    if (movedIn.length > 0) parts.push(`Welcome home: ${movedIn.join(", ")}!`);
    if (noRoom.length > 0) {
      const grow = this.save.gardenSize < MAX_GARDEN_SIZE ? " Grow the garden with wish stars to make room." : "";
      parts.push(`The garden is full, so ${noRoom.join(", ")} went back to play in the wild.${grow}`);
    }
    this.toast(parts.join(" "), 5);
    this.renderHud();
  }

  updateExplore(dt: number): void {
    const fairy = this.fairy;
    const dx = fairy.tx - fairy.x;
    const dy = fairy.ty - fairy.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      const travel = Math.min(d, 150 * dt);
      fairy.x += (dx / d) * travel;
      fairy.y += (dy / d) * travel;
      if (Math.abs(dx) > 2) fairy.facing = dx > 0 ? 1 : -1;
    }

    let leaderX = fairy.x;
    let leaderY = fairy.y + 8;
    for (const follower of this.parade) {
      const fd = dist(follower.x, follower.y, leaderX, leaderY);
      if (fd > 26) {
        const pull = Math.min(1, dt * 6) * (fd - 26);
        follower.x += ((leaderX - follower.x) / fd) * pull;
        follower.y += ((leaderY - follower.y) / fd) * pull;
        follower.facing = leaderX > follower.x ? 1 : -1;
      }
      leaderX = follower.x;
      leaderY = follower.y;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 3;
      const open = BALLOON_SPOTS.filter(
        (spot) => this.wild.filter((wild) => wild.spot === spot).length < this.maxWild(spot),
      );
      const spot = open[Math.floor(Math.random() * open.length)];
      if (spot) this.spawnWild(spot);
    }

    for (const wild of [...this.wild]) {
      if (dist(fairy.x, fairy.y, wild.x, wild.y - 14) > 26) continue;
      if (this.parade.length >= MAX_PARADE) {
        if (this.noticeCooldown <= 0) {
          this.toast("Your parade is full. Lead your friends home through the garden gate!");
          this.noticeCooldown = 4;
        }
        continue;
      }
      this.wild = this.wild.filter((item) => item.id !== wild.id);
      this.parade.push({ kind: wild.kind, x: wild.x, y: wild.y, facing: 1 });
      this.burst(wild.x, wild.y - 20, "sparkle", "#fff3a0", 10);
      this.chime(700, 0.2, "triangle");
      this.toast(`${wild.kind.name} is following you! Lead them to the garden gate.`);
    }

    if (this.parade.length > 0 && dist(fairy.x, fairy.y, GATE.x, GATE.y) < 38) {
      this.bringParadeHome();
    }
    if (
      dist(fairy.x, fairy.y, MINE.x, MINE.y) < 22 &&
      dist(fairy.tx, fairy.ty, MINE.x, MINE.y) < 34
    ) {
      this.enterDig();
    }
  }

  // ---------- dig ----------

  enterDig(): void {
    this.dig = createDigRound(1);
    this.digStartBasket = this.save.basket.length;
    this.toast("Welcome to Dwarf Metal Mountain! Dig down and find the Grumplings.");
    this.setScene("dig");
  }

  nextDigLevel(): void {
    const previous = this.dig;
    const depth = (previous?.depth ?? 0) + 1;
    this.dig = createDigRound(depth, Math.random, Math.min(3, (previous?.hearts ?? 3) + 1));
    this.toast(`Depth ${depth}! Deeper tunnels, more Grumplings.`);
    this.renderBar();
  }

  doPump(): void {
    if (!this.dig) return;
    this.handleDigEvents(pumpDig(this.dig));
  }

  handleDigEvents(events: DigEvent[]): void {
    const dig = this.dig;
    if (!dig) return;
    for (const event of events) {
      switch (event.kind) {
        case "ore":
          this.save.metal += 1;
          this.dirty = true;
          this.chime(1320, 0.08, "square", 0.03);
          break;
        case "pump": {
          const target = dig.monsters.find((monster) => monster.id === dig.hoseTarget);
          this.chime(300 + (target?.inflate ?? 1) * 90, 0.12, "triangle");
          break;
        }
        case "inflated":
          this.chime(880, 0.2);
          this.chime(1175, 0.3);
          break;
        case "miss":
          this.chime(180, 0.06, "sawtooth", 0.02);
          break;
        case "balloon":
          if (this.save.basket.length < MAX_BASKET) this.save.basket.push(event.color ?? "#ff8fab");
          this.dirty = true;
          this.renderHud();
          break;
        case "bonk":
          this.chime(160, 0.3, "triangle");
          this.toast("Bonk! A Grumpling bumped you back to the top. Pump them before they reach you.");
          break;
        case "cleared":
          this.save.deepest = Math.max(this.save.deepest, dig.depth);
          this.dirty = true;
          this.toast("All the Grumplings are balloons! Dig deeper, or tie your balloons.", 4);
          this.renderBar();
          break;
        case "over":
          this.toast("Out of hearts for now. Every balloon you made is safe in your basket.", 4);
          this.renderBar();
          break;
        default:
          break;
      }
    }
  }

  // ---------- balloons ----------

  tieBalloon(spot: BalloonSpot): void {
    const color = this.save.basket.shift();
    if (!color) {
      this.toast("No balloons yet. Pump up Grumplings in Dwarf Metal Mountain to get some.");
      return;
    }
    this.save.tied[spot].push(color);
    this.flying.push({ color, spot, t: 0 });
    this.dirty = true;
    this.chime(990, 0.2);
    this.toast(`Tied to ${REGION_NAMES[spot]}! More friends will visit there.`);
    this.renderHud();
    this.renderBar();
  }

  // ---------- frame loop ----------

  frame(now: number): void {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.update(dt);
    this.draw();
    this.frameId = requestAnimationFrame((next) => this.frame(next));
  }

  update(dt: number): void {
    this.time += dt;
    this.noticeCooldown = Math.max(0, this.noticeCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove("fg-toast--show");
    }

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += (particle.kind === "confetti" ? 260 : -30) * dt;
      particle.vx *= 0.98;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    if (this.growFrom) {
      this.growT += dt / GROW_SECONDS;
      if (this.growT >= 1) {
        this.growT = 1;
        this.growFrom = null;
      }
    }
    this.updateResidents(dt);
    if (this.scene === "garden") this.updatePit(dt);
    if (this.scene === "explore") this.updateExplore(dt);
    if (this.scene === "dig" && this.dig) {
      this.handleDigEvents(stepDig(this.dig, { dir: this.digDir }, dt));
    }
    for (const balloon of this.flying) balloon.t += dt / 0.8;
    this.flying = this.flying.filter((balloon) => balloon.t < 1);

    this.saveTimer += dt;
    if (this.dirty && this.saveTimer > 3) {
      this.saveTimer = 0;
      this.persist();
    }
  }

  updateResidents(dt: number): void {
    for (const resident of this.residents) {
      resident.happyFor = Math.max(0, resident.happyFor - dt);
      if (resident.hop > 0) {
        resident.hop += dt / 0.45;
        if (resident.hop >= 1) resident.hop = 0;
      }
      if (resident.bubble === null && this.time >= resident.nextGemAt) {
        resident.bubble = gemFromCreature(resident.kind);
        resident.nextGemAt = this.time + randomBetween(18, 30);
      }
      if (resident.hop > 0) continue;
      if (resident.wait > 0) {
        resident.wait -= dt;
        continue;
      }
      const dx = resident.tx - resident.x;
      const dy = resident.ty - resident.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        resident.wait = randomBetween(1.5, 4.5);
        const lawn = this.walkArea();
        resident.tx = randomBetween(lawn.left, lawn.right);
        resident.ty = randomBetween(lawn.top, lawn.bottom);
        continue;
      }
      const travel = Math.min(d, 24 * dt);
      resident.x += (dx / d) * travel;
      resident.y += (dy / d) * travel;
      if (Math.abs(dx) > 1) resident.facing = dx > 0 ? 1 : -1;
    }
  }

  updatePit(dt: number): void {
    const events: PitEvent[] = stepPit(this.pit, dt);
    if (events.length === 0) return;
    this.dirty = true;
    for (const event of events) {
      const x = PIT_BOX.x + event.x;
      const y = PIT_BOX.y + event.y;
      if (event.kind === "wish") {
        this.burst(x, y, "confetti", "#ffffff", 40);
        this.chime(784, 0.3);
        this.chime(1047, 0.4);
        this.chime(1319, 0.5);
        this.toast("Three Rainbow gems made a wish star! ⭐", 4);
        this.renderBar();
        continue;
      }
      this.burst(x, y, "sparkle", gemColor(event.level).fill, 14);
      this.chime(440 * Math.pow(1.122, event.level * 2), 0.25);
      if (event.level > this.save.bestGem) {
        this.save.bestGem = event.level;
        const unlocked = CREATURE_KINDS.filter((kind) => kind.unlockGem === event.level).map((kind) => kind.name);
        const friends = unlocked.length > 0 ? ` New friends are out exploring: ${unlocked.join(", ")}.` : "";
        // Each new gem color also makes a wish star, so the garden can start growing early.
        this.pit.wishStars += 1;
        this.burst(x, y, "confetti", "#ffffff", 24);
        this.toast(`Your first ${gemColor(event.level).name} gem! It made a wish star too.${friends}`, 6);
        this.renderBar();
      }
    }
    this.renderHud();
  }

  // ---------- drawing ----------

  draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    switch (this.scene) {
      case "garden":
        this.drawGarden(ctx);
        break;
      case "explore":
        this.drawExplore(ctx);
        break;
      case "dig":
        this.drawDig(ctx);
        break;
      case "balloons":
        this.drawTie(ctx);
        break;
      case "book":
        this.drawBook(ctx);
        break;
    }
    this.drawParticles(ctx);
  }

  label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 12): void {
    ctx.save();
    ctx.font = `700 ${size}px ui-rounded, "Nunito", system-ui, sans-serif`;
    const width = ctx.measureText(text).width + 16;
    roundRect(ctx, x - width / 2, y - size, width, size + 10, (size + 10) / 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fill();
    ctx.fillStyle = "#5b3b78";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y - size / 2 + 5);
    ctx.restore();
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const particle of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, particle.life / particle.max);
      ctx.fillStyle = particle.color;
      if (particle.kind === "heart") {
        heart(ctx, particle.x, particle.y, particle.size);
        ctx.fill();
      } else if (particle.kind === "sparkle") {
        star(ctx, particle.x, particle.y, particle.size, 4, 0.35);
        ctx.fill();
      } else {
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.life * 8);
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
      }
      ctx.restore();
    }
  }

  drawGarden(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, "#cfe9ff");
    sky.addColorStop(1, "#fbe7ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 130);
    const lawn = ctx.createLinearGradient(0, 100, 0, 330);
    lawn.addColorStop(0, "#bdeba0");
    lawn.addColorStop(1, "#9ad884");
    ctx.fillStyle = lawn;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.quadraticCurveTo(W / 2, 90, W, 120);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Mushroom cottages and twinkle lights along the back.
    for (const [mx, my, scale] of [[60, 128, 1], [300, 122, 0.85]] as const) {
      ctx.fillStyle = "#fff5e6";
      roundRect(ctx, mx - 14 * scale, my - 24 * scale, 28 * scale, 26 * scale, 6);
      ctx.fill();
      ctx.fillStyle = "#c98b5a";
      roundRect(ctx, mx - 5 * scale, my - 12 * scale, 10 * scale, 14 * scale, 4);
      ctx.fill();
      ellipse(ctx, mx, my - 26 * scale, 30 * scale, 18 * scale);
      ctx.fillStyle = "#ff7d9a";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      for (const [sx, sy] of [[-14, -28], [4, -36], [16, -24]] as const) {
        circle(ctx, mx + sx * scale, my + sy * scale, 4 * scale);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "rgba(120, 90, 140, 0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(90, 98);
    ctx.quadraticCurveTo(180, 130, 270, 96);
    ctx.stroke();
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const lx = 90 + t * 180;
      const ly = 98 + Math.sin(t * Math.PI) * 15 - t * 2;
      ctx.fillStyle = RAINBOW_STOPS[i % RAINBOW_STOPS.length] ?? "#fff";
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.time * 3 + i);
      circle(ctx, lx, ly + 3, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    this.drawHedge(ctx);

    const hedge = this.hedge();
    for (const flower of this.flowers) {
      if (flower.y > PIT_BOX.y - 20) continue;
      if (flower.x < hedge.left + 8 || flower.x > hedge.right - 8 || flower.y < hedge.top + 10) continue;
      if (this.nearGardenAddition(flower.x, flower.y)) continue;
      ctx.fillStyle = flower.color;
      for (let p = 0; p < 5; p += 1) {
        const angle = (p / 5) * Math.PI * 2;
        circle(ctx, flower.x + Math.cos(angle) * flower.size, flower.y + Math.sin(angle) * flower.size, flower.size * 0.7);
        ctx.fill();
      }
      ctx.fillStyle = "#ffd84a";
      circle(ctx, flower.x, flower.y, flower.size * 0.6);
      ctx.fill();
    }

    this.label(ctx, `Fairy Garden · ${this.residents.length}/${Math.max(this.room(), this.residents.length)} friends`, W / 2, 28, 13);

    const sorted = [...this.residents].sort((a, b) => a.y - b.y);
    for (const resident of sorted) {
      drawCreature(ctx, resident.kind, resident.x, resident.y, 17, this.time, {
        hop: resident.hop,
        facing: resident.facing,
        happy: resident.happyFor > 0,
      });
    }
    for (const resident of sorted) {
      if (resident.bubble === null) continue;
      const bob = Math.sin(this.time * 2.5 + resident.id) * 3;
      const bx = resident.x;
      const by = resident.y - 64 + bob;
      ctx.save();
      circle(ctx, bx, by, 16);
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fill();
      ctx.strokeStyle = "rgba(160, 200, 255, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      drawGem(ctx, resident.bubble, bx, by, 10, this.time);
    }

    this.drawPit(ctx);
  }

  // Wild meadow outside the hedge, the things each garden size added, and the hedge itself.
  drawHedge(ctx: CanvasRenderingContext2D): void {
    const hedge = this.hedge();
    const top = 112;
    const bottom = PIT_BOX.y - 16;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, W, bottom - top);
    // The hedge's inside, as a second shape in the same path so it is left out.
    const r = 26;
    const hx = hedge.left;
    const hy = hedge.top;
    const hw = hedge.right - hedge.left;
    const hh = bottom - hedge.top + 20;
    ctx.moveTo(hx + r, hy);
    ctx.arcTo(hx + hw, hy, hx + hw, hy + hh, r);
    ctx.arcTo(hx + hw, hy + hh, hx, hy + hh, r);
    ctx.arcTo(hx, hy + hh, hx, hy, r);
    ctx.arcTo(hx, hy, hx + hw, hy, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(70, 120, 60, 0.22)";
    ctx.fill("evenodd");
    ctx.restore();
    for (const tuft of this.tufts) {
      const inside = tuft.x > hedge.left - 4 && tuft.x < hedge.right + 4 && tuft.y > hedge.top - 6;
      if (inside) continue;
      ctx.strokeStyle = tuft.color;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (const lean of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(tuft.x + lean * 0.3, tuft.y);
        ctx.quadraticCurveTo(tuft.x + lean * 0.5, tuft.y - tuft.size * 0.6, tuft.x + lean, tuft.y - tuft.size);
        ctx.stroke();
      }
    }

    for (let size = 1; size <= this.save.gardenSize; size += 1) {
      this.drawGardenAddition(ctx, size);
    }

    // Round bushes along the back and down both sides.
    const bush = (bx: number, by: number, r: number): void => {
      circle(ctx, bx, by, r);
      ctx.fillStyle = "#4fae5c";
      ctx.fill();
      circle(ctx, bx - r * 0.3, by - r * 0.35, r * 0.45);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fill();
    };
    const spanX = hedge.right - hedge.left;
    const countX = Math.max(2, Math.round(spanX / 15));
    for (let i = 0; i <= countX; i += 1) {
      const bx = hedge.left + (spanX * i) / countX;
      bush(bx, hedge.top + (i % 2) * 2, 9);
      if (i % 4 === 2) {
        ctx.fillStyle = "#ff9ecf";
        circle(ctx, bx + 2, hedge.top - 3, 2.5);
        ctx.fill();
      }
    }
    const spanY = bottom - hedge.top;
    const countY = Math.max(2, Math.round(spanY / 15));
    for (let i = 1; i <= countY; i += 1) {
      const by = hedge.top + (spanY * i) / countY;
      bush(hedge.left, by, 8.5);
      bush(hedge.right, by, 8.5);
    }
  }

  // Keep flowers from growing on top of the pond, arch, swing, cottage or fountain.
  nearGardenAddition(x: number, y: number): boolean {
    for (let size = 1; size <= this.save.gardenSize; size += 1) {
      const spot = ADDITION_SPOTS[size];
      if (spot && Math.abs(x - spot.x) < spot.rx && Math.abs(y - spot.y) < spot.ry) return true;
    }
    return false;
  }

  drawGardenAddition(ctx: CanvasRenderingContext2D, size: number): void {
    const t = this.time;
    ctx.save();
    switch (size) {
      case 1: {
        // Lily pond.
        ellipse(ctx, 106, 286, 24, 11);
        ctx.fillStyle = "#7cc8ff";
        ctx.fill();
        ellipse(ctx, 104, 284, 18, 7);
        ctx.fillStyle = "#a9dcff";
        ctx.fill();
        for (const [lx, ly] of [[96, 287], [114, 283]] as const) {
          ellipse(ctx, lx, ly + Math.sin(t * 1.5 + lx) * 0.8, 5, 2.6);
          ctx.fillStyle = "#4fae5c";
          ctx.fill();
        }
        ctx.fillStyle = "#ff9ecf";
        circle(ctx, 114, 281, 2.2);
        ctx.fill();
        break;
      }
      case 2: {
        // Flower arch.
        const ax = 274;
        const ay = 212;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax - 13, ay + 22);
        ctx.lineTo(ax - 13, ay);
        ctx.arc(ax, ay, 13, Math.PI, 0);
        ctx.lineTo(ax + 13, ay + 22);
        ctx.stroke();
        const colors = ["#ff9ecf", "#ffd84a", "#b79cff"];
        for (let i = 0; i < 9; i += 1) {
          const angle = Math.PI + (i / 8) * Math.PI;
          ctx.fillStyle = colors[i % colors.length] ?? "#fff";
          circle(ctx, ax + Math.cos(angle) * 13, ay + Math.sin(angle) * 13, 3);
          ctx.fill();
        }
        break;
      }
      case 3: {
        // Tree with a swing.
        const tx = 70;
        const ty = 214;
        ctx.fillStyle = "#b07a4f";
        roundRect(ctx, tx - 4, ty - 6, 8, 34, 3);
        ctx.fill();
        circle(ctx, tx, ty - 14, 16);
        ctx.fillStyle = "#3f9e52";
        ctx.fill();
        circle(ctx, tx - 6, ty - 19, 7);
        ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
        ctx.fill();
        const swing = Math.sin(t * 1.8) * 5;
        ctx.strokeStyle = "#8a6a4a";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx + 8, ty - 2);
        ctx.lineTo(tx + 8 + swing, ty + 18);
        ctx.moveTo(tx + 18, ty - 2);
        ctx.lineTo(tx + 18 + swing, ty + 18);
        ctx.stroke();
        ctx.fillStyle = "#ff9ecf";
        roundRect(ctx, tx + 6 + swing, ty + 17, 14, 3.5, 1.5);
        ctx.fill();
        break;
      }
      case 4: {
        // Toadstool cottage.
        const cx = 300;
        const cy = 272;
        ctx.fillStyle = "#fff5e6";
        roundRect(ctx, cx - 10, cy - 16, 20, 20, 5);
        ctx.fill();
        ctx.fillStyle = "#c98b5a";
        roundRect(ctx, cx - 3.5, cy - 8, 7, 12, 3);
        ctx.fill();
        ellipse(ctx, cx, cy - 18, 20, 12);
        ctx.fillStyle = "#b79cff";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        for (const [sx, sy] of [[-9, -19], [3, -25], [11, -16]] as const) {
          circle(ctx, cx + sx, cy + sy, 2.6);
          ctx.fill();
        }
        break;
      }
      case 5: {
        // Rainbow fountain.
        const fx = 180;
        const fy = 172;
        ellipse(ctx, fx, fy + 6, 20, 7);
        ctx.fillStyle = "#d8e6f2";
        ctx.fill();
        ellipse(ctx, fx, fy + 5, 15, 4.5);
        ctx.fillStyle = "#a9dcff";
        ctx.fill();
        ctx.fillStyle = "#d8e6f2";
        roundRect(ctx, fx - 3, fy - 10, 6, 15, 2);
        ctx.fill();
        for (let i = 0; i < RAINBOW_STOPS.length; i += 1) {
          const phase = (t * 0.9 + i / RAINBOW_STOPS.length) % 1;
          const side = i % 2 === 0 ? 1 : -1;
          ctx.globalAlpha = 1 - phase;
          ctx.fillStyle = RAINBOW_STOPS[i] ?? "#fff";
          circle(ctx, fx + side * phase * 14, fy - 10 - Math.sin(phase * Math.PI) * 10 + phase * 14, 2.2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  drawPit(ctx: CanvasRenderingContext2D): void {
    const box = PIT_BOX;
    roundRect(ctx, box.x - 10, box.y - 14, box.w + 20, box.h + 24, 30);
    const rim = ctx.createLinearGradient(0, box.y - 14, 0, box.y + box.h + 10);
    rim.addColorStop(0, "#ffe3f1");
    rim.addColorStop(1, "#e7c7f5");
    ctx.fillStyle = rim;
    ctx.fill();
    ctx.strokeStyle = "#d9a6e8";
    ctx.lineWidth = 2;
    ctx.stroke();
    roundRect(ctx, box.x, box.y, box.w, box.h, 22);
    const water = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    water.addColorStop(0, "#e9f8ff");
    water.addColorStop(1, "#bfe6ff");
    ctx.fillStyle = water;
    ctx.fill();

    ctx.save();
    roundRect(ctx, box.x, box.y - 60, box.w, box.h + 60, 22);
    ctx.clip();
    for (const gem of this.pit.gems) {
      const pop = gem.age < 0.25 ? 0.6 + (gem.age / 0.25) * 0.4 : 1;
      drawGem(ctx, gem.level, box.x + gem.x, box.y + gem.y, gem.r * pop, this.time);
    }
    ctx.restore();

    const count = this.save.gemsToPlace[this.selectedGem] ?? 0;
    const hint =
      count > 0
        ? `Tap the pool to drop a ${gemColor(this.selectedGem).name} gem`
        : this.totalGemsToPlace() > 0
          ? "Tap the pool to drop a gem"
          : "Gem ball pit";
    this.label(ctx, hint, W / 2, box.y - 4, 11);
    // A tiny color ladder so the merge order is easy to see.
    const ladderY = H - 10;
    GEM_LADDER.forEach((_, level) => {
      const lx = W / 2 - 66 + level * 22;
      drawGem(ctx, level, lx, ladderY, 6, this.time);
      if (level < TOP_GEM) {
        ctx.fillStyle = "#8a6aa8";
        ctx.font = "700 9px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("›", lx + 11, ladderY + 3);
      }
    });
  }

  drawExplore(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#c8efb2";
    ctx.fillRect(0, 0, W, H);

    // Dwarf Metal Mountain.
    const rock = ctx.createLinearGradient(0, 0, 0, 200);
    rock.addColorStop(0, "#b9b1d6");
    rock.addColorStop(1, "#8f86ad");
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.lineTo(0, 120);
    ctx.lineTo(70, 40);
    ctx.lineTo(120, 90);
    ctx.lineTo(180, 14);
    ctx.lineTo(240, 86);
    ctx.lineTo(300, 34);
    ctx.lineTo(W, 110);
    ctx.lineTo(W, 200);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (const [px, py] of [[70, 40], [180, 14], [300, 34]] as const) {
      ctx.beginPath();
      ctx.moveTo(px - 16, py + 20);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 16, py + 20);
      ctx.quadraticCurveTo(px, py + 28, px - 16, py + 20);
      ctx.fill();
    }
    // Shiny metal veins.
    ctx.strokeStyle = "rgba(255, 240, 180, 0.8)";
    ctx.lineWidth = 2;
    for (const [vx, vy] of [[50, 140], [250, 120], [120, 115]] as const) {
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + 14, vy - 8);
      ctx.lineTo(vx + 26, vy - 2);
      ctx.stroke();
    }
    // Mine door.
    ctx.fillStyle = "#8b5a3c";
    ctx.beginPath();
    ctx.arc(MINE.x, MINE.y, 22, Math.PI, 0);
    ctx.lineTo(MINE.x + 22, MINE.y + 12);
    ctx.lineTo(MINE.x - 22, MINE.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3a2733";
    ctx.beginPath();
    ctx.arc(MINE.x, MINE.y + 2, 15, Math.PI, 0);
    ctx.lineTo(MINE.x + 15, MINE.y + 12);
    ctx.lineTo(MINE.x - 15, MINE.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 220, 120, ${0.6 + 0.4 * Math.sin(this.time * 4)})`;
    circle(ctx, MINE.x + 26, MINE.y - 10, 4);
    ctx.fill();

    // Emerald Valley.
    const valley = ctx.createLinearGradient(0, 210, 0, 440);
    valley.addColorStop(0, "#6fd79a");
    valley.addColorStop(1, "#3fbf7a");
    ctx.fillStyle = valley;
    roundRect(ctx, 8, 222, 164, 214, 40);
    ctx.fill();
    for (const tree of this.mapTrees) {
      ctx.fillStyle = "#8a5a3c";
      ctx.fillRect(tree.x - 2, tree.y, 4, 8);
      ctx.fillStyle = tree.color;
      circle(ctx, tree.x, tree.y - 2, tree.size * 0.7);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      circle(ctx, tree.x - 3, tree.y - 6, tree.size * 0.25);
      ctx.fill();
    }

    // Muddy Meadows.
    ctx.fillStyle = "#d8c08a";
    roundRect(ctx, 188, 222, 164, 214, 40);
    ctx.fill();
    ctx.fillStyle = "#9a7048";
    for (const [mx, my, mr] of [[230, 300, 20], [300, 370, 26], [250, 400, 14], [320, 290, 12]] as const) {
      ellipse(ctx, mx, my, mr, mr * 0.5);
      ctx.fill();
    }
    ctx.strokeStyle = "#5a8a3a";
    ctx.lineWidth = 2;
    for (const cx of [205, 215, 335]) {
      ctx.beginPath();
      ctx.moveTo(cx, 425);
      ctx.lineTo(cx + 2, 400);
      ctx.stroke();
      ctx.fillStyle = "#7a4a2a";
      ellipse(ctx, cx + 2, 398, 2.5, 6);
      ctx.fill();
    }

    // The path home.
    ctx.strokeStyle = "#f4e2b8";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(GATE.x, GATE.y);
    ctx.quadraticCurveTo(170, 420, 180, 320);
    ctx.quadraticCurveTo(190, 240, MINE.x, MINE.y + 14);
    ctx.stroke();
    this.label(ctx, REGION_NAMES.mountain, MINE.x, 202, 11);
    this.label(ctx, REGION_NAMES.emerald, 90, 450, 11);
    this.label(ctx, REGION_NAMES.muddy, 270, 450, 11);

    // Fairy Garden gate.
    ctx.fillStyle = "#ffd6ea";
    ctx.fillRect(0, 490, W, H - 490);
    for (const flower of this.flowers.slice(0, 14)) {
      ctx.fillStyle = flower.color;
      circle(ctx, flower.x, 500 + ((flower.y * 7) % 90), flower.size);
      ctx.fill();
    }
    ctx.strokeStyle = "#c58bdc";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(GATE.x, GATE.y + 8, 30, Math.PI, 0);
    ctx.stroke();
    for (let i = 0; i < 7; i += 1) {
      const angle = Math.PI + (i / 6) * Math.PI;
      ctx.fillStyle = RAINBOW_STOPS[i % RAINBOW_STOPS.length] ?? "#fff";
      circle(ctx, GATE.x + Math.cos(angle) * 30, GATE.y + 8 + Math.sin(angle) * 30, 5);
      ctx.fill();
    }
    this.label(ctx, "Garden gate", GATE.x, H - 8, 11);

    // Tied balloons.
    for (const spot of BALLOON_SPOTS) {
      const post = BALLOON_POSTS[spot];
      const tied = this.save.tied[spot].slice(-8);
      ctx.fillStyle = "#8a5a3c";
      ctx.fillRect(post.x - 2, post.y - 4, 4, 14);
      tied.forEach((color, index) => {
        const bx = post.x + (index - (tied.length - 1) / 2) * 9;
        const by = post.y - 44 - (index % 2) * 10 + Math.sin(this.time * 2 + index) * 3;
        ctx.strokeStyle = "rgba(80, 60, 90, 0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(post.x, post.y - 4);
        ctx.lineTo(bx, by + 10);
        ctx.stroke();
        drawBalloon(ctx, color, bx, by, 8, this.time, 0);
      });
    }

    // Friends waiting to be found.
    const actors: { y: number; draw: () => void }[] = [];
    for (const wild of this.wild) {
      actors.push({
        y: wild.y,
        draw: () => {
          drawCreature(ctx, wild.kind, wild.x, wild.y, 11, this.time, { hop: 0, facing: 1, happy: false });
          const twinkle = (Math.sin(this.time * 4 + wild.id) + 1) / 2;
          ctx.save();
          ctx.globalAlpha = 0.4 + twinkle * 0.6;
          ctx.fillStyle = "#fff6a8";
          star(ctx, wild.x + 12, wild.y - 34, 5, 4, 0.35);
          ctx.fill();
          ctx.restore();
        },
      });
    }
    for (const follower of this.parade) {
      actors.push({
        y: follower.y,
        draw: () =>
          drawCreature(ctx, follower.kind, follower.x, follower.y, 11, this.time, {
            hop: 0,
            facing: follower.facing,
            happy: true,
          }),
      });
    }
    actors.push({ y: this.fairy.y, draw: () => drawFairy(ctx, this.fairy.x, this.fairy.y, this.time, this.fairy.facing) });
    actors.sort((a, b) => a.y - b.y).forEach((actor) => actor.draw());

    if (dist(this.fairy.tx, this.fairy.ty, this.fairy.x, this.fairy.y) > 4) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#ffffff";
      star(ctx, this.fairy.tx, this.fairy.ty, 6, 4, 0.4);
      ctx.fill();
      ctx.restore();
    }
    if (this.parade.length > 0) {
      this.label(ctx, `Parade: ${this.parade.length}/${MAX_PARADE} · take them to the gate`, W / 2, 476, 11);
    }
  }

  drawDig(ctx: CanvasRenderingContext2D): void {
    const dig = this.dig;
    if (!dig) return;
    const sky = ctx.createLinearGradient(0, 0, 0, DIG_TOP);
    sky.addColorStop(0, "#a9d8ff");
    sky.addColorStop(1, "#e6dcff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, DIG_TOP);
    ctx.fillStyle = "#a79dc8";
    ctx.beginPath();
    ctx.moveTo(0, DIG_TOP);
    ctx.lineTo(60, 40);
    ctx.lineTo(120, DIG_TOP);
    ctx.lineTo(200, 30);
    ctx.lineTo(290, DIG_TOP);
    ctx.lineTo(340, 50);
    ctx.lineTo(W, DIG_TOP);
    ctx.closePath();
    ctx.fill();

    const layers = ["#e2a96b", "#cf8f58", "#b77a4c", "#9c6a4a", "#86607a", "#6f5a8a"];
    ctx.fillStyle = "#5a4466";
    ctx.fillRect(0, DIG_TOP + DIG_ROWS * CELL - 1, W, H);
    for (let row = 0; row < DIG_ROWS; row += 1) {
      for (let col = 0; col < DIG_COLS; col += 1) {
        const x = col * CELL;
        const y = DIG_TOP + row * CELL;
        const cell = cellAt(dig, col, row);
        if (row === 0) {
          ctx.fillStyle = "#a6e08a";
          ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
          continue;
        }
        const band = Math.min(layers.length - 1, Math.floor((row - 1) / 3.5) + Math.floor((dig.depth - 1) / 2));
        const dirt = layers[band] ?? "#b77a4c";
        if (cell === TUNNEL) {
          ctx.fillStyle = shade(dirt, -0.55);
          ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
          continue;
        }
        ctx.fillStyle = dirt;
        ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
        ctx.fillStyle = shade(dirt, -0.12);
        circle(ctx, x + CELL * 0.3, y + CELL * 0.35, 2);
        ctx.fill();
        circle(ctx, x + CELL * 0.7, y + CELL * 0.7, 1.6);
        ctx.fill();
        if (cell === ORE) {
          for (const [ox, oy, color] of [[0.35, 0.5, "#f4f2ff"], [0.6, 0.3, "#ffe07a"], [0.55, 0.65, "#d8e6ff"]] as const) {
            ctx.fillStyle = color;
            star(ctx, x + CELL * ox, y + CELL * oy, 3.2, 4, 0.4);
            ctx.fill();
          }
        }
      }
    }

    const center = (gx: number, gy: number): [number, number] => [gx * CELL + CELL / 2, DIG_TOP + gy * CELL + CELL / 2];

    // Hose.
    const [px, py] = center(dig.player.x, dig.player.y);
    const held = dig.monsters.find(
      (monster) => monster.id === dig.hoseTarget && (monster.state === "walk" || monster.state === "pumped"),
    );
    if (dig.phase === "play" && (held || dig.hoseFlash > 0)) {
      let endX: number;
      let endY: number;
      if (held) {
        [endX, endY] = center(held.x, held.y);
      } else {
        const preview = findHoseTarget(dig);
        const reach = preview ? null : 1.5;
        const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dig.player.facing];
        [endX, endY] = preview
          ? center(preview.x, preview.y)
          : center(dig.player.x + (step[0] ?? 0) * (reach ?? 1), dig.player.y + (step[1] ?? 0) * (reach ?? 1));
      }
      ctx.strokeStyle = "#7ad0c8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const segments = 10;
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const wave = Math.sin(t * Math.PI * 3 + this.time * 12) * 2.5;
        const lx = px + (endX - px) * t + (endY !== py ? wave : 0);
        const ly = py + (endY - py) * t + (endX !== px ? wave : 0);
        if (i === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }

    for (const monster of dig.monsters) {
      const [mx, my] = center(monster.x, monster.y);
      if (monster.state === "walk" || monster.state === "pumped") {
        drawGrumpling(ctx, monster.color, mx, my, CELL * 0.34, monster.inflate, this.time);
      } else if (monster.state === "balloon") {
        drawBalloon(ctx, monster.color, mx, my, CELL * 0.42, this.time);
      }
    }

    drawDwarf(ctx, px, py, CELL, dig.player.facing, this.time, dig.invulnerable > 0);

    // Top bar: depth, hearts and balloons from this trip.
    this.label(ctx, `Depth ${dig.depth}`, 46, 24, 12);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < dig.hearts ? "#ff6f9c" : "rgba(255,255,255,0.6)";
      heart(ctx, 100 + i * 20, 16, 8);
      ctx.fill();
    }
    const tripBalloons = dig.balloons.slice(-8);
    tripBalloons.forEach((color, index) => {
      drawBalloon(ctx, color, 210 + index * 17, 30 + (index % 2) * 6, 7, this.time, 8);
    });
    const left = dig.monsters.filter((monster) => monster.state === "walk" || monster.state === "pumped").length;
    this.label(ctx, left > 0 ? `${left} Grumpling${left === 1 ? "" : "s"} to go` : "All balloons!", W / 2, 66, 11);

    if (dig.phase !== "play") {
      ctx.save();
      ctx.fillStyle = "rgba(60, 40, 80, 0.45)";
      ctx.fillRect(0, DIG_TOP, W, H - DIG_TOP);
      ctx.restore();
      const title = dig.phase === "cleared" ? `Depth ${dig.depth} cleared!` : "Time for a rest";
      const detail =
        dig.phase === "cleared"
          ? `${dig.balloons.length} balloons floated up · ${dig.ore} metal bits`
          : `You made ${dig.balloons.length} balloons this time`;
      this.label(ctx, title, W / 2, 300, 18);
      this.label(ctx, detail, W / 2, 340, 12);
    }
  }

  drawTie(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#f6ecff";
    ctx.fillRect(0, 0, W, H);
    this.label(ctx, "Tap a place to tie a balloon", W / 2, 26, 13);
    const colors: Record<BalloonSpot, [string, string]> = {
      mountain: ["#c9c1e6", "#9d94c2"],
      emerald: ["#8fe3b0", "#3fbf7a"],
      muddy: ["#e6d1a0", "#b48a5a"],
    };
    for (const spot of BALLOON_SPOTS) {
      const panel = TIE_PANELS[spot];
      const [top, bottom] = colors[spot];
      const fill = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h);
      fill.addColorStop(0, top);
      fill.addColorStop(1, bottom);
      roundRect(ctx, 14, panel.y, W - 28, panel.h, 24);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (spot === "mountain") {
        ctx.fillStyle = "#857ba8";
        ctx.beginPath();
        ctx.moveTo(40, panel.y + panel.h);
        ctx.lineTo(110, panel.y + 40);
        ctx.lineTo(180, panel.y + panel.h);
        ctx.fill();
      } else if (spot === "emerald") {
        ctx.fillStyle = "#2f9f62";
        ellipse(ctx, 90, panel.y + panel.h, 90, 40);
        ctx.fill();
      } else {
        ctx.fillStyle = "#8a6440";
        ellipse(ctx, 100, panel.y + panel.h - 25, 50, 12);
        ctx.fill();
      }
      ctx.restore();
      const flyingHere = this.flying.filter((balloon) => balloon.spot === spot).length;
      const tied = this.save.tied[spot];
      const shown = tied.slice(0, Math.max(0, tied.length - flyingHere)).slice(-10);
      const postX = 250;
      const postY = panel.y + panel.h - 20;
      ctx.fillStyle = "#8a5a3c";
      ctx.fillRect(postX - 3, postY - 10, 6, 22);
      shown.forEach((color, index) => {
        const bx = postX + (index - (shown.length - 1) / 2) * 13;
        const by = panel.y + 40 + (index % 2) * 14 + Math.sin(this.time * 2 + index) * 3;
        ctx.strokeStyle = "rgba(80, 60, 90, 0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(postX, postY - 10);
        ctx.lineTo(bx, by + 12);
        ctx.stroke();
        drawBalloon(ctx, color, bx, by, 11, this.time, 0);
      });
      this.label(ctx, `${REGION_NAMES[spot]} · ${tied.length}`, 120, panel.y + 26, 12);
    }

    // The basket.
    ctx.fillStyle = "#c98b5a";
    roundRect(ctx, 120, 540, 120, 46, 14);
    ctx.fill();
    ctx.strokeStyle = "#a86f44";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(126, 550 + i * 10);
      ctx.lineTo(234, 550 + i * 10);
      ctx.stroke();
    }
    const waiting = this.save.basket.slice(0, 7);
    waiting.forEach((color, index) => {
      drawBalloon(ctx, color, 136 + index * 15, 512 - (index % 2) * 8, 9, this.time, 18);
    });
    if (this.save.basket.length === 0) {
      this.label(ctx, "Basket is empty", W / 2, 528, 11);
    }

    for (const balloon of this.flying) {
      const panel = TIE_PANELS[balloon.spot];
      const t = balloon.t;
      const ease = 1 - (1 - t) * (1 - t);
      const bx = 180 + (250 - 180) * ease;
      const by = 512 + (panel.y + 46 - 512) * ease - Math.sin(t * Math.PI) * 30;
      drawBalloon(ctx, balloon.color, bx, by, 11, this.time);
    }
  }

  drawBook(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#fff6e9";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#f0d9bf";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, 50);
    ctx.lineTo(W / 2, H - 40);
    ctx.stroke();
    this.label(ctx, `Friend book · ${this.save.found.length} of ${CREATURE_KINDS.length} found`, W / 2, 28, 13);

    const columns = 3;
    const cellW = (W - 20) / columns;
    const cellH = 100;
    CREATURE_KINDS.forEach((kind, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const cx = 10 + col * cellW + cellW / 2;
      const cy = 52 + row * cellH;
      const found = this.save.found.includes(kind.id);
      roundRect(ctx, cx - cellW / 2 + 4, cy, cellW - 8, cellH - 8, 14);
      ctx.fillStyle = found ? "#ffffff" : "#f1e8f7";
      ctx.fill();
      drawCreature(ctx, kind, cx, cy + 62, 13, this.time, {
        hop: 0,
        facing: 1,
        happy: found,
        silhouette: !found,
      });
      ctx.font = "700 11px ui-rounded, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = found ? "#5b3b78" : "#9a88ad";
      ctx.fillText(found ? kind.name : "?", cx, cy + 82);
      if (!found) {
        ctx.font = "600 9px system-ui, sans-serif";
        const hint =
          kind.unlockGem > this.save.bestGem
            ? `Make a ${gemColor(kind.unlockGem).name} gem`
            : `Look in the ${BOOK_PLACE[kind.home]}`;
        ctx.fillText(hint, cx, cy + 14);
      }
    });
    this.label(
      ctx,
      `Garden size ${this.save.gardenSize + 1}/${GARDEN_STAGES.length} · Wish stars ${this.pit.wishStars}`,
      W / 2,
      H - 34,
      10,
    );
    this.label(ctx, `Deepest dig ${this.save.deepest} · Metal bits ${this.save.metal}`, W / 2, H - 12, 10);
  }
}
