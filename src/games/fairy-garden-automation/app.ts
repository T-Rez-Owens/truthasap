// Fairy Garden Automation: the whole game, drawn on one canvas with a small strip of
// buttons underneath. The garden is three towns joined by roads: Dwarf
// Metal Mountain, Emerald Valley and Muddy Meadows, above the gem pool.
// Other scenes: the shop, the Dwarf Metal Mountain dig game, a place to tie
// balloons, and a friend book.

import { CREATURE_KINDS, findCreatureKind, pickCreatureKind, type CreatureKind } from "./creatures";
import {
  DIG_COLS,
  DIG_ROWS,
  ORE,
  SPARKLE,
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
  drawCreature,
  drawCritter,
  drawDwarf,
  drawFairy,
  drawGem,
  drawLatexBalloon,
  ellipse,
  heart,
  roundRect,
  star,
} from "./draw";
import {
  ABILITY_NAMES,
  ABILITY_TEXT,
  MAX_FRIEND_LEVEL,
  MAX_RANK,
  SPECIALS,
  SPECIAL_COST,
  SPLASH_COST,
  STAMINA_MAX,
  TOWN_ROOM,
  canMergeFriends,
  clampRank,
  levelsFrom,
  nextRankCost,
  pumpPower,
  rankBoost,
  recruitLevelCap,
  regainStamina,
  splashPower,
} from "./abilities";
import {
  MAX_ROAD,
  ROAD_NAMES,
  ROUTES,
  TRAY_MAX,
  catchUp,
  chooseDropX,
  gemValue,
  mergesToNextStar,
  nextRoadCost,
  payWithGems,
  recruitPrice,
  sparkleOf,
  starsForMerges,
  stepEconomy,
  tripSeconds,
  upgradePrice,
  type Boosts,
  type Crew,
  type Route,
} from "./economy";
import { addGem, createPit, dropGem, isPitFull, splashPit, stepPit, type Pit, type PitEvent, type PitGem } from "./gem-pit";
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
import { exportSave, importSave, loadSave, writeSave, type SaveData } from "./save";
import { SKINS, findSkin, unlockSkin, wearSkin } from "./skins";
import {
  BOSS_DEPTH,
  CRABBY,
  LENT_BALLOONS,
  PARTS_PER_BALLOON,
  balloonBoost,
  balloonColor,
  balloonStars,
  canMergeTriple,
  craftBalloons,
  crabbyPumps,
  findMonsterKind,
  findTriples,
  mergeTriple,
  pickMonsterKinds,
  releaseTriple,
  rollSpy,
  type BalloonItem,
  type Triple,
} from "./monsters";

type Scene = "garden" | "shop" | "dig" | "balloons" | "book";
type ShopTab = "friends" | "stars" | "roads";

interface Resident {
  id: number;
  kind: CreatureKind;
  level: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: 1 | -1;
  hop: number;
  wait: number;
  happyFor: number;
  // Secretly one of Crabby Red Belly's spies. Shown only by sunglasses.
  spy: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  kind: "heart" | "sparkle" | "confetti" | "drop";
  color: string;
  size: number;
}

interface FlyingBalloon {
  item: BalloonItem;
  spot: BalloonSpot;
  t: number;
}

// A grown gem on its way from the valley's gem plant down the chute.
interface FlyingGem {
  level: number;
  t: number;
}

interface Drag {
  resident: Resident;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

interface Decor {
  x: number;
  y: number;
  color: string;
  size: number;
}

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Point {
  x: number;
  y: number;
}

export interface FairyGardenHandle {
  destroy(): void;
}

const W = 360;
const H = 600;
const PIT_BOX = { x: 22, y: 335, w: 316, h: 240 };
const MINE = { x: 180, y: 98 };
const PLANT = { x: 78, y: 186 };
const CHUTE_TOP = { x: 92, y: 300 };
const CHUTE_BOTTOM = { x: 120, y: 336 };
// Where friends of each town walk around (their feet).
const TOWN_WALK: Record<BalloonSpot, Area> = {
  mountain: { left: 26, right: 334, top: 88, bottom: 114 },
  emerald: { left: 28, right: 128, top: 214, bottom: 306 },
  muddy: { left: 232, right: 332, top: 214, bottom: 306 },
};
const TOWN_PANELS: Record<"emerald" | "muddy", Area> = {
  emerald: { left: 6, right: 150, top: 136, bottom: 318 },
  muddy: { left: 210, right: 354, top: 136, bottom: 318 },
};
// Each road runs from its town to Emerald Valley, as a curve.
const ROAD_PATHS: Record<Route, [Point, Point, Point]> = {
  mountain: [{ x: 180, y: 122 }, { x: 182, y: 186 }, { x: 146, y: 210 }],
  meadows: [{ x: 214, y: 262 }, { x: 180, y: 284 }, { x: 146, y: 262 }],
};
const ROAD_TOWN: Record<Route, BalloonSpot> = { mountain: "mountain", meadows: "muddy" };
const BALLOON_POSTS: Record<BalloonSpot, Point> = {
  mountain: { x: 330, y: 70 },
  emerald: { x: 20, y: 172 },
  muddy: { x: 340, y: 172 },
};
const TIE_PANELS: Record<BalloonSpot, { y: number; h: number }> = {
  mountain: { y: 46, h: 140 },
  emerald: { y: 196, h: 140 },
  muddy: { y: 346, h: 140 },
};
const STALLS: Record<BalloonSpot, number> = { emerald: 64, muddy: 180, mountain: 296 };
const DIG_TOP = 96;
const CELL = W / DIG_COLS;
const CHUTE_SECONDS = 0.9;
const PAVE_SECONDS = 2.6;
const MAX_BASKET = 40;

const TIPS: Record<string, string> = {
  garden:
    "Welcome to Fairy Garden Automation: three towns joined by roads. Emerald Valley grows gems, and the gem chute drops them in the pool. Three of one color that touch merge into the next color!",
  shop: "Spend gems in the shop. Each gem is worth sparkle: Pink 1, Peach 3, Lemon 9 and so on. You pay with your smallest gems first and get change back.",
  dig: "Dig with the arrows. Face a critter and press Pump to blow a latex balloon up around it. When the balloon is full, it floats away with the critter inside!",
  balloons:
    "Click a town to tie a balloon there. Every 3 balloons in a town let you recruit friends one level higher there in the shop, up to level 3.",
  merge:
    "Two friends of the same kind and level can merge! Drag one friend onto the other to make one friend a level higher.",
  splash:
    "Click Splash to jump in the gem pool with your friends and mix the gems up. It uses stamina, which comes back over time.",
  stars:
    "You earned a wish star! You get one for every 10 gem merges, each new gem color and three Rainbow gems. Spend them in the Shop on town abilities, or in the Friend book on skins.",
  carts:
    "A cart reached Emerald Valley! Water makes gems grow twice as fast, and each casting kit makes a gem one color higher. Dig in the mine for metal so the dwarfs can pave the roads.",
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

function curvePoint(path: [Point, Point, Point], t: number): Point {
  const [a, b, c] = path;
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
}

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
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
  puddles: Decor[] = [];

  dig: DigState | null = null;
  digDir: Dir | null = null;
  digStartBasket = 0;

  flying: FlyingBalloon[] = [];
  flyingGems: FlyingGem[] = [];
  chuteTimer = 0;
  paving: { route: Route; t: number } | null = null;
  offers: Record<BalloonSpot, string> = { mountain: "bearcub", emerald: "bunny", muddy: "piglet" };
  shopTab: ShopTab = "friends";
  bookPick: string | null = null;
  hudTimer = 0;

  stamina = STAMINA_MAX;
  shownStamina = -1;
  splashT = 0;
  splashers: Resident[] = [];
  muddyTimer = 50;
  drag: Drag | null = null;
  pendingTips: string[] = [];
  minuteTimer = 0;
  awayNote = "";
  saveEl: HTMLDetailsElement;
  saveStatus: HTMLSpanElement;
  saveBox: HTMLTextAreaElement;
  fileInput: HTMLInputElement;

  onKeyDown: (event: KeyboardEvent) => void;
  onKeyUp: (event: KeyboardEvent) => void;
  onResize: () => void;
  onLeave: () => void;

  constructor(host: HTMLElement) {
    this.host = host;
    this.save = loadSave();

    this.root = el("div", "fga");
    this.hud = el("div", "fga-hud");
    const stage = el("div", "fga-stage");
    this.canvas = el("canvas", "fga-canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Fairy Garden Automation play area");
    this.toastEl = el("div", "fga-toast");
    this.toastEl.setAttribute("role", "status");
    this.toastEl.setAttribute("aria-live", "polite");
    this.toastEl.textContent = "Welcome to Fairy Garden Automation!";
    this.bar = el("div", "fga-bar");
    stage.append(this.canvas);
    this.saveEl = el("details", "fga-saves");
    this.saveStatus = el("span", "fga-saves__status");
    this.saveBox = el("textarea", "fga-saves__box");
    this.fileInput = el("input", "fga-saves__file");
    this.root.append(this.hud, this.toastEl, stage, this.bar, this.saveEl);
    host.append(this.root);

    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    this.ctx = ctx;

    this.pit = createPit(PIT_BOX.w, PIT_BOX.h);

    let seed = 7;
    const seeded = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const flowerColors = ["#ff9ecf", "#ffd84a", "#b79cff", "#ffffff", "#7cc8ff"];
    for (let i = 0; i < 26; i += 1) {
      const inValley = i % 2 === 0;
      this.flowers.push({
        x: inValley ? 16 + seeded() * 124 : 152 + seeded() * 56,
        y: inValley ? 200 + seeded() * 110 : 150 + seeded() * 160,
        color: flowerColors[i % flowerColors.length] ?? "#ffffff",
        size: 2.5 + seeded() * 2.5,
      });
    }
    for (let i = 0; i < 5; i += 1) {
      this.puddles.push({ x: 236 + seeded() * 96, y: 200 + seeded() * 104, color: "#9a7048", size: 9 + seeded() * 9 });
    }

    this.loadState();

    this.onKeyDown = (event) => this.handleKey(event, true);
    this.onKeyUp = (event) => this.handleKey(event, false);
    this.onResize = () => this.resize();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    // Save when the page is hidden or closed, like closing a tab or switching apps.
    this.onLeave = () => this.persist();
    window.addEventListener("pagehide", this.onLeave);
    document.addEventListener("visibilitychange", this.onVisibility);
    const toCanvas = (event: PointerEvent): { x: number; y: number } | null => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: ((event.clientX - rect.left) / rect.width) * W,
        y: ((event.clientY - rect.top) / rect.height) * H,
      };
    };
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.wakeAudio();
      const point = toCanvas(event);
      if (!point) return;
      if (this.scene === "garden" && this.startDrag(point.x, point.y, event.pointerId)) {
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch {
          // Some browsers refuse capture; dragging still works inside the canvas.
        }
        return;
      }
      this.handleTap(point.x, point.y);
    });
    this.canvas.addEventListener("pointermove", (event) => {
      const point = toCanvas(event);
      if (point) this.moveDrag(point.x, point.y, event.pointerId);
    });
    const finish = (event: PointerEvent): void => {
      const point = toCanvas(event);
      this.endDrag(point?.x ?? -1, point?.y ?? -1, event.pointerId, event.type === "pointercancel");
    };
    this.canvas.addEventListener("pointerup", finish);
    this.canvas.addEventListener("pointercancel", finish);

    this.buildSavePanel();

    this.resize();
    this.setScene("garden");
    if (this.awayNote) {
      this.toast(this.awayNote, 7);
      this.awayNote = "";
    }
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pagehide", this.onLeave);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.persist();
    void this.audio?.close();
    this.root.remove();
  }

  // ---------- setup helpers ----------

  onVisibility = (): void => {
    if (document.visibilityState === "hidden") this.persist();
  };

  // Set up the garden from this.save (at start, and after loading a save),
  // and catch up on what the towns did while the game was closed.
  loadState(): void {
    this.pit.gems = [];
    this.pit.wishStars = this.save.wishStars;
    this.pit.splash = 0;
    for (const gem of this.save.pit) {
      addGem(this.pit, gem.level, gem.x, gem.y).age = 2;
    }
    this.residents = this.save.residents.map((saved) => this.makeResident(saved.id, saved.kind, saved.level, saved.spy === true));
    const away = this.save.savedAt > 0 ? (Date.now() - this.save.savedAt) / 1000 : 0;
    this.stamina = regainStamina(this.save.stamina, away);
    this.awayNote = "";
    if (away >= 30) {
      const result = catchUp(this.save.economy, this.crew(), this.boosts(), away, this.trayRoom());
      for (const level of result.grown) this.addToTray(level);
      const parts: string[] = [];
      if (result.grown.length > 0) parts.push(`${plural(result.grown.length, "gem")} grew`);
      const stock: string[] = [];
      if (result.water > 0) stock.push(`${plural(Math.floor(this.save.economy.water), "bucket")} of water`);
      if (result.kits > 0) stock.push(`${plural(Math.floor(this.save.economy.kits), "casting kit")}`);
      if (stock.length > 0) parts.push(`the carts left ${listNames(stock)} in the valley`);
      if (parts.length > 0) {
        const minutes = Math.max(1, Math.round(result.seconds / 60));
        this.awayNote = `While you were away (${plural(minutes, "minute")}): ${listNames(parts)}.`;
      }
    }
    this.selectedGem = this.firstGemLevel() ?? 0;
    for (const spot of BALLOON_SPOTS) this.rollOffer(spot);
    this.dig = null;
    this.drag = null;
    this.splashT = 0;
    this.flyingGems = [];
    this.paving = null;
    this.bookPick = null;
  }

  makeResident(id: number, kindId: string, level = 1, spy = false): Resident {
    const kind = findCreatureKind(kindId);
    const area = TOWN_WALK[kind.home];
    const x = randomBetween(area.left, area.right);
    const y = randomBetween(area.top, area.bottom);
    return {
      id,
      kind,
      level,
      x,
      y,
      tx: x,
      ty: y,
      facing: Math.random() < 0.5 ? 1 : -1,
      hop: 0,
      wait: randomBetween(0, 2),
      happyFor: 0,
      spy,
    };
  }

  resize(): void {
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
  }

  townFriends(home: BalloonSpot): Resident[] {
    return this.residents.filter((resident) => resident.kind.home === home);
  }

  crew(): Crew {
    const friends = this.leveled();
    return {
      emerald: levelsFrom(friends, "emerald"),
      muddy: levelsFrom(friends, "muddy"),
      mountain: levelsFrom(friends, "mountain"),
    };
  }

  leveled(): { home: BalloonSpot; level: number }[] {
    return this.residents.map((resident) => ({ home: resident.kind.home, level: resident.level }));
  }

  boosts(): Boosts {
    return {
      emerald: rankBoost(this.save.ranks.emerald) * balloonBoost(this.save.tied.emerald),
      muddy: rankBoost(this.save.ranks.muddy) * balloonBoost(this.save.tied.muddy),
      mountain: rankBoost(this.save.ranks.mountain) * balloonBoost(this.save.tied.mountain),
      twinGems: this.save.specials.includes("emerald"),
      roadCrew: this.save.specials.includes("mountain"),
    };
  }

  splashCost(): number {
    return this.save.specials.includes("muddy") ? SPLASH_COST - 1 : SPLASH_COST;
  }

  wearing(kind: CreatureKind): CreatureKind {
    return wearSkin(kind, this.save.wearing[kind.id]);
  }

  firstGemLevel(): number | undefined {
    const index = this.save.gemsToPlace.findIndex((count) => count > 0);
    return index >= 0 ? index : undefined;
  }

  totalGemsToPlace(): number {
    return this.save.gemsToPlace.reduce((sum, count) => sum + count, 0);
  }

  trayRoom(): number {
    return Math.max(0, TRAY_MAX - this.totalGemsToPlace());
  }

  addToTray(level: number): void {
    this.save.gemsToPlace[level] = (this.save.gemsToPlace[level] ?? 0) + 1;
  }

  // Every gem you have, in the tray and settled in the pool.
  allGems(): { level: number; gem: PitGem | null }[] {
    const gems: { level: number; gem: PitGem | null }[] = [];
    this.save.gemsToPlace.forEach((count, level) => {
      for (let i = 0; i < count; i += 1) gems.push({ level, gem: null });
    });
    for (const gem of this.pit.gems) {
      if (gem.y > 0) gems.push({ level: gem.level, gem });
    }
    return gems;
  }

  sparkle(): number {
    return sparkleOf(this.allGems().map((item) => item.level));
  }

  persist(): void {
    this.save.pit = this.pit.gems
      .filter((gem) => gem.y > -gem.r)
      .map((gem) => ({ level: gem.level, x: Math.round(gem.x), y: Math.round(gem.y) }));
    this.save.wishStars = this.pit.wishStars;
    this.save.residents = this.residents.map((resident) => ({
      id: resident.id,
      kind: resident.kind.id,
      level: resident.level,
      ...(resident.spy ? { spy: true } : {}),
    }));
    this.save.stamina = Math.round(this.stamina * 100) / 100;
    this.save.savedAt = Date.now();
    writeSave(this.save);
    this.dirty = false;
    this.saveTimer = 0;
    this.minuteTimer = 0;
    if (this.saveStatus) {
      const time = new Date(this.save.savedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      this.saveStatus.textContent = `Saved in this browser at ${time}.`;
    }
  }

  showTipOnce(key: string): void {
    if (this.save.tips.includes(key)) return;
    const tip = TIPS[key];
    if (!tip) return;
    this.save.tips.push(key);
    this.dirty = true;
    this.toast(tip, 7);
  }

  // A tip that waits until the current message has had its turn.
  queueTip(key: string): void {
    if (this.save.tips.includes(key) || this.pendingTips.includes(key)) return;
    this.pendingTips.push(key);
  }

  toast(message: string, seconds = 3.2): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add("fga-toast--show");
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
      const speed = kind === "confetti" || kind === "drop" ? randomBetween(80, 220) : randomBetween(20, 70);
      const life = kind === "confetti" || kind === "drop" ? randomBetween(0.8, 1.4) : randomBetween(0.6, 1.1);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: kind === "drop" ? -Math.abs(Math.sin(angle) * speed) - 120 : Math.sin(angle) * speed - (kind === "heart" ? 40 : 0),
        life,
        max: life,
        kind,
        color: kind === "confetti" ? (RAINBOW_STOPS[i % RAINBOW_STOPS.length] ?? color) : color,
        size: kind === "heart" ? randomBetween(5, 8) : randomBetween(3, 6),
      });
    }
  }

  // ---------- saving ----------

  // A save panel like Cookie Clicker's: it saves by itself in this browser,
  // and you can also copy a save code, paste one back, or use a save file.
  buildSavePanel(): void {
    const summary = el("summary", "fga-saves__summary", "Saves");
    const note = el(
      "p",
      "fga-saves__note",
      "Your garden saves by itself in this browser every few seconds, once a minute and when you leave. To keep it safe or move it to another device, save a copy below.",
    );
    this.saveStatus.textContent = this.save.savedAt > 0 ? "Loaded your saved garden." : "Not saved yet.";
    this.saveBox.rows = 3;
    this.saveBox.spellcheck = false;
    this.saveBox.placeholder = "Your save code shows here. Paste a save code here to load it.";
    this.saveBox.setAttribute("aria-label", "Save code");
    this.fileInput.type = "file";
    this.fileInput.accept = ".txt,.json,text/plain,application/json";
    this.fileInput.hidden = true;
    this.fileInput.addEventListener("change", () => {
      const file = this.fileInput.files?.[0];
      this.fileInput.value = "";
      if (!file) return;
      file.text().then(
        (text) => this.loadFromText(text, `the file ${file.name}`),
        () => this.toast("I couldn't read that file."),
      );
    });

    const row1 = el("div", "fga-row");
    row1.append(
      this.button("Save now", () => {
        this.persist();
        this.toast("Saved in this browser.");
      }, "fga-button fga-button--small"),
      this.button("Save to file", () => this.downloadSave(), "fga-button fga-button--small"),
      this.button("Load from file", () => this.fileInput.click(), "fga-button fga-button--small"),
    );
    const row2 = el("div", "fga-row");
    row2.append(
      this.button("Show save code", () => this.showSaveCode(), "fga-button fga-button--small"),
      this.button("Copy code", () => this.copySaveCode(), "fga-button fga-button--small"),
      this.button("Load pasted code", () => this.loadFromText(this.saveBox.value, "the pasted code"), "fga-button fga-button--small"),
    );
    this.saveEl.append(summary, note, row1, this.saveBox, row2, this.saveStatus, this.fileInput);
  }

  showSaveCode(): void {
    this.persist();
    this.saveBox.value = exportSave(this.save);
    this.saveBox.focus();
    this.saveBox.select();
  }

  copySaveCode(): void {
    this.showSaveCode();
    const code = this.saveBox.value;
    const done = (): void => this.toast("Save code copied. Paste it somewhere safe, like a note.");
    const fallback = (): void => {
      this.saveBox.select();
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      if (copied) done();
      else this.toast("The save code is selected in the box. Copy it from there.");
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(done, fallback);
    } else {
      fallback();
    }
  }

  downloadSave(): void {
    this.persist();
    try {
      const blob = new Blob([exportSave(this.save)], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const day = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `fairy-garden-automation-save-${day}.txt`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      this.toast("Save file made. If nothing downloaded, use Show save code and copy it instead.", 4);
    } catch {
      this.toast("This page can't make files. Use Show save code and copy it instead.", 4);
    }
  }

  loadFromText(text: string, source: string): void {
    if (text.trim() === "") {
      this.toast("Paste a save code in the box first.");
      return;
    }
    const data = importSave(text);
    if (!data) {
      this.toast(`That doesn't look like a Fairy Garden Automation save, so your garden is unchanged.`, 4);
      return;
    }
    // Keep the garden you had, just in case, then switch to the loaded one.
    try {
      globalThis.localStorage?.setItem("truthasap.fairy-garden-automation.backup", JSON.stringify(this.save));
    } catch {
      // A backup is a bonus; carry on without it.
    }
    this.save = data;
    this.loadState();
    this.persist();
    this.setScene("garden");
    this.toast(`Loaded your garden from ${source}!`, 4);
  }

  // ---------- scenes and buttons ----------

  setScene(scene: Scene): void {
    this.scene = scene;
    this.digDir = null;
    this.drag = null;
    if (scene === "garden" && this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
    if (scene === "garden" || scene === "shop" || scene === "dig" || scene === "balloons") {
      this.showTipOnce(scene);
    }
  }

  button(label: string, onClick: () => void, className = "fga-button"): HTMLButtonElement {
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
    const stats = el("div", "fga-stats");
    const stat = (label: string, value: string, note?: string): HTMLSpanElement => {
      const node = el("span", "fga-stat");
      node.append(el("span", "fga-stat__label", label), el("strong", "", value));
      if (note) node.append(el("span", "fga-stat__note", note));
      return node;
    };
    const toNext = mergesToNextStar(this.save.gemMerges);
    stats.append(
      stat("Wish stars", String(this.pit.wishStars), `next in ${plural(toNext, "merge")}`),
      stat("Sparkle", String(this.sparkle())),
      stat("Stamina", `${Math.floor(this.stamina)}/${STAMINA_MAX}`),
      stat("Merges", String(this.save.gemMerges + this.save.friendMerges)),
      stat("Water", String(Math.ceil(this.save.economy.water))),
      stat("Casting kits", String(Math.floor(this.save.economy.kits))),
      stat("Metal bits", String(this.save.metal)),
    );
    this.shownStamina = Math.floor(this.stamina);
    const sound = this.button(this.save.sound ? "Sound on" : "Sound off", () => {
      this.save.sound = !this.save.sound;
      this.dirty = true;
      if (this.save.sound) this.wakeAudio();
      this.renderHud();
    }, "fga-button fga-button--small");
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
      case "shop":
        this.renderShopBar();
        break;
      case "dig":
        this.renderDigBar();
        break;
      case "balloons": {
        const triples = findTriples(this.save.basket);
        if (triples.length > 0) {
          const box = el("div", "fga-shop");
          box.append(el("p", "fga-shop__head", "Three of a kind: merge or release?"));
          box.append(el("p", "fga-shop__note", "Merge makes one stronger critter, and its balloon boosts a town more. Release sends them home, and more of them turn up in the mine."));
          for (const triple of triples) {
            const name = findMonsterKind(triple.kind).name;
            const line = el("div", "fga-row");
            line.append(el("span", "fga-hint", `3 × ★${triple.level} ${name}`));
            if (canMergeTriple(triple)) {
              line.append(this.button(`Merge into ★${triple.level + 1}`, () => this.mergeBalloons(triple), "fga-button fga-button--small fga-button--buy"));
            }
            line.append(this.button("Release", () => this.releaseBalloons(triple), "fga-button fga-button--small"));
            box.append(line);
          }
          this.bar.append(box);
        }
        const row = el("div", "fga-row");
        for (const spot of BALLOON_SPOTS) {
          row.append(this.button(`Tie to ${REGION_NAMES[spot]}`, () => this.tieBalloon(spot)));
        }
        row.append(this.button("Done", () => this.setScene("garden"), "fga-button fga-button--primary"));
        this.bar.append(row);
        break;
      }
      case "book":
        this.renderBookBar();
        break;
    }
  }

  renderGardenBar(): void {
    const chips = el("div", "fga-chips");
    chips.setAttribute("aria-label", "Gem tray: gems waiting for the chute");
    const chute = this.button(
      this.save.autoDrop ? "Gem chute: on" : "Gem chute: off",
      () => {
        this.save.autoDrop = !this.save.autoDrop;
        this.dirty = true;
        this.toast(
          this.save.autoDrop
            ? "The gem chute drops new gems in the pool by itself."
            : "Gem chute off. Pick a gem and click the pool to drop it where you like.",
        );
        this.renderBar();
      },
      `fga-chip fga-chip--chute${this.save.autoDrop ? " fga-chip--selected" : ""}`,
    );
    chute.setAttribute("aria-pressed", String(this.save.autoDrop));
    chips.append(chute);
    let any = false;
    GEM_LADDER.forEach((color, level) => {
      const count = this.save.gemsToPlace[level] ?? 0;
      if (count <= 0) return;
      any = true;
      const selected = !this.save.autoDrop && this.selectedGem === level;
      const chip = this.button("", () => {
        this.selectedGem = level;
        this.renderBar();
      }, `fga-chip${selected ? " fga-chip--selected" : ""}`);
      const dot = el("span", "fga-dot");
      dot.style.background =
        level >= TOP_GEM
          ? `conic-gradient(${RAINBOW_STOPS.join(", ")}, ${RAINBOW_STOPS[0] ?? "#fff"})`
          : `radial-gradient(circle at 35% 30%, ${color.light}, ${color.fill} 60%, ${shade(color.fill, -0.3)})`;
      chip.append(dot, el("span", "", `${color.name} ×${count}`));
      chip.setAttribute("aria-pressed", String(selected));
      chips.append(chip);
    });
    if (!any) {
      chips.append(el("span", "fga-hint", "New gems grow in Emerald Valley and wait here for the chute."));
    }
    const row = el("div", "fga-row");
    const cost = this.splashCost();
    const splash = this.button(
      `Splash! (${cost} stamina)`,
      () => this.doSplash(),
      `fga-button fga-button--splash${this.stamina >= cost ? "" : " fga-button--waiting"}`,
    );
    splash.setAttribute("aria-label", `Splash in the gem pool with your friends. Uses ${cost} stamina.`);
    row.append(
      this.button("Shop", () => this.setScene("shop"), "fga-button fga-button--primary"),
      splash,
      this.button("Dig in the mine", () => this.enterDig()),
      this.button("Friend book", () => this.setScene("book")),
    );
    if (this.save.basket.length > 0) {
      row.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
    }
    const keys = el("p", "fga-keys");
    keys.innerHTML =
      "Keys: <kbd>P</kbd> shop · <kbd>S</kbd> splash · <kbd>M</kbd> mine · <kbd>B</kbd> book · <kbd>T</kbd> tie balloons · <kbd>C</kbd> gem chute · <kbd>Esc</kbd> back";
    this.bar.append(chips, row, keys);
  }

  renderShopBar(): void {
    const tabs = el("div", "fga-row fga-tabs");
    const tab = (id: ShopTab, label: string): HTMLButtonElement => {
      const node = this.button(label, () => {
        this.shopTab = id;
        this.renderBar();
      }, `fga-button fga-button--small fga-tab${this.shopTab === id ? " fga-tab--on" : ""}`);
      node.setAttribute("aria-pressed", String(this.shopTab === id));
      return node;
    };
    tabs.append(
      tab("friends", "Friends"),
      tab("stars", "Wish stars"),
      tab("roads", "Roads"),
      this.button("Back to the garden", () => this.setScene("garden"), "fga-button fga-button--small fga-button--primary"),
    );
    const list = el("div", "fga-shop");
    const head = (text: string): void => {
      list.append(el("p", "fga-shop__head", text));
    };
    const note = (text: string): void => {
      list.append(el("p", "fga-shop__note", text));
    };
    const buy = (label: string, ready: boolean, onClick: () => void, aria?: string): HTMLButtonElement => {
      const node = this.button(label, onClick, `fga-button fga-button--small${ready ? " fga-button--buy" : " fga-button--waiting"}`);
      if (aria) node.setAttribute("aria-label", aria);
      return node;
    };
    const sparkle = this.sparkle();

    if (this.shopTab === "friends") {
      note(`You have ${sparkle} sparkle in gems. Pink is worth 1, Peach 3, Lemon 9, Mint 27.`);
      for (const spot of BALLOON_SPOTS) {
        const kind = findCreatureKind(this.offers[spot]);
        const here = this.townFriends(spot).length;
        const cap = recruitLevelCap(this.save.tied[spot].length);
        const balloons = this.save.tied[spot].length;
        const nextAt = cap < 3 ? ` (${3 - (balloons % 3)} more for ★${cap + 1})` : "";
        head(`${REGION_NAMES[spot]}: ${here}/${TOWN_ROOM} friends · ${plural(balloons, "balloon")}${nextAt}`);
        const row = el("div", "fga-row");
        for (let level = 1; level <= cap; level += 1) {
          const price = recruitPrice(level, this.residents.length);
          const ready = here < TOWN_ROOM && sparkle >= price;
          row.append(
            buy(`${level === 1 ? `Recruit ${kind.name} ` : ""}★${level} · ${price} ✨`, ready, () => this.recruit(spot, level),
              `Recruit a level ${level} ${kind.name} for ${price} sparkle`),
          );
        }
        list.append(row);
      }
      head("Level up a friend");
      const groups = new Map<string, { kind: CreatureKind; level: number; count: number }>();
      for (const resident of this.residents) {
        if (resident.level >= MAX_FRIEND_LEVEL) continue;
        const key = `${resident.kind.id}:${resident.level}`;
        const group = groups.get(key);
        if (group) group.count += 1;
        else groups.set(key, { kind: resident.kind, level: resident.level, count: 1 });
      }
      if (groups.size === 0) note("Everyone is at the top level!");
      const row = el("div", "fga-row");
      [...groups.values()]
        .sort((a, b) => a.kind.home.localeCompare(b.kind.home) || a.kind.name.localeCompare(b.kind.name) || a.level - b.level)
        .forEach((group) => {
          const price = upgradePrice(group.level);
          const many = group.count > 1 ? ` (${group.count})` : "";
          row.append(
            buy(`${group.kind.name}${many} ★${group.level}→★${group.level + 1} · ${price} ✨`, sparkle >= price,
              () => this.upgrade(group.kind.id, group.level),
              `Level up a level ${group.level} ${group.kind.name} for ${price} sparkle`),
          );
        });
      list.append(row);
      note("Two friends of the same kind and level can also merge for free: drag one onto the other in the garden.");
    } else if (this.shopTab === "stars") {
      note(`You have ${plural(this.pit.wishStars, "wish star")}. Each makes a town's ability stronger. Skins are in the Friend book.`);
      for (const spot of BALLOON_SPOTS) {
        const rank = clampRank(this.save.ranks[spot]);
        head(`${ABILITY_NAMES[spot]} · rank ${rank}/${MAX_RANK}: ${REGION_NAMES[spot]} friends ${ABILITY_TEXT[spot]}.`);
        const row = el("div", "fga-row");
        const cost = nextRankCost(rank);
        if (cost === null) {
          row.append(el("span", "fga-hint", "Top rank!"));
        } else {
          row.append(buy(`Rank ${rank + 1} (×${rankBoost(rank + 1)}) · ${cost} ⭐`, this.pit.wishStars >= cost, () => this.buyRank(spot)));
        }
        const special = SPECIALS[spot];
        if (this.save.specials.includes(spot)) {
          row.append(el("span", "fga-hint", `✓ ${special.name}: ${special.text}`));
        } else {
          row.append(
            buy(`Unlock ${special.name} · ${SPECIAL_COST} ⭐`, this.pit.wishStars >= SPECIAL_COST, () => this.buySpecial(spot),
              `Unlock ${special.name}: ${special.text}. Costs ${SPECIAL_COST} wish stars.`),
          );
          list.append(row);
          note(`${special.name}: ${special.text}.`);
          continue;
        }
        list.append(row);
      }
    } else {
      note(`You have ${plural(this.save.metal, "metal bit")}. Dwarfs pave a road with them so carts go faster. Dig in the mine for more.`);
      for (const route of ROUTES) {
        const level = this.save.economy.roads[route];
        const seconds = Math.round(tripSeconds(level, this.boosts().roadCrew));
        const what = route === "meadows" ? "Muddy Meadows road (water)" : "Mountain road (casting kits)";
        head(`${what}: ${ROAD_NAMES[level] ?? ""}, ${seconds} seconds a trip`);
        const row = el("div", "fga-row");
        const cost = nextRoadCost(level);
        if (cost === null) {
          row.append(el("span", "fga-hint", "Paved in gold. As fast as it gets!"));
        } else {
          row.append(buy(`Pave to ${ROAD_NAMES[level + 1] ?? ""} · ${cost} metal`, this.save.metal >= cost, () => this.paveRoad(route)));
        }
        list.append(row);
      }
      if (this.residents.every((resident) => resident.kind.home !== "muddy")) {
        note("Recruit a Muddy Meadows friend to start the water cart.");
      }
      if (this.residents.every((resident) => resident.kind.home !== "mountain")) {
        note("Recruit a Dwarf Metal Mountain friend to start the casting kit cart.");
      }
    }
    this.bar.append(tabs, list);
  }

  renderBookBar(): void {
    const row = el("div", "fga-row");
    const kind = this.bookPick ? findCreatureKind(this.bookPick) : null;
    if (kind && this.save.found.includes(kind.id)) {
      const owned = this.save.skins[kind.id] ?? [];
      const worn = findSkin(this.save.wearing[kind.id]).id;
      const box = el("div", "fga-shop");
      box.append(el("p", "fga-shop__head", `${kind.name} skins · you have ${plural(this.pit.wishStars, "wish star")}`));
      for (const skin of SKINS) {
        const have = skin.cost === 0 || owned.includes(skin.id);
        if (have) {
          const node = this.button(worn === skin.id ? `Wearing ${skin.name}` : `Wear ${skin.name}`, () => this.wearSkinFor(kind.id, skin.id),
            `fga-button fga-button--small${worn === skin.id ? " fga-tab--on" : ""}`);
          node.setAttribute("aria-pressed", String(worn === skin.id));
          row.append(node);
        } else {
          row.append(
            this.button(`${skin.name} · ${skin.cost} ⭐`, () => this.buySkin(kind.id, skin.id),
              `fga-button fga-button--small${this.pit.wishStars >= skin.cost ? " fga-button--buy" : " fga-button--waiting"}`),
          );
        }
      }
      box.append(row);
      const back = el("div", "fga-row");
      back.append(this.button("Back to the garden", () => this.setScene("garden"), "fga-button fga-button--primary"));
      this.bar.append(box, back);
      return;
    }
    row.append(
      el("span", "fga-hint", "Click a friend you have found to pick a skin."),
      this.button("Back to the garden", () => this.setScene("garden"), "fga-button fga-button--primary"),
    );
    this.bar.append(row);
  }

  renderDigBar(): void {
    const dig = this.dig;
    if (!dig) return;
    if (dig.phase !== "play") {
      const row = el("div", "fga-row");
      if (dig.phase === "cleared") {
        row.append(this.button("Dig deeper", () => this.nextDigLevel(), "fga-button fga-button--primary"));
      } else {
        row.append(this.button("Try again", () => this.enterDig(), "fga-button fga-button--primary"));
      }
      if (this.save.basket.length > 0) {
        row.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
      }
      row.append(this.button("Back to the garden", () => this.setScene("garden")));
      this.bar.append(row);
      return;
    }
    const controls = el("div", "fga-dig-controls");
    const pad = el("div", "fga-pad");
    const arrows: [Dir, string, string][] = [
      ["up", "▲", "Dig up"],
      ["left", "◀", "Dig left"],
      ["right", "▶", "Dig right"],
      ["down", "▼", "Dig down"],
    ];
    for (const [dir, symbol, label] of arrows) {
      const key = el("button", `fga-pad__key fga-pad__key--${dir}`, symbol);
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
    const pump = el("button", "fga-pump", "Pump!");
    pump.type = "button";
    pump.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.wakeAudio();
      this.doPump();
    });
    const side = el("div", "fga-dig-side");
    side.append(pump, this.button("Leave the mine", () => this.setScene("garden"), "fga-button fga-button--small"));
    controls.append(pad, side);
    this.bar.append(controls);
  }

  handleKey(event: KeyboardEvent, down: boolean): void {
    if (!this.root.isConnected) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
      return;
    }
    if (down && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "Escape" && this.scene !== "garden") {
        event.preventDefault();
        this.setScene("garden");
        return;
      }
      if (this.scene !== "dig") {
        // Computer keys: one letter for each place, so you can play without the mouse.
        const action: Record<string, () => void> = {
          p: () => this.setScene(this.scene === "shop" ? "garden" : "shop"),
          b: () => this.setScene(this.scene === "book" ? "garden" : "book"),
          t: () => this.setScene(this.scene === "balloons" ? "garden" : "balloons"),
          m: () => this.enterDig(),
          s: () => {
            if (this.scene === "garden") this.doSplash();
          },
          c: () => {
            this.save.autoDrop = !this.save.autoDrop;
            this.dirty = true;
            this.toast(this.save.autoDrop ? "Gem chute on: new gems drop in the pool by themselves." : "Gem chute off: click the pool to drop gems where you like.");
            this.renderBar();
          },
        };
        const run = action[event.key.toLowerCase()];
        if (run) {
          event.preventDefault();
          run();
          return;
        }
      }
    }
    if (this.scene !== "dig") return;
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
      case "balloons":
        for (const spot of BALLOON_SPOTS) {
          const panel = TIE_PANELS[spot];
          if (y >= panel.y && y <= panel.y + panel.h) {
            this.tieBalloon(spot);
            return;
          }
        }
        break;
      case "book": {
        const kind = this.bookCardAt(x, y);
        if (kind) {
          if (this.save.found.includes(kind.id)) {
            this.bookPick = kind.id;
            this.chime(880, 0.12, "triangle");
          } else {
            const where = `the ${REGION_NAMES[kind.home]} stall in the shop`;
            this.toast(kind.unlockGem > this.save.bestGem
              ? `Make a ${gemColor(kind.unlockGem).name} gem, then look for this friend at ${where}.`
              : `Look for this friend at ${where}.`);
          }
          this.renderBar();
        }
        break;
      }
      default:
        break;
    }
  }

  tapGarden(x: number, y: number): void {
    const petted = this.friendAt(x, y);
    if (petted) {
      this.petResident(petted);
      return;
    }
    if (dist(x, y, MINE.x, MINE.y) < 26) {
      this.enterDig();
      return;
    }
    if (x >= PIT_BOX.x - 10 && x <= PIT_BOX.x + PIT_BOX.w + 10 && y >= PIT_BOX.y - 30) {
      if (this.save.autoDrop) {
        this.toast("The gem chute is dropping gems by itself. Turn it off below the game to drop gems where you like.");
        return;
      }
      this.dropSelectedGem(x - PIT_BOX.x);
    }
  }

  petResident(resident: Resident): void {
    resident.hop = 0.001;
    resident.happyFor = 1.4;
    resident.wait = 1.5;
    this.burst(resident.x, resident.y - 34, "heart", "#ff6fa8", 4);
    this.chime(660 + Math.random() * 200, 0.15, "triangle");
  }

  friendAt(x: number, y: number, except?: Resident): Resident | undefined {
    return [...this.residents]
      .sort((a, b) => b.y - a.y)
      .find((resident) => resident !== except && dist(x, y, resident.x, resident.y - 18) < 24);
  }

  // Pressing on a friend starts a drag. Letting go without moving pets them.
  startDrag(x: number, y: number, pointerId: number): boolean {
    const resident = this.friendAt(x, y);
    if (!resident) return false;
    this.drag = { resident, pointerId, startX: x, startY: y, moved: false };
    return true;
  }

  moveDrag(x: number, y: number, pointerId: number): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== pointerId) return;
    if (!drag.moved && dist(x, y, drag.startX, drag.startY) < 8) return;
    drag.moved = true;
    const resident = drag.resident;
    resident.x = Math.max(12, Math.min(W - 12, x));
    resident.y = Math.max(50, Math.min(PIT_BOX.y + 40, y + 18));
    resident.tx = resident.x;
    resident.ty = resident.y;
    resident.wait = 1;
  }

  endDrag(x: number, y: number, pointerId: number, cancelled: boolean): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== pointerId) return;
    this.drag = null;
    const resident = drag.resident;
    if (!drag.moved) {
      if (!cancelled) this.petResident(resident);
      return;
    }
    const target = cancelled ? undefined : this.friendAt(x, y, resident);
    if (target && this.canMerge(resident, target)) {
      this.mergeFriends(resident, target);
      return;
    }
    if (target && target.kind.id === resident.kind.id && target.level !== resident.level) {
      this.toast(`Only friends at the same level can merge. This ${resident.kind.name} is level ${resident.level} and that one is level ${target.level}.`, 4);
    } else if (target && target.kind.id === resident.kind.id) {
      this.toast(`These ${resident.kind.name}s are already at the top level.`);
    } else if (target) {
      this.toast(`Only two of the same friend can merge. Try dropping the ${resident.kind.name} on another ${resident.kind.name}.`, 4);
    }
    // Everyone walks back home to their own town.
    const home = TOWN_WALK[resident.kind.home];
    resident.tx = randomBetween(home.left, home.right);
    resident.ty = randomBetween(home.top, home.bottom);
    resident.wait = 0;
  }

  canMerge(a: Resident, b: Resident): boolean {
    return canMergeFriends({ id: a.id, kind: a.kind.id, level: a.level }, { id: b.id, kind: b.kind.id, level: b.level });
  }

  hasMergePair(): boolean {
    for (let i = 0; i < this.residents.length; i += 1) {
      for (let j = i + 1; j < this.residents.length; j += 1) {
        const a = this.residents[i];
        const b = this.residents[j];
        if (a && b && this.canMerge(a, b)) return true;
      }
    }
    return false;
  }

  mergeFriends(dragged: Resident, target: Resident): void {
    const from = target.level;
    target.level += 1;
    target.spy = target.spy || dragged.spy;
    target.happyFor = 2.5;
    target.hop = 0.001;
    this.residents = this.residents.filter((resident) => resident !== dragged);
    this.save.friendMerges += 1;
    this.dirty = true;
    this.burst(target.x, target.y - 26, "sparkle", "#fff3a0", 18);
    this.burst(target.x, target.y - 26, "heart", "#ff6fa8", 6);
    this.chime(660, 0.2);
    this.chime(880, 0.25);
    this.chime(1175, 0.35);
    const top = target.level >= MAX_FRIEND_LEVEL ? " That's the top level!" : "";
    this.toast(
      `Two level ${from} ${target.kind.name}s merged into one level ${target.level} ${target.kind.name}! ${ABILITY_NAMES[target.kind.home]}: ${REGION_NAMES[target.kind.home]} friends ${ABILITY_TEXT[target.kind.home]}.${top}`,
      5,
    );
    this.renderHud();
  }

  // Jump in the gem pool with your friends. Muddy Meadows friends splash hardest.
  doSplash(): void {
    if (this.scene !== "garden") return;
    if (this.splashT > 0) return;
    const cost = this.splashCost();
    if (this.stamina < cost) {
      const wait = Math.ceil((cost - this.stamina) * 15);
      this.toast(`You need ${cost} stamina to splash. It comes back over time, about ${wait} more seconds.`, 4);
      return;
    }
    if (this.pit.gems.length === 0) {
      this.toast("The gem pool is empty. Wait for some gems, then splash to mix them up.");
      return;
    }
    this.stamina -= cost;
    const power = splashPower(this.leveled(), this.boosts().muddy);
    splashPit(this.pit, power);
    this.splashT = 1.6;
    this.splashers = [...this.residents]
      .sort((a, b) => Number(b.kind.home === "muddy") - Number(a.kind.home === "muddy") || b.level - a.level)
      .slice(0, 3);
    for (let i = 0; i < 5; i += 1) {
      this.burst(PIT_BOX.x + randomBetween(20, PIT_BOX.w - 20), PIT_BOX.y + randomBetween(60, 200), "drop", "#7cc8ff", 8);
    }
    this.chime(330, 0.2, "triangle");
    this.chime(262, 0.3, "sine");
    const list = listNames(this.splashers.map((resident) => resident.kind.name));
    const who = list ? ` ${list} jumped in with you.` : "";
    this.toast(`Splash!${who} The gems are all mixed up.`, 3.5);
    this.dirty = true;
    this.renderHud();
    this.renderBar();
  }

  // Muddy Meadows friends at level 2 or more (any level with Splash party)
  // sometimes splash on their own.
  updateMuddySplash(dt: number): void {
    const party = this.save.specials.includes("muddy");
    const splashers = this.residents.filter((resident) => resident.kind.home === "muddy" && (party || resident.level >= 2));
    if (splashers.length === 0 || this.scene !== "garden" || this.splashT > 0) return;
    this.muddyTimer -= dt;
    if (this.muddyTimer > 0) return;
    this.muddyTimer = randomBetween(40, 70);
    if (this.pit.gems.length < 3) return;
    const best = splashers.reduce((a, b) => (b.level > a.level ? b : a));
    splashPit(this.pit, 0.4 + 0.2 * best.level);
    this.splashT = 1.2;
    this.splashers = [best];
    this.burst(PIT_BOX.x + PIT_BOX.w / 2, PIT_BOX.y + 120, "drop", "#7cc8ff", 10);
    this.chime(300, 0.2, "triangle");
    this.toast(`${best.kind.name} splashed around in the gem pool!`);
  }

  dropSelectedGem(localX: number): void {
    if (isPitFull(this.pit)) {
      this.toast("The gem pool is full! Spend gems in the shop or make matches of three to make room.");
      return;
    }
    let level = this.selectedGem;
    if ((this.save.gemsToPlace[level] ?? 0) <= 0) {
      const first = this.firstGemLevel();
      if (first === undefined) {
        this.toast("No gems in the tray yet. Emerald Valley friends grow them.");
        return;
      }
      level = first;
      this.selectedGem = first;
    }
    this.dropFromTray(level, localX);
  }

  dropFromTray(level: number, localX: number): void {
    this.save.gemsToPlace[level] = Math.max(0, (this.save.gemsToPlace[level] ?? 1) - 1);
    dropGem(this.pit, level, localX);
    if (this.pit.gems.length >= 8) this.queueTip("splash");
    if (this.scene === "garden") this.chime(520 + level * 60, 0.1, "triangle", 0.04);
    if ((this.save.gemsToPlace[level] ?? 0) <= 0) {
      this.selectedGem = this.firstGemLevel() ?? 0;
    }
    this.dirty = true;
    if (this.scene === "garden") this.renderBar();
  }

  // The gem chute drops the smallest waiting gem over a gem of the same color.
  updateChute(dt: number): void {
    if (!this.save.autoDrop) return;
    this.chuteTimer -= dt;
    if (this.chuteTimer > 0) return;
    this.chuteTimer = CHUTE_SECONDS;
    const level = this.firstGemLevel();
    if (level === undefined || isPitFull(this.pit)) return;
    this.dropFromTray(level, chooseDropX(this.pit.gems, level, PIT_BOX.w));
  }

  // ---------- the towns at work ----------

  updateEconomy(dt: number): void {
    const step = stepEconomy(this.save.economy, this.crew(), this.boosts(), dt, this.trayRoom());
    for (const level of step.grown) {
      this.addToTray(level);
      this.flyingGems.push({ level, t: 0 });
      if (this.scene === "garden") {
        this.burst(PLANT.x, PLANT.y - 14, "sparkle", gemColor(level).fill, 6);
        this.chime(990 + level * 70, 0.1, "sine", 0.035);
      }
    }
    for (const delivery of step.delivered) {
      if (this.scene === "garden") {
        const [, , end] = ROAD_PATHS[delivery.route];
        this.burst(end.x, end.y - 8, delivery.route === "meadows" ? "drop" : "sparkle", delivery.route === "meadows" ? "#7cc8ff" : "#ffd27a", 6);
        this.queueTip("carts");
      }
    }
    if (step.grown.length > 0 || step.delivered.length > 0) {
      this.dirty = true;
      if (this.scene === "garden") this.renderBar();
      this.hudTimer = Math.min(this.hudTimer, 0.3);
    }
    for (const gem of this.flyingGems) gem.t += dt / 1.1;
    this.flyingGems = this.flyingGems.filter((gem) => gem.t < 1);
    if (this.paving) {
      this.paving.t += dt / PAVE_SECONDS;
      if (this.paving.t >= 1) this.paving = null;
    }
  }

  // ---------- shop ----------

  rollOffer(spot: BalloonSpot): void {
    this.offers[spot] = pickCreatureKind(spot, this.save.bestGem, this.save.found).id;
  }

  // Pay with gems from the tray and the pool, smallest first, with change back in the tray.
  spend(price: number): boolean {
    const gems = this.allGems();
    const payment = payWithGems(gems.map((item) => item.level), price);
    if (!payment) return false;
    const taken = new Set<PitGem>();
    for (const index of payment.take) {
      const item = gems[index];
      if (!item) continue;
      if (item.gem) taken.add(item.gem);
      else this.save.gemsToPlace[item.level] = Math.max(0, (this.save.gemsToPlace[item.level] ?? 0) - 1);
    }
    this.pit.gems = this.pit.gems.filter((gem) => !taken.has(gem));
    for (const level of payment.change) this.addToTray(level);
    this.selectedGem = this.firstGemLevel() ?? 0;
    this.dirty = true;
    return true;
  }

  notEnough(price: number): void {
    const short = price - this.sparkle();
    this.toast(`That costs ${price} sparkle and your gems add up to ${this.sparkle()}. ${short} more to go. Emerald Valley keeps growing gems.`, 4);
  }

  recruit(spot: BalloonSpot, level: number): void {
    if (this.townFriends(spot).length >= TOWN_ROOM) {
      this.toast(`${REGION_NAMES[spot]} is full. Merge two friends there to make room.`, 4);
      return;
    }
    const price = recruitPrice(level, this.residents.length);
    if (!this.spend(price)) {
      this.notEnough(price);
      return;
    }
    const kind = findCreatureKind(this.offers[spot]);
    const isNew = !this.save.found.includes(kind.id);
    if (isNew) this.save.found.push(kind.id);
    // While Crabby Red Belly is free, now and then one of his spies sneaks in.
    // Nobody says so: the sunglasses are the only sign.
    const resident = this.makeResident(this.save.nextResidentId, kind.id, level, rollSpy(this.save.crabbyCaught));
    this.save.nextResidentId += 1;
    resident.happyFor = 2;
    this.residents.push(resident);
    this.rollOffer(spot);
    this.chime(784, 0.25);
    this.chime(988, 0.3);
    const fresh = isNew ? ` A new friend for your book! ${ABILITY_NAMES[kind.home]}: ${REGION_NAMES[kind.home]} friends ${ABILITY_TEXT[kind.home]}.` : "";
    this.toast(`A level ${level} ${kind.name} moved to ${REGION_NAMES[spot]}!${fresh}`, 5);
    if (this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
  }

  upgrade(kindId: string, level: number): void {
    const resident = this.residents.find((item) => item.kind.id === kindId && item.level === level);
    if (!resident || resident.level >= MAX_FRIEND_LEVEL) return;
    const price = upgradePrice(level);
    if (!this.spend(price)) {
      this.notEnough(price);
      return;
    }
    resident.level += 1;
    resident.happyFor = 2;
    this.chime(880, 0.2);
    this.chime(1175, 0.3);
    this.toast(`Your ${resident.kind.name} is level ${resident.level} now!`);
    this.renderHud();
    this.renderBar();
  }

  needStars(cost: number): boolean {
    if (this.pit.wishStars >= cost) return false;
    this.toast(`That takes ${plural(cost, "wish star")} and you have ${this.pit.wishStars}. Every 10 gem merges earns one.`, 4);
    return true;
  }

  buyRank(spot: BalloonSpot): void {
    const cost = nextRankCost(this.save.ranks[spot]);
    if (cost === null || this.needStars(cost)) return;
    this.pit.wishStars -= cost;
    this.save.ranks[spot] = clampRank(this.save.ranks[spot] + 1);
    this.starChime();
    this.toast(`${ABILITY_NAMES[spot]} is rank ${this.save.ranks[spot]}! ${REGION_NAMES[spot]} friends work ${rankBoost(this.save.ranks[spot])} times as hard.`, 4);
    this.renderHud();
    this.renderBar();
  }

  buySpecial(spot: BalloonSpot): void {
    if (this.save.specials.includes(spot) || this.needStars(SPECIAL_COST)) return;
    this.pit.wishStars -= SPECIAL_COST;
    this.save.specials.push(spot);
    this.starChime();
    this.toast(`Unlocked ${SPECIALS[spot].name}: ${SPECIALS[spot].text}!`, 4);
    this.renderHud();
    this.renderBar();
  }

  buySkin(kindId: string, skinId: string): void {
    const skin = findSkin(skinId);
    if (this.needStars(skin.cost)) return;
    const result = unlockSkin(this.save.skins, kindId, skinId, this.pit.wishStars);
    if (!result.unlocked) return;
    this.save.skins = result.owned;
    this.pit.wishStars = result.wishStars;
    this.save.wearing[kindId] = skinId;
    this.starChime();
    this.toast(`Every ${findCreatureKind(kindId).name} is wearing ${skin.name} now!`);
    this.renderHud();
    this.renderBar();
  }

  wearSkinFor(kindId: string, skinId: string): void {
    if (skinId === "classic") delete this.save.wearing[kindId];
    else this.save.wearing[kindId] = skinId;
    this.dirty = true;
    this.chime(880, 0.12, "triangle");
    this.renderBar();
  }

  starChime(): void {
    this.dirty = true;
    this.chime(784, 0.25);
    this.chime(1047, 0.3);
    this.chime(1319, 0.4);
  }

  paveRoad(route: Route): void {
    const level = this.save.economy.roads[route];
    const cost = nextRoadCost(level);
    if (cost === null) return;
    if (this.save.metal < cost) {
      this.toast(`Paving takes ${plural(cost, "metal bit")} and you have ${this.save.metal}. Dig in the mine for more.`, 4);
      return;
    }
    this.save.metal -= cost;
    this.save.economy.roads[route] = Math.min(MAX_ROAD, level + 1);
    this.paving = { route, t: 0 };
    this.dirty = true;
    this.chime(523, 0.15, "square", 0.03);
    this.chime(659, 0.2, "square", 0.03);
    const name = route === "meadows" ? "Muddy Meadows road" : "Mountain road";
    const seconds = Math.round(tripSeconds(level + 1, this.boosts().roadCrew));
    this.toast(`The dwarfs paved the ${name} with ${ROAD_NAMES[level + 1]?.toLowerCase() ?? "stone"}! Carts take ${seconds} seconds a trip now.`, 4);
    this.renderHud();
    this.setScene("garden");
  }

  spies(): Resident[] {
    return this.residents.filter((resident) => resident.spy);
  }

  newDigRound(depth: number, hearts: number): DigState {
    const bossPumps = this.save.crabbyCaught ? null : crabbyPumps(this.spies().length);
    return createDigRound(depth, Math.random, hearts, {
      kinds: pickMonsterKinds(depth, this.save.released),
      bossPumps,
    });
  }

  digArrivalText(depth: number): string {
    if (depth === BOSS_DEPTH && !this.save.crabbyCaught) {
      const warned = this.spies().length > 0 ? " He seems to know you were coming, so he takes extra pumps." : "";
      return `Depth ${depth}: ${CRABBY.name} lives here! He's a big red crab with six legs. Pump a balloon around him.${warned}`;
    }
    return depth === 1
      ? "Into the mine under Dwarf Metal Mountain! Dig sparkles for balloon parts, then pump a balloon around each critter."
      : `Depth ${depth}! Deeper tunnels, more critters.`;
  }

  enterDig(): void {
    if (this.save.emptyBalloons < LENT_BALLOONS) {
      this.save.emptyBalloons = LENT_BALLOONS;
      this.dirty = true;
    }
    this.dig = this.newDigRound(1, 3);
    this.digStartBasket = this.save.basket.length;
    this.toast(this.digArrivalText(1), 4);
    this.setScene("dig");
  }

  nextDigLevel(): void {
    const previous = this.dig;
    const depth = (previous?.depth ?? 0) + 1;
    this.dig = this.newDigRound(depth, Math.min(3, (previous?.hearts ?? 3) + 1));
    this.toast(this.digArrivalText(depth), 4);
    this.renderBar();
  }

  doPump(): void {
    if (!this.dig) return;
    this.handleDigEvents(pumpDig(this.dig, this.pumpPower(), this.save.emptyBalloons));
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
        case "sparkle": {
          const crafted = craftBalloons(this.save.balloonParts + 1, this.save.emptyBalloons);
          this.save.balloonParts = crafted.parts;
          this.save.emptyBalloons = crafted.empty;
          this.dirty = true;
          this.chime(1568, 0.1, "triangle", 0.04);
          if (crafted.made > 0) {
            this.chime(1976, 0.15, "triangle", 0.04);
            this.toast(`${PARTS_PER_BALLOON} sparkles made a new latex balloon! You have ${plural(this.save.emptyBalloons, "empty balloon")}.`);
          }
          this.renderBar();
          break;
        }
        case "noBalloon":
          this.chime(220, 0.12, "triangle", 0.03);
          this.toast(`Out of empty balloons! Dig ${PARTS_PER_BALLOON} sparkles to make another one.`);
          break;
        case "pump": {
          const target = dig.monsters.find((monster) => monster.id === dig.hoseTarget);
          const fill = target ? target.inflate / target.needed : 0.25;
          this.chime(300 + fill * 360, 0.12, "triangle");
          break;
        }
        case "inflated":
          this.save.emptyBalloons = Math.max(0, this.save.emptyBalloons - 1);
          this.dirty = true;
          this.chime(880, 0.2);
          this.chime(1175, 0.3);
          this.renderBar();
          break;
        case "miss":
          this.chime(180, 0.06, "sawtooth", 0.02);
          break;
        case "balloon": {
          const item = event.balloon ?? { kind: "grumpling", level: 1 };
          const before = findTriples(this.save.basket).length;
          if (item.kind === CRABBY.id || this.save.basket.length < MAX_BASKET) this.save.basket.push(item);
          this.dirty = true;
          if (event.boss) {
            this.catchCrabby();
          } else if (findTriples(this.save.basket).length > before) {
            const name = findMonsterKind(item.kind).name;
            this.toast(`Three ★${item.level} ${name} balloons! Merge them into a stronger ${name}, or release them so more ${name}s turn up. Both are on Tie balloons.`, 5);
          }
          this.renderHud();
          break;
        }
        case "bonk":
          this.chime(160, 0.3, "triangle");
          this.toast("Bonk! A critter bumped you back to the top. Catch them before they reach you.");
          break;
        case "cleared":
          this.save.deepest = Math.max(this.save.deepest, dig.depth);
          this.dirty = true;
          this.toast("Every critter is floating in a balloon! Dig deeper, or tie your balloons.", 4);
          this.renderBar();
          break;
        case "over":
          this.toast("Out of hearts for now. Every balloon you caught is safe in your basket.", 4);
          this.renderBar();
          break;
        default:
          break;
      }
    }
  }

  catchCrabby(): void {
    this.save.crabbyCaught = true;
    const spies = this.spies();
    for (const spy of spies) {
      spy.spy = false;
      spy.happyFor = 3;
    }
    this.dirty = true;
    this.chime(784, 0.3);
    this.chime(988, 0.3);
    this.chime(1319, 0.5);
    const names = listNames([...new Set(spies.map((spy) => spy.kind.name))]);
    const reveal =
      spies.length > 0
        ? ` The ${names} in sunglasses ${spies.length === 1 ? "was his spy! It took its sunglasses off and is a real friend now." : "were his spies! They took their sunglasses off and are real friends now."}`
        : "";
    this.toast(`You caught ${CRABBY.name} in a balloon!${reveal} His balloon is a ★5 balloon to tie.`, 7);
  }

  // ---------- balloons ----------

  tieBalloon(spot: BalloonSpot): void {
    if (this.save.basket.length === 0) {
      this.toast("No balloons yet. Catch critters in the mine under Dwarf Metal Mountain to get some.");
      return;
    }
    // The strongest balloon goes first.
    let pick = 0;
    this.save.basket.forEach((item, index) => {
      if (item.level > (this.save.basket[pick]?.level ?? 0)) pick = index;
    });
    const [item] = this.save.basket.splice(pick, 1);
    if (!item) return;
    const capBefore = recruitLevelCap(this.save.tied[spot].length);
    this.save.tied[spot].push(item);
    const capAfter = recruitLevelCap(this.save.tied[spot].length);
    this.flying.push({ item, spot, t: 0 });
    this.dirty = true;
    this.chime(990, 0.2);
    const name = findMonsterKind(item.kind).name;
    const boost = balloonBoost(this.save.tied[spot]).toFixed(1).replace(/\.0$/, "");
    const work = ` ${REGION_NAMES[spot]} friends now work ${boost} times as hard.`;
    if (capAfter > capBefore) {
      this.chime(1320, 0.3);
      this.toast(`Tied a ★${item.level} ${name} balloon to ${REGION_NAMES[spot]}!${work} You can recruit level ${capAfter} friends there in the shop.`, 5);
    } else {
      const toNext = capAfter < 3 ? 3 - (this.save.tied[spot].length % 3) : 0;
      const more = toNext > 0 ? ` ${toNext} more for level ${capAfter + 1} friends in the shop.` : "";
      this.toast(`Tied a ★${item.level} ${name} balloon to ${REGION_NAMES[spot]}!${work}${more}`, 5);
    }
    this.renderHud();
    this.renderBar();
  }

  mergeBalloons(triple: Triple): void {
    const next = mergeTriple(this.save.basket, triple);
    if (!next) return;
    this.save.basket = next;
    this.dirty = true;
    this.chime(660, 0.2);
    this.chime(990, 0.3);
    const name = findMonsterKind(triple.kind).name;
    this.toast(`Three ★${triple.level} ${name}s squeezed into one ★${triple.level + 1} ${name} balloon! Stronger critters make stronger balloon boosts.`, 5);
    this.renderBar();
  }

  releaseBalloons(triple: Triple): void {
    const result = releaseTriple(this.save.basket, triple, this.save.released);
    if (!result) return;
    this.save.basket = result.basket;
    this.save.released = result.released;
    this.dirty = true;
    this.chime(523, 0.2, "triangle");
    this.chime(784, 0.3, "triangle");
    const name = findMonsterKind(triple.kind).name;
    const count = result.released[triple.kind] ?? 0;
    this.toast(`You let three ${name}s go home to the mine. Now ${plural(count, `extra ${name}`)} turn${count === 1 ? "s" : ""} up on every dig.`, 5);
    this.renderBar();
  }

  pumpPower(): number {
    return pumpPower(this.leveled(), this.boosts().mountain);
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
      if (this.toastTimer <= 0) this.toastEl.classList.remove("fga-toast--show");
    } else if (this.pendingTips.length > 0 && this.scene === "garden") {
      const key = this.pendingTips.shift();
      if (key) this.showTipOnce(key);
    }

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += (particle.kind === "confetti" || particle.kind === "drop" ? 420 : -30) * dt;
      particle.vx *= 0.98;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    this.stamina = regainStamina(this.stamina, dt);
    if (Math.floor(this.stamina) !== this.shownStamina) {
      this.renderHud();
      if (this.scene === "garden") this.renderBar();
    }
    this.splashT = Math.max(0, this.splashT - dt);
    this.updateMuddySplash(dt);
    // The towns keep working whatever you are looking at.
    this.updateEconomy(dt);
    this.updateChute(dt);
    this.updatePit(dt);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 2;
      this.renderHud();
    }
    // Like Cookie Clicker: also save once a minute even when nothing changed.
    this.minuteTimer += dt;
    if (this.minuteTimer > 60) this.persist();
    this.updateResidents(dt);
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
      if (this.drag?.resident === resident) continue;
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
        const area = TOWN_WALK[resident.kind.home];
        resident.tx = randomBetween(area.left, area.right);
        resident.ty = randomBetween(area.top, area.bottom);
        continue;
      }
      const travel = Math.min(d, (d > 60 ? 60 : 22) * dt);
      resident.x += (dx / d) * travel;
      resident.y += (dy / d) * travel;
      if (Math.abs(dx) > 1) resident.facing = dx > 0 ? 1 : -1;
    }
  }

  updatePit(dt: number): void {
    const events: PitEvent[] = stepPit(this.pit, dt);
    if (events.length === 0) return;
    this.dirty = true;
    const show = this.scene === "garden";
    for (const event of events) {
      const x = PIT_BOX.x + event.x;
      const y = PIT_BOX.y + event.y;
      const before = this.save.gemMerges;
      this.save.gemMerges += 1;
      const earned = starsForMerges(before, this.save.gemMerges);
      if (event.kind === "wish") {
        if (show) this.burst(x, y, "confetti", "#ffffff", 40);
        this.chime(784, 0.3);
        this.chime(1047, 0.4);
        this.chime(1319, 0.5);
        this.toast("Three Rainbow gems made a wish star! ⭐", 4);
        this.queueTip("stars");
      } else {
        if (show) {
          this.burst(x, y, "sparkle", gemColor(event.level).fill, 14);
          this.chime(440 * Math.pow(1.122, event.level * 2), 0.2, "sine", 0.05);
        }
        if (event.level > this.save.bestGem) {
          this.save.bestGem = event.level;
          const unlocked = CREATURE_KINDS.filter((kind) => kind.unlockGem === event.level).map((kind) => kind.name);
          const friends = unlocked.length > 0 ? ` New friends can come to the shop: ${listNames(unlocked)}.` : "";
          // Each new gem color also makes a wish star.
          this.pit.wishStars += 1;
          if (show) this.burst(x, y, "confetti", "#ffffff", 24);
          this.toast(`Your first ${gemColor(event.level).name} gem! It made a wish star too.${friends}`, 6);
          if (unlocked.length > 0) for (const spot of BALLOON_SPOTS) this.rollOffer(spot);
          this.queueTip("stars");
        }
      }
      if (earned > 0) {
        this.pit.wishStars += earned;
        if (show) this.burst(W / 2, PIT_BOX.y + 20, "confetti", "#ffffff", 30);
        this.chime(1047, 0.3);
        this.chime(1568, 0.4);
        this.toast(`${this.save.gemMerges} gem merges made a wish star! ⭐ Spend it in the Shop or the Friend book.`, 4);
        this.queueTip("stars");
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
      case "shop":
        this.drawShop(ctx);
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
      } else if (particle.kind === "drop") {
        ellipse(ctx, particle.x, particle.y, particle.size * 0.7, particle.size);
        ctx.fill();
      } else {
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.life * 8);
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
      }
      ctx.restore();
    }
  }

  // The garden: Dwarf Metal Mountain at the back, Emerald Valley and Muddy
  // Meadows in front, the roads between them, and the gem pool below.
  drawGarden(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, "#cfe9ff");
    sky.addColorStop(1, "#fbe7ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 130);
    const grass = ctx.createLinearGradient(0, 110, 0, 330);
    grass.addColorStop(0, "#bdeba0");
    grass.addColorStop(1, "#9ad884");
    ctx.fillStyle = grass;
    ctx.fillRect(0, 110, W, H - 110);

    this.drawMountain(ctx);
    this.drawValley(ctx);
    this.drawMeadows(ctx);
    for (const route of ROUTES) this.drawRoad(ctx, route);

    for (const flower of this.flowers) {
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

    // Tied balloons float over each town.
    for (const spot of BALLOON_SPOTS) {
      const post = BALLOON_POSTS[spot];
      const tied = this.save.tied[spot].slice(-6);
      if (tied.length === 0) continue;
      ctx.fillStyle = "#8a5a3c";
      ctx.fillRect(post.x - 1.5, post.y - 4, 3, 12);
      tied.forEach((item, index) => {
        const bx = post.x + (index - (tied.length - 1) / 2) * 7;
        const by = post.y - 30 - (index % 2) * 8 + Math.sin(this.time * 2 + index) * 2;
        ctx.strokeStyle = "rgba(80, 60, 90, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(post.x, post.y - 4);
        ctx.lineTo(bx, by + 7);
        ctx.stroke();
        drawLatexBalloon(ctx, item.kind, balloonColor(item), bx, by, 6, 1, this.time);
      });
    }

    const count = (spot: BalloonSpot): string => `${this.townFriends(spot).length}/${TOWN_ROOM}`;
    this.label(ctx, `${REGION_NAMES.mountain} · ${count("mountain")}`, W / 2, 20, 11);
    this.label(ctx, `Emerald Valley · ${count("emerald")}`, 78, 152, 10);
    this.label(ctx, `Muddy Meadows · ${count("muddy")}`, 282, 152, 10);

    const dragged = this.drag?.moved ? this.drag.resident : null;
    const splashing = this.splashT > 0 ? this.splashers : [];
    const sorted = [...this.residents]
      .filter((resident) => resident !== dragged && !splashing.includes(resident))
      .sort((a, b) => a.y - b.y);
    for (const resident of sorted) {
      if (dragged && this.canMerge(dragged, resident)) {
        // Glow under friends the dragged friend can merge with.
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.3 * Math.sin(this.time * 6);
        ellipse(ctx, resident.x, resident.y + 2, 21, 8);
        ctx.fillStyle = "#fff3a0";
        ctx.fill();
        ctx.restore();
      }
      drawCreature(ctx, this.wearing(resident.kind), resident.x, resident.y, 14, this.time, {
        hop: resident.hop,
        facing: resident.facing,
        happy: resident.happyFor > 0,
        shades: resident.spy,
      });
      this.drawLevel(ctx, resident.x + 13, resident.y - 4, resident.level, true);
    }

    this.drawPit(ctx);
    this.drawChute(ctx);

    // Friends splashing in the pool, with the fairy.
    if (splashing.length > 0) {
      const t = 1 - this.splashT / 1.6;
      splashing.forEach((resident, index) => {
        const sx = PIT_BOX.x + PIT_BOX.w * ((index + 1) / (splashing.length + 1));
        const jump = Math.abs(Math.sin((t * 3 + index * 0.33) * Math.PI)) * 46;
        drawCreature(ctx, this.wearing(resident.kind), sx, PIT_BOX.y + 120 - jump, 15, this.time, { hop: 0, facing: index % 2 === 0 ? 1 : -1, happy: true, shades: resident.spy });
      });
      const fx = PIT_BOX.x + 30 + (PIT_BOX.w - 60) * t;
      drawFairy(ctx, fx, PIT_BOX.y + 70 - Math.abs(Math.sin(t * 4 * Math.PI)) * 30, this.time, 1);
    }
    if (dragged) {
      ctx.save();
      ellipse(ctx, dragged.x, dragged.y + 8, 15, 5);
      ctx.fillStyle = "rgba(60, 40, 80, 0.2)";
      ctx.fill();
      ctx.restore();
      drawCreature(ctx, this.wearing(dragged.kind), dragged.x, dragged.y - 6, 17, this.time, { hop: 0, facing: dragged.facing, happy: true, shades: dragged.spy });
      this.drawLevel(ctx, dragged.x + 15, dragged.y - 10, dragged.level);
    }
  }

  drawMountain(ctx: CanvasRenderingContext2D): void {
    const rock = ctx.createLinearGradient(0, 20, 0, 124);
    rock.addColorStop(0, "#b9b1d6");
    rock.addColorStop(1, "#8f86ad");
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(0, 124);
    ctx.lineTo(0, 70);
    ctx.lineTo(52, 30);
    ctx.lineTo(104, 62);
    ctx.lineTo(180, 26);
    ctx.lineTo(256, 64);
    ctx.lineTo(310, 34);
    ctx.lineTo(W, 66);
    ctx.lineTo(W, 124);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (const [px, py] of [[52, 30], [180, 26], [310, 34]] as const) {
      ctx.beginPath();
      ctx.moveTo(px - 13, py + 14);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 13, py + 14);
      ctx.quadraticCurveTo(px, py + 20, px - 13, py + 14);
      ctx.fill();
    }
    // Shiny metal veins.
    ctx.strokeStyle = "rgba(255, 240, 180, 0.8)";
    ctx.lineWidth = 2;
    for (const [vx, vy] of [[40, 82], [250, 80], [110, 74]] as const) {
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + 12, vy - 7);
      ctx.lineTo(vx + 22, vy - 2);
      ctx.stroke();
    }
    // The ledge where mountain friends walk.
    ctx.fillStyle = "#a79fc6";
    roundRect(ctx, 8, 96, W - 16, 26, 12);
    ctx.fill();
    // Mine door.
    ctx.fillStyle = "#8b5a3c";
    ctx.beginPath();
    ctx.arc(MINE.x, MINE.y, 20, Math.PI, 0);
    ctx.lineTo(MINE.x + 20, MINE.y + 16);
    ctx.lineTo(MINE.x - 20, MINE.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3a2733";
    ctx.beginPath();
    ctx.arc(MINE.x, MINE.y + 2, 13, Math.PI, 0);
    ctx.lineTo(MINE.x + 13, MINE.y + 16);
    ctx.lineTo(MINE.x - 13, MINE.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 220, 120, ${0.6 + 0.4 * Math.sin(this.time * 4)})`;
    circle(ctx, MINE.x + 24, MINE.y - 8, 3.5);
    ctx.fill();
    this.label(ctx, "Mine", MINE.x, MINE.y - 22, 9);
  }

  drawValley(ctx: CanvasRenderingContext2D): void {
    const panel = TOWN_PANELS.emerald;
    const fill = ctx.createLinearGradient(0, panel.top, 0, panel.bottom);
    fill.addColorStop(0, "#7fe0a6");
    fill.addColorStop(1, "#46c582");
    roundRect(ctx, panel.left, panel.top, panel.right - panel.left, panel.bottom - panel.top, 26);
    ctx.fillStyle = fill;
    ctx.fill();
    const eco = this.save.economy;
    // Watered ground looks darker and shiny.
    if (eco.water > 0) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.1 * Math.sin(this.time * 2);
      ellipse(ctx, PLANT.x, PLANT.y + 6, 34, 9);
      ctx.fillStyle = "#3a8fd1";
      ctx.fill();
      ctx.restore();
    }
    // The gem plant: crystal leaves with a marble growing on top.
    ctx.strokeStyle = "#2f9f62";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(PLANT.x, PLANT.y + 6);
    ctx.lineTo(PLANT.x, PLANT.y - 10);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? "#9ff0c8" : "#c9f7e0";
      ctx.beginPath();
      ctx.moveTo(PLANT.x, PLANT.y);
      ctx.lineTo(PLANT.x + side * 16, PLANT.y - 8);
      ctx.lineTo(PLANT.x + side * 8, PLANT.y + 4);
      ctx.closePath();
      ctx.fill();
    }
    const growing = this.crew().emerald > 0;
    const size = 3 + 7 * Math.min(1, eco.growth);
    if (growing) {
      const level = eco.kits >= 1 ? 1 : 0;
      drawGem(ctx, level, PLANT.x, PLANT.y - 12 - size, size, this.time);
    }
    // Water barrel and casting kit crate where the roads come in.
    ctx.fillStyle = "#b07a4f";
    roundRect(ctx, 122, 246, 16, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#7cc8ff";
    ellipse(ctx, 130, 247, 7, 2.6);
    ctx.fill();
    ctx.fillStyle = "#c98b5a";
    roundRect(ctx, 120, 214, 20, 15, 3);
    ctx.fill();
    ctx.strokeStyle = "#8a5a3c";
    ctx.lineWidth = 1;
    ctx.strokeRect(120.5, 214.5, 19, 14);
    drawGem(ctx, 2, 130, 221, 3.5, this.time);
    ctx.font = "800 9px ui-rounded, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f5a8a";
    ctx.fillText(String(Math.ceil(eco.water)), 130, 276);
    ctx.fillStyle = "#6b4a2a";
    ctx.fillText(String(Math.floor(eco.kits)), 130, 239);
  }

  drawMeadows(ctx: CanvasRenderingContext2D): void {
    const panel = TOWN_PANELS.muddy;
    roundRect(ctx, panel.left, panel.top, panel.right - panel.left, panel.bottom - panel.top, 26);
    ctx.fillStyle = "#dcc590";
    ctx.fill();
    for (const puddle of this.puddles) {
      ellipse(ctx, puddle.x, puddle.y, puddle.size, puddle.size * 0.45);
      ctx.fillStyle = puddle.color;
      ctx.fill();
      ellipse(ctx, puddle.x - puddle.size * 0.2, puddle.y - 1, puddle.size * 0.4, puddle.size * 0.12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fill();
    }
    ctx.strokeStyle = "#5a8a3a";
    ctx.lineWidth = 2;
    for (const cx of [222, 230, 344]) {
      ctx.beginPath();
      ctx.moveTo(cx, 312);
      ctx.lineTo(cx + 2, 290);
      ctx.stroke();
      ctx.fillStyle = "#7a4a2a";
      ellipse(ctx, cx + 2, 288, 2.5, 6);
      ctx.fill();
    }
  }

  // A road from its town to Emerald Valley, nicer each time the dwarfs pave it,
  // with its cart on the way.
  drawRoad(ctx: CanvasRenderingContext2D, route: Route): void {
    const path = ROAD_PATHS[route];
    const level = this.save.economy.roads[route];
    const [a, b, c] = path;
    const colors = ["#e2cc99", "#d4cdc2", "#c4bcd6", "#b3aec4", "#ffd76a"];
    const edge = ["#c9ad74", "#aaa294", "#958cad", "#8a85a0", "#d9a21e"];
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = edge[level] ?? "#c9ad74";
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.stroke();
    ctx.strokeStyle = colors[level] ?? "#e2cc99";
    ctx.lineWidth = 11;
    ctx.stroke();
    // Gravel dots, cobbles or bricks along the road.
    for (let i = 1; i < 10; i += 1) {
      const p = curvePoint(path, i / 10);
      if (level === 0) {
        ctx.fillStyle = "rgba(150, 110, 60, 0.35)";
        circle(ctx, p.x + ((i % 2) - 0.5) * 4, p.y, 1.3);
        ctx.fill();
      } else if (level === 1) {
        ctx.fillStyle = "#9c968c";
        for (const off of [-3, 2]) {
          circle(ctx, p.x + off, p.y + off * 0.5, 1.4);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = level >= 4 ? "#fff2b0" : shade(colors[level] ?? "#c4bcd6", 0.18);
        roundRect(ctx, p.x - 3, p.y - 2.5, 6, 5, 1.5);
        ctx.fill();
      }
    }
    if (level >= 4) {
      const shine = curvePoint(path, (this.time * 0.4) % 1);
      ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
      star(ctx, shine.x, shine.y, 4, 4, 0.35);
      ctx.fill();
    }
    ctx.restore();

    // The cart, pushed by a friend from that town.
    const town = ROAD_TOWN[route];
    const crewFriend = this.townFriends(town)[0];
    if (crewFriend) {
      const t = this.save.economy.trips[route];
      const p = curvePoint(path, t);
      const back = curvePoint(path, Math.max(0, t - 0.08));
      const bump = Math.abs(Math.sin(this.time * 10)) * 1.2;
      drawCreature(ctx, this.wearing(crewFriend.kind), back.x, back.y + 4, 7, this.time, {
        hop: 0,
        facing: p.x > back.x ? 1 : -1,
        happy: true,
        shades: crewFriend.spy,
      });
      ctx.fillStyle = "#c98b5a";
      roundRect(ctx, p.x - 8, p.y - 9 - bump, 16, 9, 2.5);
      ctx.fill();
      ctx.fillStyle = "#5b3b2a";
      circle(ctx, p.x - 5, p.y + 1, 2.4);
      ctx.fill();
      circle(ctx, p.x + 5, p.y + 1, 2.4);
      ctx.fill();
      if (route === "meadows") {
        ctx.fillStyle = "#7cc8ff";
        for (const off of [-3.5, 3.5]) {
          roundRect(ctx, p.x + off - 3, p.y - 15 - bump, 6, 6, 1.5);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "#a8763f";
        roundRect(ctx, p.x - 5, p.y - 16 - bump, 10, 7, 1.5);
        ctx.fill();
        drawGem(ctx, 2, p.x, p.y - 12.5 - bump, 2.5, this.time);
      }
    }

    // A dwarf hammering the new paving in place.
    if (this.paving?.route === route) {
      const p = curvePoint(path, 0.5);
      const swing = Math.sin(this.time * 18);
      drawDwarf(ctx, p.x, p.y - 6, 16, swing > 0 ? "left" : "right", this.time, false);
      if (swing > 0.9) this.burst(p.x, p.y, "sparkle", "#fff3a0", 1);
    }
  }

  // The wooden chute from the valley to the pool, and gems on their way.
  drawChute(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#a86f44";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(CHUTE_TOP.x, CHUTE_TOP.y);
    ctx.lineTo(CHUTE_BOTTOM.x, CHUTE_BOTTOM.y);
    ctx.stroke();
    ctx.strokeStyle = "#d9a26f";
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
    for (const gem of this.flyingGems) {
      const t = gem.t;
      let x: number;
      let y: number;
      if (t < 0.6) {
        const k = t / 0.6;
        x = PLANT.x + (CHUTE_TOP.x - PLANT.x) * k;
        y = PLANT.y - 18 + (CHUTE_TOP.y - PLANT.y + 18) * k - Math.sin(k * Math.PI) * 26;
      } else {
        const k = (t - 0.6) / 0.4;
        x = CHUTE_TOP.x + (CHUTE_BOTTOM.x - CHUTE_TOP.x) * k;
        y = CHUTE_TOP.y + (CHUTE_BOTTOM.y - CHUTE_TOP.y) * k - 3;
      }
      drawGem(ctx, gem.level, x, y, 5, this.time);
    }
  }

  drawLevel(ctx: CanvasRenderingContext2D, x: number, y: number, level: number, small = false): void {
    const r = small ? 6 : 7.5;
    ctx.save();
    ctx.fillStyle = level >= MAX_FRIEND_LEVEL ? "#ffb3e0" : "#fff3a0";
    ctx.strokeStyle = "#c9932a";
    ctx.lineWidth = 1;
    star(ctx, x, y, r + 2, 5, 0.55);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6b4a00";
    ctx.font = `800 ${small ? 7 : 8}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(level), x, y + 0.5);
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

    const waiting = this.totalGemsToPlace();
    const hint = this.save.autoDrop
      ? isPitFull(this.pit)
        ? "Gem pool is full · spend gems in the shop"
        : `Gem pool · chute on${waiting > 0 ? ` · ${waiting} waiting` : ""}`
      : waiting > 0
        ? `Click the pool to drop a ${gemColor(this.selectedGem).name} gem`
        : "Gem pool";
    this.label(ctx, hint, W / 2 + 30, box.y - 4, 10);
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

  // The shop: three stalls with the friend each town is offering, and your gems.
  drawShop(ctx: CanvasRenderingContext2D): void {
    const back = ctx.createLinearGradient(0, 0, 0, H);
    back.addColorStop(0, "#fff0f8");
    back.addColorStop(1, "#efe4ff");
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
    // Striped awning.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "#ff9ecf" : "#ffffff";
      ctx.beginPath();
      ctx.moveTo(i * 30, 0);
      ctx.lineTo(i * 30 + 30, 0);
      ctx.lineTo(i * 30 + 30, 44);
      ctx.arc(i * 30 + 15, 44, 15, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    this.label(ctx, "Fairy Shop", W / 2, 84, 16);

    for (const spot of BALLOON_SPOTS) {
      const cx = STALLS[spot];
      const kind = findCreatureKind(this.offers[spot]);
      const colors: Record<BalloonSpot, string> = { emerald: "#8fe3b0", muddy: "#e6d1a0", mountain: "#c9c1e6" };
      roundRect(ctx, cx - 52, 112, 104, 150, 18);
      ctx.fillStyle = colors[spot];
      ctx.fill();
      ellipse(ctx, cx, 216, 34, 9);
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fill();
      drawCreature(ctx, this.wearing(kind), cx, 214, 17, this.time, { hop: 0, facing: 1, happy: true });
      const cap = recruitLevelCap(this.save.tied[spot].length);
      for (let i = 0; i < cap; i += 1) {
        ctx.fillStyle = "#fff3a0";
        ctx.strokeStyle = "#c9932a";
        ctx.lineWidth = 1;
        star(ctx, cx - (cap - 1) * 7 + i * 14, 132, 6, 5, 0.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = "800 11px ui-rounded, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#5b3b78";
      ctx.fillText(kind.name, cx, 240);
      ctx.font = "600 9px system-ui, sans-serif";
      ctx.fillText(spot === "emerald" ? "Emerald Valley" : spot === "muddy" ? "Muddy Meadows" : "Metal Mountain", cx, 254);
      if (!this.save.found.includes(kind.id)) this.label(ctx, "New!", cx + 30, 160, 9);
    }

    // Your gems and what they are worth.
    roundRect(ctx, 14, 282, W - 28, 128, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.fill();
    this.label(ctx, `Your gems: ${this.sparkle()} sparkle`, W / 2, 304, 12);
    const counts = GEM_LADDER.map(() => 0);
    for (const item of this.allGems()) counts[item.level] = (counts[item.level] ?? 0) + 1;
    GEM_LADDER.forEach((color, level) => {
      const gx = 40 + level * 47;
      drawGem(ctx, level, gx, 336, 12, this.time);
      ctx.font = "800 11px ui-rounded, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#5b3b78";
      ctx.fillText(`×${counts[level] ?? 0}`, gx, 364);
      ctx.font = "600 8px system-ui, sans-serif";
      ctx.fillStyle = "#8a6fb0";
      ctx.fillText(color.name, gx, 375);
      ctx.fillText(`= ${gemValue(level)}`, gx, 385);
    });
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.fillStyle = "#8a6fb0";
    ctx.fillText("You pay with your smallest gems first and get change back.", W / 2, 401);

    this.label(ctx, `Wish stars ${this.pit.wishStars} · Metal bits ${this.save.metal}`, W / 2, 440, 12);
    const tabText: Record<ShopTab, string> = {
      friends: "Recruit a friend at a stall, or level one up.",
      stars: "Wish stars make each town's ability stronger.",
      roads: "Dwarfs pave the roads with metal bits from the mine.",
    };
    this.label(ctx, tabText[this.shopTab], W / 2, 470, 10);
    // A peek at what the roads and abilities are doing.
    BALLOON_SPOTS.forEach((spot, index) => {
      const y = 500 + index * 26;
      const rank = clampRank(this.save.ranks[spot]);
      const special = this.save.specials.includes(spot) ? ` · ${SPECIALS[spot].name}` : "";
      this.label(ctx, `${ABILITY_NAMES[spot]} rank ${rank}${special}`, W / 2, y, 10);
    });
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
          // Metal nuggets, for paving roads.
          for (const [ox, oy, rr] of [[0.38, 0.52, 3.6], [0.62, 0.4, 3], [0.58, 0.68, 2.4]] as const) {
            ctx.fillStyle = "#a9a3b8";
            circle(ctx, x + CELL * ox, y + CELL * oy, rr);
            ctx.fill();
            ctx.fillStyle = "#e9e6f2";
            circle(ctx, x + CELL * ox - rr * 0.3, y + CELL * oy - rr * 0.3, rr * 0.35);
            ctx.fill();
          }
        } else if (cell === SPARKLE) {
          // Sparkles, for crafting latex balloons.
          const twinkle = 1 + Math.sin(this.time * 5 + col * 1.7 + row) * 0.25;
          for (const [ox, oy, color] of [[0.35, 0.5, "#ffd1ec"], [0.62, 0.32, "#fff3a0"], [0.58, 0.68, "#d8f3ff"]] as const) {
            ctx.fillStyle = color;
            star(ctx, x + CELL * ox, y + CELL * oy, 3.4 * twinkle, 4, 0.4);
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
        if (monster.inflate > 0) {
          drawLatexBalloon(ctx, monster.kind, monster.color, mx, my, CELL * (monster.boss ? 0.62 : 0.42), monster.inflate / monster.needed, this.time);
        } else {
          drawCritter(ctx, monster.kind, monster.color, mx, my, CELL * 0.34, this.time, true);
        }
      } else if (monster.state === "balloon") {
        drawLatexBalloon(ctx, monster.kind, monster.color, mx, my, CELL * (monster.boss ? 0.62 : 0.42), 1, this.time, 10);
      }
    }

    const power = this.pumpPower();
    if (power > 1) {
      // A dwarf helper from your mountain friends pumps along with you.
      const back = dig.player.facing === "left" ? 1 : dig.player.facing === "right" ? -1 : 0;
      const up = dig.player.facing === "down" ? -1 : dig.player.facing === "up" ? 1 : 0;
      const pumping = dig.hoseFlash > 0 ? Math.sin(this.time * 30) * 1.5 : 0;
      // Stand a little behind and to one side, so both dwarfs show in a narrow tunnel.
      const sideX = up !== 0 ? -CELL * 0.38 : 0;
      const sideY = back !== 0 ? -CELL * 0.3 : 0;
      drawDwarf(ctx, px + back * CELL * 0.3 + sideX, py + up * CELL * 0.3 + sideY + pumping, CELL * 0.68, dig.player.facing, this.time, false);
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
    tripBalloons.forEach((item, index) => {
      drawLatexBalloon(ctx, item.kind, balloonColor(item), 226 + index * 16, 26 + (index % 2) * 6, 6, 1, this.time, 6);
    });
    this.label(ctx, `🎈 ${this.save.emptyBalloons} empty · ✨ ${this.save.balloonParts}/${PARTS_PER_BALLOON}`, 186, 50, 10);
    const left = dig.monsters.filter((monster) => monster.state === "walk" || monster.state === "pumped").length;
    const helpers = power > 1 ? ` · helper pumps ×${power.toFixed(2).replace(/\.?0+$/, "")}` : "";
    const bossHere = dig.monsters.some((monster) => monster.boss && (monster.state === "walk" || monster.state === "pumped"));
    const what = bossHere ? `Crabby + ${plural(left - 1, "critter")}` : plural(left, "critter");
    this.label(ctx, left > 0 ? `${what} to go${helpers}` : "All caught!", W / 2, 72, 11);

    if (dig.phase !== "play") {
      ctx.save();
      ctx.fillStyle = "rgba(60, 40, 80, 0.45)";
      ctx.fillRect(0, DIG_TOP, W, H - DIG_TOP);
      ctx.restore();
      const title = dig.phase === "cleared" ? `Depth ${dig.depth} cleared!` : "Time for a rest";
      const detail =
        dig.phase === "cleared"
          ? `${plural(dig.balloons.length, "balloon")} floated up · ${dig.sparkles} sparkles · ${dig.ore} metal bits`
          : `You caught ${plural(dig.balloons.length, "critter")} this time`;
      this.label(ctx, title, W / 2, 300, 18);
      this.label(ctx, detail, W / 2, 340, 12);
    }
  }

  drawTie(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#f6ecff";
    ctx.fillRect(0, 0, W, H);
    this.label(ctx, "Click a place to tie a balloon", W / 2, 26, 13);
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
      shown.forEach((item, index) => {
        const bx = postX + (index - (shown.length - 1) / 2) * 13;
        const by = panel.y + 40 + (index % 2) * 14 + Math.sin(this.time * 2 + index) * 3;
        ctx.strokeStyle = "rgba(80, 60, 90, 0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(postX, postY - 10);
        ctx.lineTo(bx, by + 12);
        ctx.stroke();
        drawLatexBalloon(ctx, item.kind, balloonColor(item), bx, by, 11, 1, this.time);
      });
      const boost = balloonBoost(tied).toFixed(1).replace(/\.0$/, "");
      this.label(ctx, `${REGION_NAMES[spot]} · ${plural(tied.length, "balloon")}`, 120, panel.y + 24, 12);
      if (tied.length > 0) this.label(ctx, `★${balloonStars(tied)} · works ×${boost}`, 120, panel.y + 48, 10);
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
    waiting.forEach((item, index) => {
      drawLatexBalloon(ctx, item.kind, balloonColor(item), 136 + index * 15, 512 - (index % 2) * 8, 9, 1, this.time, 18);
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
      drawLatexBalloon(ctx, balloon.item.kind, balloonColor(balloon.item), bx, by, 11, 1, this.time, 16);
    }
  }

  bookCardAt(x: number, y: number): CreatureKind | undefined {
    const columns = 3;
    const cellW = (W - 20) / columns;
    const col = Math.floor((x - 10) / cellW);
    const row = Math.floor((y - 52) / 100);
    if (col < 0 || col >= columns || row < 0 || y < 52) return undefined;
    return CREATURE_KINDS[row * columns + col];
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
      if (this.bookPick === kind.id) {
        ctx.strokeStyle = "#ff8fc0";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      drawCreature(ctx, found ? this.wearing(kind) : kind, cx, cy + 62, 13, this.time, {
        hop: 0,
        facing: 1,
        happy: found,
        silhouette: !found,
      });
      ctx.font = "700 11px ui-rounded, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = found ? "#5b3b78" : "#9a88ad";
      ctx.fillText(found ? kind.name : "?", cx, cy + 82);
      ctx.font = "600 9px system-ui, sans-serif";
      if (found) {
        ctx.fillStyle = "#8a6fb0";
        const skin = findSkin(this.save.wearing[kind.id]);
        ctx.fillText(skin.id === "classic" ? ABILITY_NAMES[kind.home] : `${skin.name} skin`, cx, cy + 14);
        const best = this.residents.filter((resident) => resident.kind.id === kind.id).reduce((top, resident) => Math.max(top, resident.level), 0);
        if (best > 0) this.drawLevel(ctx, cx + cellW / 2 - 16, cy + 16, best, true);
      } else {
        const hint = kind.unlockGem > this.save.bestGem ? `Make a ${gemColor(kind.unlockGem).name} gem` : "Recruit in the shop";
        ctx.fillText(hint, cx, cy + 14);
      }
    });
    this.label(ctx, `Gem merges ${this.save.gemMerges} · Friend merges ${this.save.friendMerges} · Wish stars ${this.pit.wishStars}`, W / 2, H - 34, 10);
    this.label(ctx, `Deepest dig ${this.save.deepest} · Metal bits ${this.save.metal} · Click a friend for skins`, W / 2, H - 12, 10);
  }
}
