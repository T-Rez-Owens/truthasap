// Fairy Garden Automation: the whole game, drawn on one canvas with a panel
// of buttons beside it. Garden Isle has three towns on a round planet:
// - Muddy Meadows, where friends dig up blueprint pieces in the mud,
// - Dwarf Metal Mountain, where pewter dwarfs mine metal and 3D print the
//   blueprints into machines,
// - Emerald Valley, where the machines till, feed and harvest gem crops.
// You can pick a machine and send it somewhere, or drive it yourself.
// Other screens open as windows over the map: the shop, the mine dig game,
// a place to tie balloons, and a friend book.

import { CREATURE_KINDS, findCreatureKind, pickCreatureKind, type CreatureKind } from "./creatures";
import {
  DIG_COLS,
  DIG_ROWS,
  ORE,
  ROCK,
  SPARKLE,
  TUNNEL,
  cellAt,
  createDigRound,
  findHoseTarget,
  moveRock,
  placeDirt,
  pumpDig,
  setDuo,
  stepDig,
  type Dir,
  type DigEvent,
  type DigState,
} from "./dig";
import { MineInput } from "./mine-input";
import { CHUTES, MAX_CHUTE, chuteAction, chuteSetting, mergeInChute } from "./chute";
import { createDefense, drawDefense, keyDefense, stepDefense, tapDefense, type DefenseState } from "./defense";
import { createClaw, drawClaw, keyClaw, stepClaw, tapClaw, type ClawState } from "./claw";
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
  MAX_PAID_LEVEL,
  mergedLevel,
  MAX_RANK,
  SPECIALS,
  SPECIAL_COST,
  BASE_ROOM,
  WIN_ROOM,
  townCapacity,
  townRoom,
  canMergeFriends,
  clampRank,
  driverLevels,
  levelsFrom,
  nextRankCost,
  pumpPower,
  rankBoost,
  recruitLevelCap,
} from "./abilities";
import {
  TRAY_MAX,
  chooseDropX,
  gemValue,
  mergesToNextStar,
  payWithGems,
  recruitPrice,
  sparkleOf,
  starsForMerges,
  upgradePrice,
} from "./economy";
import { addGem, createPit, dropGem, isPitFull, splashPit, stepPit, type Pit, type PitEvent, type PitGem } from "./gem-pit";
import { TILE_H, facingFor, type Facing, type ScreenPoint } from "./iso";
import {
  drawBoulder,
  drawBramble,
  drawCart,
  drawDigSpot,
  drawGarage,
  drawMachine,
  drawMineDoor,
  drawPitFountain,
  drawShed,
  drawShopStall,
  drawTileBlock,
  drawTree,
  drawWorkshop,
  terrainColor,
} from "./iso-draw";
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
import { loadWorld, saveWorld, type SaveData } from "./save";
import { GardenLibrary } from "./profiles";
import { mountLauncher } from "./launcher";
import { openAtlas, type AtlasPanel, type AtlasView } from "./atlas-ui";
import { routeGem } from "./circuits";
import { drawGround } from "./globe-tiles";
import { drawGlobe, globePoint, globePick, globePath } from "./globe";
import { cropColor } from "./world";
import { ship } from "./shipping";
import { soilUnlocked } from "./soil";
import { SKINS, costumePrizes, equipSkin, findSkin, isWearing, skinPrice, unlockSkin, wearOutfit, type Outfit } from "./skins";
import { VERSION_LABEL } from "./version";
import { GardenCamera, MAX_ZOOM, MIN_ZOOM } from "./camera";
import { Jukebox, THEMES } from "./jukebox";
import { AmbientMusic, type Biome } from "./ambient";
import { SoundEffects, type EffectId } from "./effects";
import { openMixer } from "./mixer";
import { renderFarm } from "./farm";
import { beltSpeed, buyUpgrade, upgradeOffer, type UpgradeKey } from "./upgrades";
import { renderUpgradeLink, renderUpgrades } from "./upgrades-ui";
import { prepareTransit } from "./transit-draw";
import { BELT_COST, ROAD_COST, builder, buildStatus, quote, workshopLevels } from "./construction";
import { beltPath, inReach, placeBelt, removeBelt, type BeltKind } from "./belts";
import { roadAt, roadPath, buildRoad, removeRoad } from "./roads";
import { looseGems, carryByHand } from "./haul";
import { drawGemStack, drawChute } from "./freight-draw";
import {
  BOSSES,
  bossAtDepth,
  nextBossDepth,
  nextCrabbyDepth,
  CRABBY,
  LENT_BALLOONS,
  PARTS_PER_BALLOON,
  balloonBoost,
  balloonColor,
  balloonStars,
  canMergeTriple,
  craftBalloons,
  bossPumps,
  BALLOON_COSTS,
  balloonYield,
  findMonsterKind,
  findTriples,
  mergeTriple,
  pickMonsterKinds,
  releaseTriple,
  rollSpy,
  type BalloonItem,
  type Triple,
} from "./monsters";
import {
  BALLOON_POSTS,
  canShapeLand,
  canPlantTree,
  plantTree,
  cutTree,
  treeAt,
  isExcavator,
  driverHome,
  neighbors,
  shoreRoute,
  WORK_SECONDS,
  shapeLand,
  facingTile,
  heightAt,
  moveRock as moveGardenRock,
  type LandTool,
  BUILDINGS,
  BUILDING_NAMES,
  COLS,
  DESIGNS,
  MAX_ROAD,
  ROAD_NAMES,
  ROUTES,
  ROUTE_NAMES,
  ROUTE_TILES,
  ROWS,
  baseTile,
  canPrint,
  cartSeconds,
  cartSpot,
  catchUpWorld,
  designFound,
  driveStep,
  findDesign,
  handWork,
  jobFor,
  machineAt,
  maxCopies,
  nextDesign,
  nextRoadCost,
  orderMachine,
  ownedCount,
  piecesFound,
  plotAt,
  printCost,
  printSeconds,
  reachable,
  regionAt,
  spotAt,
  startPrint,
  stepWorld,
  syncWalkers,
  terrainAt,
  useTool,
  type Boosts,
  type Building,
  type Crew,
  type JobKind,
  type Machine,
  type MachineKind,
  type Pos,
  type Route,
  type Terrain,
  type Walker,
  type World,
  type WorldEvent,
} from "./world";

type Scene = "map" | "shop" | "dig" | "balloons" | "book" | "game";
type ShopTab = "friends" | "stars" | "roads";
type MapTab = "workshop" | "machines" | "friends" | "music" | "terraform" | "games" | "forestry" | "farm" | "build";
type ForestTool = "plant" | "cut" | "truck";
type AreaGame = { kind: "defense"; state: DefenseState } | { kind: "claw"; state: ClawState };

interface Resident {
  id: number;
  kind: CreatureKind;
  level: number;
  hop: number;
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

// A harvested gem on its way from a field to the gem pool.
interface FlyingGem {
  level: number;
  t: number;
  from: ScreenPoint;
}

type Selection = { type: "machine"; id: number } | { type: "friend"; id: number } | null;

export interface FairyGardenHandle {
  destroy(): void;
}

// The canvas: the map on the left, a column of windows on the right.
const W = 1000;
const H = 600;

// The windows that open over the map are the size of a tall card.
const SW = 360;
const SH = 600;
const OX = (W - SW) / 2;
const COLUMN_X = 792;
const PIT_W = 316;
const PIT_H = 240;
const PIT_SCALE = 196 / PIT_W;
const PIT_AT = { x: COLUMN_X + 4, y: 38 };
const UNIT_BOX = { x: 8, y: 8, w: 258, h: 106 };
const TERRAIN_BOX = { x: 8, y: 486, w: 258, h: 106 };
const DIG_TOP = 96;
const CELL = SW / DIG_COLS;
const MAX_BASKET = 40;
const STIR_WAIT = 20;
const STALLS: Record<BalloonSpot, number> = { emerald: 64, muddy: 180, mountain: 296 };
const TIE_PANELS: Record<BalloonSpot, { y: number; h: number }> = {
  mountain: { y: 46, h: 140 },
  emerald: { y: 196, h: 140 },
  muddy: { y: 346, h: 140 },
};
// Where each town ties its balloons on the map.
const LAND_TOOLS: Record<LandTool, string> = {
  extend: "Add land", field: "Gem field", grass: "Grass", mud: "Mud", raise: "Raise", lower: "Lower",
};
const TOWN_LABELS: Record<BalloonSpot, Pos> = {
  mountain: { x: 2, y: 1 },
  emerald: { x: 11, y: 0 },
  muddy: { x: 1, y: 12 },
};

const TERRAIN_NAMES: Record<Terrain, string> = {
  grass: "Grass",
  mud: "Mud",
  water: "Puddle pond",
  rock: "Rocky ground",
  peak: "Mountain peak",
  road: "Road",
  field: "Gem field",
  boulder: "Boulder",
  bramble: "Bramble bush",
  tree: "Tree",
};

const JOB_NAMES: Record<JobKind, string> = {
  till: "tilling",
  plant: "planting and feeding",
  harvest: "harvesting",
  clear: "clearing",
  dig: "digging",
  load: "loading blueprint pieces",
  unload: "unloading at the printer",
  log: "logging",
  deliver: "delivering wood",
  park: "parking",
};

const TIPS: Record<string, string> = {
  map:
    "Welcome to Garden Isle! Muddy Meadows friends dig blueprint pieces out of the mud. The cart takes them up to the 3D printer on Dwarf Metal Mountain. Click a field in Emerald Valley to work it by hand while you wait.",
  shop: "Spend gems in the shop. Each gem is worth sparkle: Pink 1, Peach 3, Lemon 9 and so on. You pay with your smallest gems first and get change back.",
  dig: "Dig with the arrows. Face a critter and tap Pump until it floats away! In Two players, the fairy pumps and the miner digs.",
  balloons:
    "Click a town to tie a balloon there. Every 3 balloons in a town let you recruit friends one level higher there in the shop, up to level 3.",
  merge:
    "Merge two friends of the same kind on the Friends tab. The stronger one gains a level, even past ★5.",
  stars:
    "You earned a wish star! You get one for every 10 gem merges, each new gem color and three Rainbow gems. Spend them in the Shop on town abilities, or in the Friend book on skins.",
  found:
    "A whole blueprint! Open the Workshop tab beside the map, or click the workshop on Dwarf Metal Mountain, and press Print. The pewter dwarfs need metal bits to print with.",
  machine:
    "Your first machine! Click it to pick it. Blue tiles show where it can drive and gold tiles show where it can work. Click a gold tile to send it, press D to drive it, or leave it on Auto with a friend at the wheel.",
  drive: "You're driving! The arrow keys move one tile along the curved grid. Space uses the machine's tool. Esc gets out.",
  driver: "Each Auto machine needs one driver. Recruit Muddy Meadows friends for excavators and Emerald Valley friends for other machines.",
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

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function mountFairyGarden(host: HTMLElement): FairyGardenHandle {
  const library = new GardenLibrary();
  let stop = () => {};
  function menu() {
    stop();
    stop = mountLauncher(host, library, data => {
      stop();
      const app = new FairyGardenApp(host, library, data, menu);
      stop = () => app.destroy();
    });
  }
  menu();
  return { destroy: () => stop() };
}

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

const ARROWS: Record<string, Facing> = {
  ArrowUp: "ne",
  ArrowRight: "se",
  ArrowDown: "sw",
  ArrowLeft: "nw",
};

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
  jukebox = new Jukebox();
  ambient = new AmbientMusic();
  effects = new SoundEffects();
  mixer?: HTMLDialogElement;
  atlasPanel?: AtlasPanel;
  refreshFarm?: (room: number) => void;
  watchingTruck: number | null = null;
  upgradePanel: "farm" | "workshop" | null = null;
  refreshUpgrades?: () => void;
  buildTool: BeltKind | "road" | "remove" | null = null;
  roadStart: Pos | null = null;
  refreshBuild?: () => void;
  shot: { at: number; level: number; merge: boolean; x: number } | null = null;
  refreshSong?: () => void;
  musicFocus: Pos | null = null;
  camera = new GardenCamera();
  toolbar = el("div", "fga-tools");
  landTool: LandTool | null = null;
  forestTool: ForestTool | null = null;
  shorePath: Pos[] | null = null;
  landAdded = 0;
  manualDig: { id: number; start: number; tile: Pos } | null = null;
  game: AreaGame | null = null;
  gameResult = "";
  scrollPositions = new Map<string, number>();

  save: SaveData;
  world: World;
  scene: Scene = "map";
  pit: Pit;
  residents: Resident[] = [];
  selectedGem = 0;
  particles: Particle[] = [];
  toastTimer = 0;
  noticeCooldown = 0;

  cursor: Pos = { x: 9, y: 7 };
  selected: Selection = null;
  driving: number | null = null;
  driveDir: Facing | null = null;
  rangeTimer = 0;
  driveTiles: Pos[] = [];
  workTiles: Pos[] = [];
  walkerTimer = 0;

  dig: DigState | null = null;
  mineInput = new MineInput();

  flying: FlyingBalloon[] = [];
  flyingGems: FlyingGem[] = [];
  chuteTimer = 0;
  stirWait = 0;
  offers: Record<BalloonSpot, string> = { mountain: "tinker", emerald: "bunny", muddy: "piglet" };
  shopTab: ShopTab = "friends";
  mapTab: MapTab = "workshop";
  bookPick: string | null = null;
  hudTimer = 0;
  barTimer = 0;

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

  constructor(host: HTMLElement, private library: GardenLibrary, data: SaveData, private menu: () => void) {
    this.host = host;
    this.save = data;
    this.world = loadWorld(this.save.world);

    this.root = el("div", "fga");
    this.hud = el("div", "fga-hud");
    const stage = el("div", "fga-stage");
    this.canvas = el("canvas", "fga-canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Fairy Garden Automation map. Arrow keys move the tile cursor, Enter acts on the tile.");
    this.canvas.tabIndex = 0;
    this.toastEl = el("div", "fga-toast");
    this.toastEl.setAttribute("role", "status");
    this.toastEl.setAttribute("aria-live", "polite");
    this.toastEl.textContent = "Welcome to Fairy Garden Automation!";
    this.bar = el("div", "fga-bar");
    stage.append(this.canvas, this.toolbar);
    this.saveEl = el("details", "fga-saves");
    this.saveStatus = el("span", "fga-saves__status");
    this.saveBox = el("textarea", "fga-saves__box");
    this.fileInput = el("input", "fga-saves__file");
    const version = el("p", "fga-version", VERSION_LABEL);
    this.root.append(this.hud, this.toastEl, stage, this.bar, this.saveEl, version);
    host.append(this.root);

    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    this.ctx = ctx;

    this.pit = createPit(PIT_W, PIT_H);
    this.loadState();

    this.onKeyDown = (event) => this.handleKey(event, true);
    this.onKeyUp = (event) => this.handleKey(event, false);
    this.onResize = () => this.resize();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.mineInput.reset);
    window.addEventListener("resize", this.onResize);
    // Save when the page is hidden or closed, like closing a tab or switching apps.
    this.onLeave = () => this.persist();
    window.addEventListener("pagehide", this.onLeave);
    document.addEventListener("visibilitychange", this.onVisibility);
    const toCanvas = (event: MouseEvent): { x: number; y: number } | null => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: ((event.clientX - rect.left) / rect.width) * W,
        y: ((event.clientY - rect.top) / rect.height) * H,
      };
    };
    // A tap acts only on release. Dragging across a crop never harvests it.
    let press: { id: number; start: ScreenPoint; last: ScreenPoint; dragged: boolean } | null = null;
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (!event.isPrimary || press) return;
      this.wakeAudio();
      const point = toCanvas(event);
      if (!point) return;
      if (this.scene !== "map" || event.button === 2 || point.x >= COLUMN_X - 4) {
        this.handleTap(point.x, point.y, event.button === 2);
        return;
      }
      this.canvas.setPointerCapture(event.pointerId);
      press = { id: event.pointerId, start: point, last: point, dragged: false };
    });
    this.canvas.addEventListener("pointerup", (event) => {
      if (press?.id !== event.pointerId) return;
      const tap = press;
      press = null;
      if (!tap.dragged && this.scene === "map") this.handleTap(tap.start.x, tap.start.y, false);
    });
    this.canvas.addEventListener("lostpointercapture", (event) => {
      if (press?.id === event.pointerId) press = null;
    });
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    this.canvas.addEventListener("pointermove", (event) => {
      if (this.scene !== "map" || !event.isPrimary) return;
      const point = toCanvas(event);
      if (!point) return;
      if (press?.id === event.pointerId) {
        if (Math.hypot(point.x - press.start.x, point.y - press.start.y) > 6) press.dragged = true;
        if (press.dragged) {
          this.watchingTruck = null;
          this.camera.pan(point.x - press.last.x, point.y - press.last.y);
          this.musicFocus = this.tileAt(390, 300);
          press.last = point;
        }
        return;
      }
      if (point.x > COLUMN_X - 4 || this.driving !== null) return;
      const tile = this.forestTool ? this.forestTileAt(point.x, point.y) : this.tileAt(point.x, point.y);
      if (tile) this.cursor = tile;
    });
    this.canvas.addEventListener("wheel", (event) => {
      if (this.scene !== "map" || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const point = toCanvas(event);
      if (!point || point.x >= COLUMN_X - 4) return;
      event.preventDefault();
      this.camera.setZoom(this.camera.zoom - Math.sign(event.deltaY) * 0.25, point);
      this.musicFocus = this.tileAt(390, 300);
      this.renderToolbar();
    }, { passive: false });

    this.buildSavePanel();

    this.resize();
    this.setScene("map");
    if (this.awayNote) {
      this.toast(this.awayNote, 7);
      this.awayNote = "";
    }
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
  }

  destroy(): void {
    this.destroyed = true;
    this.atlasPanel?.close();
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.mineInput.reset);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pagehide", this.onLeave);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.persist();
    this.jukebox.stop();
    this.ambient.stop();
    this.effects.stop();
    void this.audio?.close();
    this.root.remove();
  }

  // ---------- setup helpers ----------

  onVisibility = (): void => {
    if (document.visibilityState === "hidden") {
      this.ambient.stop();
      this.persist();
    }
  };

  // Set up the garden from this.save (at start, and after loading a save),
  // and catch up on what the towns did while the game was closed.
  loadState(): void {
    this.jukebox.stop();
    this.ambient.stop();
    this.effects.stop();
    this.musicFocus = null;
    this.setMusicVolume(this.save.musicVolume);
    this.landTool = null;
    this.manualDig = null;
    this.forestTool = null;
    this.chuteTimer = 0;
    this.mapTab = "workshop";
    this.upgradePanel = null;
    this.shot = null;
    this.camera.centerOn(globePoint(7.5, 7.5), 1);
    this.pit.gems = [];
    this.pit.wishStars = this.save.wishStars;
    this.pit.splash = 0;
    for (const gem of this.save.pit) {
      addGem(this.pit, gem.level, gem.x, gem.y).age = 2;
    }
    this.world = loadWorld(this.save.world);
    if (this.world.plots.size > 90) this.camera.centerOn({ x: 390, y: 300 }, MIN_ZOOM);
    this.residents = this.save.residents.map((saved) => this.makeResident(saved.id, saved.kind, saved.level, saved.spy === true));
    this.syncWalkers();
    const away = this.save.savedAt > 0 ? (Date.now() - this.save.savedAt) / 1000 : 0;
    this.awayNote = "";
    if (away >= 30) {
      let gained = 0, land = 0, arrivals = 0;
      const result = catchUpWorld(this.world, this.crew(), this.boosts(), away, this.trayRoom(), Math.random, (gems, dt) => {
        for (const level of gems) this.receive(level);
        const trip = ship(this.save, this.world, this.pit, dt);
        gained += gems.length + trip.delivered;
        land += trip.built;
        arrivals += trip.arrivals;
        return this.trayRoom();
      });
      this.syncWalkers();
      this.save.metal += result.metal;
      const parts: string[] = [];
      if (gained) parts.push(`${plural(gained, "gem")} collected`);
      if (land) parts.push(`${plural(land, "tile")} reclaimed`);
      if (arrivals) parts.push(plural(arrivals, "shipment"));
      if (result.pieces > 0) parts.push(`${plural(result.pieces, "blueprint piece")} were dug up`);
      if (result.wood > 0) parts.push(`the logging truck delivered ${result.wood} wood`);
      if (result.plans > 0) parts.push(`your diggers found ${plural(result.plans, "construction plan")}`);
      if (result.metal > 0) parts.push(`the dwarfs mined ${plural(result.metal, "metal bit")}`);
      if (result.printed.length > 0) parts.push(`the printer made a ${listNames(result.printed.map((kind) => findDesign(kind).name))}`);
      if (parts.length > 0) {
        const minutes = Math.max(1, Math.round(result.seconds / 60));
        this.awayNote = `While you were away (${plural(minutes, "minute")}): ${listNames(parts)}.`;
      }
    }
    this.selectedGem = this.firstGemLevel() ?? 0;
    for (const spot of BALLOON_SPOTS) this.rollOffer(spot);
    this.dig = null;
    this.flyingGems = [];
    this.bookPick = null;
    this.selected = null;
    this.driving = null;
  }

  makeResident(id: number, kindId: string, level = 1, spy = false): Resident {
    return { id, kind: findCreatureKind(kindId), level, hop: 0, happyFor: 0, spy };
  }

  resize(): void {
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
  }

  townFriends(home: BalloonSpot): Resident[] {
    return this.residents.filter((resident) => resident.kind.home === home);
  }

  roomSummary(): string {
    const room = townRoom(this.save);
    const emerald = townCapacity(this.save, this.world, "emerald");
    return emerald === room ? `${room} spots per town` : `${emerald} spots in Emerald Valley · ${room} in each other town`;
  }

  moreRoom(): boolean {
    return this.save.deepest < 1 || !this.save.defenseWon || !this.save.clawWon;
  }

  leveled(): { home: BalloonSpot; level: number }[] {
    return this.residents.map((resident) => ({ home: resident.kind.home, level: resident.level }));
  }

  crew(): Crew {
    const friends = this.leveled();
    return { drivers: driverLevels(friends), excavators: driverLevels(friends, "muddy"), dwarfs: levelsFrom(friends, "mountain") };
  }

  boosts(): Boosts {
    return {
      emerald: rankBoost(this.save.ranks.emerald) * balloonBoost(this.save.tied.emerald),
      muddy: rankBoost(this.save.ranks.muddy) * balloonBoost(this.save.tied.muddy),
      mountain: rankBoost(this.save.ranks.mountain) * balloonBoost(this.save.tied.mountain),
      twinGems: this.save.specials.includes("emerald"),
      luckyDigs: this.save.specials.includes("muddy"),
      speedyPrinter: this.save.specials.includes("mountain"),
    };
  }

  // Keep driver identities in the same order as the two level queues in stepWorld.
  driverQueue(home: "emerald" | "muddy"): Resident[] {
    return this.townFriends(home).sort((a, b) => b.level - a.level || a.id - b.id);
  }

  driverOf(machine: Machine): Resident | null {
    if (!machine.auto) return null;
    const home = driverHome(machine.kind);
    const autos = this.world.machines.filter(item => item.auto && driverHome(item.kind) === home);
    const index = autos.indexOf(machine);
    return index >= 0 ? (this.driverQueue(home)[index] ?? null) : null;
  }

  syncWalkers(): void {
    const driving = new Set(this.world.machines.map(machine => this.driverOf(machine)?.id));
    const walking = this.residents
      .filter((resident) => !driving.has(resident.id))
      .map((resident) => ({ id: resident.id, home: resident.kind.home, level: resident.level }));
    syncWalkers(this.world, walking);
  }

  wearing(kind: CreatureKind): CreatureKind {
    return wearOutfit(kind, this.save.wearing[kind.id] ?? {});
  }

  firstGemLevel(): number | undefined {
    const index = this.save.gemsToPlace.findIndex((count) => count > 0);
    return index >= 0 ? index : undefined;
  }

  totalGemsToPlace(): number {
    return this.save.gemsToPlace.reduce((sum, count) => sum + count, 0);
  }

  trayRoom(): number {
    return Math.max(0, TRAY_MAX - this.totalGemsToPlace() - this.flyingGems.length);
  }

  addToTray(level: number): void {
    this.save.gemsToPlace[level] = (this.save.gemsToPlace[level] ?? 0) + 1;
  }

  // The garden has already reserved space. Route only new arrivals, never
  // a saved flight, change from a purchase or a gem made in the chute.
  receive(level: number, from?: ScreenPoint): void {
    if (soilUnlocked(this.save, level) &&
        routeGem(this.save.circuits, this.save.gemsToPlace, level, Math.max(1, this.trayRoom())) === "ground") return;
    if (from) this.flyingGems.push({ level, t: Math.random() * -0.2, from });
    else this.addToTray(level);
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

  persist(): boolean {
    // Keep freshly launched gems even while they are just above the water.
    this.save.pit = this.pit.gems.map(gem => ({ level: gem.level, x: Math.round(gem.x), y: Math.round(gem.y) }));
    // Gems still flying to the pool are kept in the tray.
    for (const gem of this.flyingGems) this.addToTray(gem.level);
    this.flyingGems = [];
    this.save.wishStars = this.pit.wishStars;
    this.save.residents = this.residents.map((resident) => ({
      id: resident.id,
      kind: resident.kind.id,
      level: resident.level,
      ...(resident.spy ? { spy: true } : {}),
    }));
    this.save.world = saveWorld(this.world);
    this.save.savedAt = Date.now();
    const saved = this.library.save(this.save);
    this.dirty = false;
    this.saveTimer = 0;
    this.minuteTimer = 0;
    if (this.saveStatus) {
      const time = new Date(this.save.savedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      this.saveStatus.textContent = saved ? `Saved in this browser at ${time}.` : this.library.warning;
    }
    return saved;
  }

  showTipOnce(key: string): void {
    if (this.save.tips.includes(key)) return;
    const tip = TIPS[key];
    if (!tip) return;
    this.save.tips.push(key);
    this.dirty = true;
    this.toast(tip, 8);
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
    if (!this.save.sound) return;
    if (this.audio) {
      if (this.audio.state === "suspended") void this.audio.resume().catch(() => {});
      return;
    }
    const audioWindow = window as unknown as { webkitAudioContext?: typeof AudioContext };
    const AudioCtor = window.AudioContext ?? audioWindow.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      this.audio = new AudioCtor();
    } catch {
      this.audio = null;
    }
  }

  musicBiome(): Biome {
    if (this.scene === "dig") return "mine";
    if (this.game) return this.game.kind === "defense" ? "emerald" : "muddy";
    const pos = this.drivenMachine() ?? this.musicFocus;
    if (!pos) return "garden";
    const region = regionAt(Math.round(pos.x), Math.round(pos.y));
    return region === "village" ? "garden" : region;
  }

  setMusicVolume(level: number): void {
    this.save.musicVolume = level;
    this.jukebox.setVolume(level);
    this.ambient.setVolume(level);
  }

  setMusicMode(mode: SaveData["musicMode"]): void {
    if (this.save.musicMode === mode) return;
    this.save.musicMode = mode;
    if (mode === "auto") this.jukebox.stop();
    else this.ambient.stop();
    this.dirty = true;
  }

  playEffect(id: EffectId, frequency?: number): boolean {
    return this.save.sound && this.effects.play(this.audio, this.save.effectMix, id, frequency);
  }

  toggleSound(): void {
    this.save.sound = !this.save.sound;
    this.dirty = true;
    if (this.save.sound) this.wakeAudio();
    else {
      this.jukebox.stop();
      this.ambient.stop();
      this.effects.stop();
    }
    this.renderHud();
    if (this.scene === "map" && this.mapTab === "music") this.renderBar();
  }

  showMixer(): void {
    if (this.mixer?.open) return;
    this.mineInput.reset();
    this.driveDir = null;
    const group = this.scene === "dig" ? "Mine" : this.scene === "balloons" ? "Balloons"
      : this.scene === "book" || this.scene === "shop" ? "Friends"
      : this.mapTab === "machines" ? "Machines" : this.mapTab === "farm" ? "Garden" : "Gems";
    this.mixer = openMixer(this.root, this.save, group, {
      preview: id => {
        this.wakeAudio();
        return this.playEffect(id);
      },
      music: volume => this.setMusicVolume(volume),
      toggle: () => this.toggleSound(),
      change: () => { this.dirty = true; },
      close: () => {
        this.mixer = undefined;
        if (this.destroyed) return;
        this.persist();
        if (this.scene === "map" && this.mapTab === "music") this.renderBar();
        if (this.scene === "dig" || this.scene === "game") this.canvas.focus({ preventScroll: true });
      },
    });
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

  burstAt(tile: Pos, kind: Particle["kind"], color: string, count: number, up = 10): void {
    if (this.scene !== "map") return;
    const p = this.camera.toScreen(this.screenOf(tile.x, tile.y));
    this.burst(p.x, p.y - up * this.camera.zoom, kind, color, count);
  }

  // ---------- saving ----------

  // A save panel like Cookie Clicker's: it saves by itself in this browser,
  // and you can also copy a save code, paste one back, or use a save file.
  buildSavePanel(): void {
    const summary = el("summary", "fga-saves__summary", "Save & share world");
    const note = el(
      "p",
      "fga-saves__note",
      "Send a copy to a friend. They can import it with their own character and send a new copy back. Each import creates a separate world.",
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
        this.toast(this.persist() ? "Saved in this browser." : this.library.warning);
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
    this.saveBox.value = this.library.shareWorld(this.library.selectedWorld);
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
      const blob = new Blob([this.library.shareWorld(this.library.selectedWorld)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const day = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `fairy-garden-world-${day}.json`;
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
    if (this.destroyed) return;
    try {
      const slot = this.library.importWorld(text);
      this.library.selectedWorld = slot.id;
      this.menu();
    } catch (e) {
      this.toast(e instanceof Error ? e.message : `Couldn't read ${source}.`, 4);
    }
  }

  get player() {
    return this.library.characters.find(c => c.id === this.library.selectedCharacter)!;
  }

  showAtlas(view: AtlasView): void {
    this.driveDir = null;
    this.atlasPanel = openAtlas(this.root, this.save, this.world, view, () => this.trayRoom(),
      () => { this.dirty = true; this.playEffect("ready"); },
      () => {
        this.atlasPanel = undefined;
        if (this.destroyed) return;
        this.persist();
        this.renderHud();
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      });
  }

  // ---------- scenes and buttons ----------

  setScene(scene: Scene): void {
    this.scene = scene;
    this.forestTool = null;
    if (scene !== "game") this.game = null;
    this.mineInput.reset();
    this.driveDir = null;
    if (scene !== "map") this.stopDriving(false);
    if (scene === "map" && this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
    if (scene === "map" || scene === "shop" || scene === "dig" || scene === "balloons") {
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
    const found = DESIGNS.filter((design) => designFound(this.world, design.kind)).length;
    stats.append(
      stat("Wish stars", String(this.pit.wishStars), `next in ${plural(toNext, "merge")}`),
      stat("Sparkle", String(this.sparkle())),
      stat("Metal bits", String(this.save.metal)),
      stat("Wood", String(this.world.wood)),
      stat("Plans", String(this.world.plans)),
      stat("Blueprints", `${found}/${DESIGNS.length}`),
      stat("Machines", String(this.world.machines.length)),
      stat("Merges", String(this.save.gemMerges + this.save.friendMerges)),
    );
    const sound = this.button(this.save.sound ? "Sound on" : "Sound off", () => this.toggleSound(), "fga-button fga-button--small");
    sound.setAttribute("aria-pressed", String(this.save.sound));
    const buttons = el("div", "fga-row");
    buttons.append(sound, this.button("Sound mixer", () => this.showMixer(), "fga-button fga-button--small"));
    const world = this.library.worlds.find(w => w.id === this.library.selectedWorld)!;
    const switcher = this.button("Switch", this.menu, "fga-button fga-button--small");
    switcher.setAttribute("aria-label", "Switch character or world");
    const profile = el("div", "fga-profile");
    profile.append(el("strong", "", this.player.name), el("span", "", world.name), switcher);
    this.hud.append(profile);
    if (this.library.warning) this.hud.append(el("small", "fga-save-warning", this.library.warning));
    this.hud.append(stats, buttons);
  }

  renderBar(): void {
    if (this.scene !== "map" || this.mapTab !== "build") {
      this.buildTool = null;
      this.roadStart = null;
    }
    if (this.scene !== "map" || this.mapTab !== "farm") this.watchingTruck = null;
    if (this.scene !== "map" || this.mapTab !== this.upgradePanel) this.upgradePanel = null;
    this.refreshUpgrades = undefined;
    this.refreshBuild = undefined;
    this.refreshSong = undefined;
    this.refreshFarm = undefined;
    const previous = this.bar.querySelector<HTMLElement>(".fga-shop");
    if (previous && this.bar.dataset.panel) this.scrollPositions.set(this.bar.dataset.panel, previous.scrollTop);
    this.bar.replaceChildren();
    this.bar.dataset.scene = this.scene;
    this.bar.dataset.panel = this.upgradePanel ? "upgrades"
      : this.scene === "map" ? this.mapTab : this.scene === "shop" ? "shop-" + this.shopTab : this.scene;
    this.renderToolbar();
    switch (this.scene) {
      case "game":
        this.renderGameBar();
        break;
      case "map":
        this.renderMapBar();
        break;
      case "shop":
        this.renderShopBar();
        break;
      case "dig":
        this.renderDigBar();
        break;
      case "balloons":
        this.renderBalloonBar();
        break;
      case "book":
        this.renderBookBar();
        break;
    }
    const list = this.bar.querySelector<HTMLElement>(".fga-shop");
    if (list) list.scrollTop = this.scrollPositions.get(this.bar.dataset.panel) ?? 0;
  }

  collectGems(tile?: Pos): void {
    const gems = carryByHand(this.world, this.trayRoom(), tile);
    if (!gems.length) return this.toast("Free up space in the gem tray first.");
    if (tile) this.handleWorldEvents([{ kind: "harvest", x: tile.x, y: tile.y, gems }]);
    else {
      for (const level of gems) this.receive(level);
      this.playEffect("harvest");
    }
    this.dirty = true;
    this.renderBar();
  }

  renderGemTray(): HTMLDivElement {
    const chips = el("div", "fga-chips");
    chips.setAttribute("aria-label", "Gem tray: harvested gems waiting for the chute");
    const chute = this.button(
      this.save.autoDrop ? "Gem chute: on" : "Gem chute: off",
      () => this.toggleChute(),
      `fga-chip fga-chip--chute${this.save.autoDrop ? " fga-chip--selected" : ""}`,
    );
    chute.setAttribute("aria-pressed", String(this.save.autoDrop));
    chips.append(chute);
    const loose = looseGems(this.world);
    if (loose && !this.world.machines.some(m => m.kind === "truck" && m.auto && this.driverOf(m))) {
      chips.append(this.button(`Collect piles (${loose})`, () => this.collectGems(), "fga-button fga-button--small fga-button--buy"));
    }
    if (this.save.chuteRank === MAX_CHUTE) {
      const select = el("select", "fga-button fga-button--small");
      select.setAttribute("aria-label", "Chute merge target");
      select.append(new Option("Merge waiting triples", "-1"), new Option("Launch only", "0"));
      GEM_LADDER.forEach((gem, i) => {
        if (i > 0) select.append(new Option(`Merge to ${gem.name}`, String(i)));
      });
      select.append(new Option("Merge to wish stars", String(TOP_GEM + 1)));
      select.value = String(this.save.chuteTarget);
      select.disabled = !this.save.autoDrop;
      select.addEventListener("change", () => {
        this.save.chuteTarget = Number(select.value);
        this.dirty = true;
        this.toast(this.save.chuteTarget > 0 ? "Smaller gems wait for a triple. You can still spend them in the Shop." :
          this.save.chuteTarget === 0 ? "Launching all gems directly." : "Matching triples merge before single gems launch.");
        this.canvas.focus({ preventScroll: true });
      });
      chips.append(select);
    } else {
      chips.append(this.button("Upgrade chute", () => {
        this.forestTool = null;
        this.mapTab = "forestry";
        this.scrollPositions.set("forestry", 0);
        this.renderBar();
      }, "fga-button fga-button--small fga-button--splash"));
    }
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
    if (!any) chips.append(el("span", "fga-hint", "Delivered gems wait here for the chute."));
    return chips;
  }

  renderToolbar(): void {
    this.toolbar.hidden = this.scene !== "map";
    if (this.toolbar.hidden) return;
    const camera = this.camera;
    const tool = (label: string, action: () => void, active?: boolean) => {
      const button = this.button(label, () => {
        action();
        this.renderToolbar();
        this.canvas.focus({ preventScroll: true });
      }, "fga-button fga-button--small" + (active ? " fga-tab--on" : ""));
      if (active !== undefined) button.setAttribute("aria-pressed", String(active));
      return button;
    };
    const minus = tool("−", () => camera.setZoom(camera.zoom - 0.25));
    const plus = tool("+", () => camera.setZoom(camera.zoom + 0.25));
    minus.disabled = camera.zoom <= MIN_ZOOM;
    plus.disabled = camera.zoom >= MAX_ZOOM;
    minus.setAttribute("aria-label", "Zoom out");
    plus.setAttribute("aria-label", "Zoom in");
    const row = el("div", "fga-row");
    row.append(minus, el("strong", "fga-zoom", Math.round(camera.zoom * 100) + "%"), plus,
      tool("Whole planet", () => {
        this.watchingTruck = null;
        this.musicFocus = null;
        camera.centerOn({ x: 390, y: 300 }, MIN_ZOOM);
      }),
      tool("Gem flowers", () => {
        this.watchingTruck = null;
        this.musicFocus = { x: 11, y: 2 };
        camera.centerOn(this.screenOf(11, 2), 2.5);
      }),
      tool("Home", () => {
        this.watchingTruck = null;
        this.musicFocus = null;
        camera.centerOn(globePoint(7.5, 7.5), 1);
      }),
      tool(camera.labels ? "Hide labels" : "Show labels", () => { camera.labels = !camera.labels; }, !camera.labels));
    this.toolbar.replaceChildren(row);
    const machine = this.drivenMachine();
    if (!machine) return;
    const land = el("div", "fga-row");
    land.append(tool("Machine tool", () => this.chooseLandTool(null), this.landTool === null));
    for (const id of Object.keys(LAND_TOOLS) as LandTool[]) {
      land.append(tool(LAND_TOOLS[id], () => this.chooseLandTool(id), this.landTool === id));
    }
    land.append(tool("Stop driving", () => this.stopDriving(true)));
    this.toolbar.append(land, el("p", "fga-shop__note", this.landTool
      ? "Click a gold tile next to you, or press Space to shape the tile ahead. Use arrows to drive."
      : machine.kind === "truck" ? "Drive onto a gem pile and press Space to load. Press Space beside the pool to unload."
      : "Drive with the arrow keys. Press Space to work, or choose a land tool."));
  }

  shapeTile(machine: Machine, x: number, y: number): void {
    if (!this.landTool || this.driving !== machine.id) return;
    const error = shapeLand(this.world, machine, this.landTool, x, y);
    if (error) return this.toast(error);
    this.dirty = true;
    this.rangeTimer = 0;
    if (this.landTool === "extend") this.landAdded += 1;
    this.animateDig(machine, { x, y });
    if (this.mapTab === "terraform") this.renderBar();
    this.burstAt({ x, y }, "sparkle", "#ffdd6a", 9);
    this.playEffect("terraform");
    this.toast(this.landTool === "extend" ? "New land! Drive onto it to keep building." : "Land shaped!");
  }

  themeButton(id: string): HTMLButtonElement {
    const theme = THEMES.find((item) => item.id === id);
    const name = findCreatureKind(id).name;
    const playing = this.jukebox.playing === id;
    const unlocked = this.save.found.includes(id);
    const caption = unlocked ? `${playing ? "■ Stop" : "▶"} ${name} · ${theme?.title}` : `🔒 Find ${name}`;
    const node = this.button(caption, async () => {
      if (playing) this.jukebox.stop();
      else {
        if (!this.save.sound) return this.toast("Turn Sound on to play the jukebox.");
        this.setMusicMode("jukebox");
        this.wakeAudio();
        const started = await this.jukebox.play(this.audio, id, this.save.found);
        if (this.destroyed) return;
        if (!started && this.save.sound && this.save.musicMode === "jukebox" && !this.jukebox.playing) this.toast("Couldn’t play that tune. Check your browser’s audio settings.");
      }
      this.renderBar();
    }, "fga-button fga-button--small" + (playing ? " fga-tab--on" : ""));
    node.disabled = !unlocked;
    node.setAttribute("aria-pressed", String(playing));
    return node;
  }

  renderJukebox(list: HTMLDivElement): void {
    const modes = el("div", "fga-row");
    for (const mode of ["auto", "jukebox"] as const) {
      const active = this.save.musicMode === mode;
      const button = this.button(mode === "auto" ? "Auto" : "Jukebox", () => {
        this.setMusicMode(mode);
        this.renderBar();
      }, "fga-button fga-button--small" + (active ? " fga-tab--on" : ""));
      button.setAttribute("aria-pressed", String(active));
      modes.append(button);
    }
    const auto = this.save.musicMode === "auto";
    if (auto) {
      const skip = this.button("Next song", () => this.ambient.skip(), "fga-button fga-button--small");
      skip.disabled = !this.save.sound;
      modes.append(skip);
    }
    list.append(modes, el("p", "fga-guide__text", !this.save.sound ? "Turn Sound on to hear music."
      : auto ? "Auto shuffles all your friends’ songs, with fades and quiet breaks. Choose a song below to loop it."
      : "Jukebox loops one theme. Choose Auto to shuffle all unlocked songs."));
    const now = el("div", "fga-now");
    now.setAttribute("role", "status");
    list.append(now);
    this.refreshSong = () => {
      const id = auto ? this.ambient.playing : this.jukebox.playing;
      if (now.dataset.track === (id ?? "")) return;
      now.dataset.track = id ?? "";
      const theme = THEMES.find(item => item.id === id);
      now.replaceChildren();
      if (theme) {
        const kind = findCreatureKind(theme.id);
        const art = el("canvas", "fga-portrait");
        art.width = art.height = 112;
        const ctx = art.getContext("2d");
        if (ctx) drawCreature(ctx, this.wearing(kind), 56, 90, 22, this.time, { hop: 0, facing: 1, happy: true });
        const text = el("div", "");
        text.append(el("strong", "", theme.title), el("p", "fga-shop__note", `♫ ${kind.name} · ${auto ? "Auto" : "Looping"}`));
        now.append(art, text);
      } else now.textContent = !this.save.sound ? "Sound off" : auto ? "A quiet moment between songs…" : "Choose a song";
    };
    this.refreshSong();
    const volume = el("input", "");
    volume.type = "range";
    volume.min = "0";
    volume.max = "100";
    volume.value = String(Math.round(this.save.musicVolume * 100));
    const value = el("span", "", volume.value + "%");
    volume.addEventListener("input", () => {
      this.wakeAudio();
      this.setMusicVolume(Number(volume.value) / 100);
      value.textContent = volume.value + "%";
      this.dirty = true;
    });
    const label = el("label", "fga-chip", "Music volume");
    volume.setAttribute("aria-label", "Music volume");
    label.append(volume, value);
    list.append(label, el("p", "fga-shop__note", "Discover a friend to unlock their tune here and in the Friend book."));
    for (const theme of THEMES) list.append(this.themeButton(theme.id));
  }

  renderMapBar(): void {
    const places = el("div", "fga-row");
    const openPanel = (panel: "terraform" | "games" | "forestry" | "farm" | "build", label: string) => {
      const button = this.button(label, () => {
        this.forestTool = null;
        this.mapTab = panel;
        this.upgradePanel = null;
        if (panel === "terraform" && this.driving !== null) this.landTool = "extend";
        this.renderBar();
      }, "fga-button fga-button--small fga-" + panel);
      button.setAttribute("aria-pressed", String(this.mapTab === panel));
      return button;
    };
    places.append(
      this.button("World atlas", () => this.showAtlas("islands"), "fga-button fga-button--small fga-atlas-open"),
      this.button("Gem works", () => this.showAtlas("circuits"), "fga-button fga-button--small fga-works-open"),
      this.button("Shop", () => this.setScene("shop"), "fga-button fga-button--primary fga-button--small"),
      openPanel("terraform", "Terraform"),
      openPanel("forestry", "Forestry"),
      openPanel("games", "Area games"),
      openPanel("farm", "Gem farm"),
      openPanel("build", "Belts & roads"),
      this.button("Dig in the mine", () => this.enterDig(), "fga-button fga-button--small"),
      this.button("Friend book", () => this.setScene("book"), "fga-button fga-button--small"),
    );
    if (this.save.basket.length > 0) {
      places.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
    }
    places.append(
      this.button(this.stirWait > 0 ? `Stir the pool (${Math.ceil(this.stirWait)}s)` : "Stir the pool", () => this.stirPool(),
        `fga-button fga-button--small${this.stirWait > 0 ? " fga-button--waiting" : ""}`),
    );

    const tabs = el("div", "fga-row fga-tabs");
    const tab = (id: MapTab, label: string): HTMLButtonElement => {
      const node = this.button(label, () => {
        this.forestTool = null;
        this.mapTab = id;
        this.upgradePanel = null;
        this.renderBar();
      }, `fga-button fga-button--small fga-tab${this.mapTab === id ? " fga-tab--on" : ""}`);
      node.setAttribute("aria-pressed", String(this.mapTab === id));
      return node;
    };
    tabs.append(tab("workshop", "Workshop"), tab("machines", `Machines (${this.world.machines.length})`),
      tab("friends", "Friends"), tab("music", "♫ Jukebox"));
    const list = el("div", "fga-shop");
    if (this.upgradePanel) {
      this.refreshUpgrades = renderUpgrades(list, this.world, this.save, this.upgradePanel,
        () => this.closeUpgrades(), key => this.buyFarmUpgrade(key));
    }
    else if (this.mapTab === "terraform") this.renderTerraform(list);
    else if (this.mapTab === "forestry") this.renderForestry(list);
    else if (this.mapTab === "games") this.renderAreaGames(list);
    else if (this.mapTab === "build") this.renderBuild(list);
    else if (this.mapTab === "farm") {
      this.addUpgradeLink(list, "farm");
      const lemon = soilUnlocked(this.save, 2);
      list.append(this.button(lemon ? "Grow new colors · Paint gem soil" : "Grow Lemon gems · Sail to Pine Key",
        () => this.showAtlas(lemon ? "soil" : "islands"), "fga-button fga-button--small fga-works-open"));
      this.refreshFarm = renderFarm(list, this.world, this.trayRoom(), {
        locate: p => this.locate(p),
        build: () => {
          this.mapTab = "build";
          this.renderBar();
        },
        collect: () => { this.wakeAudio(); this.collectGems(); },
        follow: id => {
          this.watchingTruck = id;
          if (id !== null) {
            this.stopDriving(true);
            this.camera.setZoom(Math.max(1.75, this.camera.zoom));
          }
          this.refreshFarm?.(this.trayRoom());
          this.renderToolbar();
        },
        watching: () => this.watchingTruck,
        status: truck => this.machineStatus(truck),
      });
    }
    else if (this.mapTab === "workshop") this.renderWorkshop(list);
    else if (this.mapTab === "machines") this.renderMachines(list);
    else if (this.mapTab === "music") this.renderJukebox(list);
    else this.renderFriends(list);

    const keys = el("p", "fga-keys");
    keys.innerHTML =
      "Keys: <kbd>arrows</kbd> move the cursor · <kbd>Enter</kbd> act · <kbd>Tab</kbd> next machine · <kbd>D</kbd> drive · <kbd>A</kbd> auto · <kbd>Esc</kbd> back · <kbd>P</kbd> shop · <kbd>M</kbd> mine · <kbd>B</kbd> book · <kbd>T</kbd> balloons · <kbd>C</kbd> chute";
    this.bar.append(this.renderGemTray(), places, tabs, list, keys);
  }

  locate(tile: Pos): void {
    this.watchingTruck = null;
    this.stopDriving(true);
    this.select(null);
    this.cursor = { x: tile.x, y: tile.y };
    this.camera.centerOn(this.screenOf(tile.x, tile.y), Math.max(1.75, this.camera.zoom));
    this.renderToolbar();
    this.canvas.focus({ preventScroll: true });
  }

  renderBuild(list: HTMLDivElement): void {
    const row = el("div", "fga-row");
    const tools = { gem: "Gem belt", freight: "Freight belt", road: "Road", remove: "Remove" } as const;
    for (const id of Object.keys(tools) as (keyof typeof tools)[]) {
      const active = this.buildTool === id;
      const button = this.button(tools[id], () => {
        this.stopDriving(true);
        this.select(null);
        this.roadStart = null;
        this.buildTool = active ? null : id;
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, "fga-button fga-button--small" + (active ? " fga-tab--on" : ""));
      button.setAttribute("aria-pressed", String(active));
      row.append(button);
    }
    const help = el("p", "fga-guide__text");
    const cost = el("strong", "fga-guide__title");
    const status = el("div", "fga-mine-guide");
    const sites = el("div", "fga-sites");
    list.append(row, this.button("Splitters & circuits", () => this.showAtlas("circuits"), "fga-button fga-button--small fga-works-open"),
      help, cost, status, sites, el("p", "fga-shop__note",
      "Muddy Meadows excavators dig up construction plans. Each replaces one metal bit automatically. Esc cancels placement."));
    const rows = new Map<typeof this.world.belts[number], HTMLButtonElement>();
    this.refreshBuild = () => {
      const w = this.world;
      const tool = this.buildTool;
      let units = 0;
      if (tool === "road") {
        const route = roadPath(w, this.roadStart ?? this.cursor, this.cursor);
        units = (route?.filter(t => !roadAt(w, t.x, t.y)).length ?? 0) * ROAD_COST;
        help.textContent = this.roadStart
          ? "Click the last tile to pave the highlighted route. Click the start again for one tile."
          : "Click open grass or mud to start a road. Choose a second tile to finish. Machines take the fastest route.";
      } else if (tool === "remove") {
        help.textContent = "Click a road you placed or the arm at a belt’s start. Loaded belts finish deliveries first. No refund.";
      } else if (tool) {
        units = BELT_COST;
        help.textContent = tool === "gem"
          ? w.upgrades.seeders
            ? "Click near crops. The arm plants, feeds and harvests within two tiles. Gold shows its reach."
            : "Click near crops. The arm picks ripe flowers within two tiles and moves gems to the pool. Gold shows its reach."
          : "Click beside the shed, a dig site or a logging route. The arm unloads wood and blueprint pieces within two tiles.";
      } else help.textContent = "Choose a belt to place an inserter. A dwarf builds the route and wires the arm. Roads speed up trips.";
      cost.textContent = units ? `Build for ${quote(w, units).label}` : `${BELT_COST} per belt · ${ROAD_COST} per new road tile`;
      const speed = 1.5 + 0.25 * Math.max(w.roads.meadows, w.roads.valley);
      status.textContent = `${w.plans} plans · ${this.save.metal} metal · ${w.paths.size} road tiles at ×${speed} · ${w.belts.length} belts at ${beltSpeed(w)} tiles/s`;
      for (const [b, button] of rows) if (!w.belts.includes(b)) {
        button.remove();
        rows.delete(b);
      }
      for (const b of w.belts) {
        let node = rows.get(b);
        if (!node) {
          node = this.button("", () => {
            this.buildTool = null;
            this.roadStart = null;
            this.locate(b);
            this.renderBar();
          }, "fga-button fga-button--small");
          rows.set(b, node);
          sites.append(node);
        }
        const dwarf = builder(w, b);
        const name = this.residents.find(r => r.id === dwarf?.id)?.kind.name;
        node.textContent = `${b.kind === "gem" ? "Gem" : "Freight"} (${b.x}, ${b.y}) · ${name ? name + " · " : ""}${buildStatus(w, b)}`;
      }
    };
    this.refreshBuild();
  }

  placeTransport(x: number, y: number): void {
    const w = this.world;
    const tool = this.buildTool;
    if (!tool) return;
    let note = "";
    let cost = 0;
    if (tool === "remove") {
      const belt = w.belts.find(b => b.x === x && b.y === y);
      const reason = belt ? removeBelt(w, x, y) : removeRoad(w, x, y);
      if (reason) return this.toast(reason);
      note = belt?.draining ? "Finishing the last deliveries." : "Removed.";
    } else if (tool === "road") {
      const route = roadPath(w, this.roadStart ?? { x, y }, { x, y });
      if (!route) return this.toast("No open path. Try grass or mud away from workers and obstacles.");
      if (!this.roadStart) {
        this.roadStart = { x, y };
        this.refreshBuild?.();
        return this.toast("Click the end of your road. Click here again for a single tile.");
      }
      const tiles = route.filter(t => !roadAt(w, t.x, t.y));
      cost = tiles.length * ROAD_COST;
      if (!cost) return this.toast("That road already exists.");
      if (cost > w.plans + this.save.metal) return this.toast("Choose a shorter road or gather more metal or plans.");
      for (const t of tiles) buildRoad(w, t.x, t.y);
      this.roadStart = null;
      note = `Paved ${plural(tiles.length, "tile")}. Pick the next start or press Esc.`;
    } else {
      if (!this.crew().dwarfs) return this.toast("Recruit a dwarf in the shop to wire a belt.");
      cost = BELT_COST;
      if (cost > w.plans + this.save.metal) return this.toast(`You need ${BELT_COST} metal or plans in total.`);
      const reason = placeBelt(w, tool, x, y);
      if (reason) return this.toast(reason);
      note = "Queued for a dwarf. The arm will start when wiring is complete.";
      this.buildTool = null;
    }
    const price = quote(w, cost);
    w.plans -= price.plans;
    this.save.metal -= price.metal;
    this.playEffect("road");
    this.dirty = true;
    this.renderHud();
    this.renderBar();
    this.toast(note);
  }

  renderForestry(list: HTMLDivElement): void {
    const current = chuteSetting(this.save.chuteRank);
    const next = CHUTES[this.save.chuteRank + 1];
    const note = (line: string) => list.append(el("p", "fga-guide__text", line));
    list.append(el("strong", "fga-guide__title", `Gem chute · ${current.name} · ${this.world.wood} wood`));
    const upgrades = el("div", "fga-chute-stages");
    CHUTES.forEach((stage, rank) => {
      const item = el("div", "fga-chute-stage");
      const current = rank === this.save.chuteRank;
      item.dataset.current = String(current);
      const icon = el("canvas", "");
      icon.width = 128;
      icon.height = 84;
      icon.setAttribute("aria-hidden", "true");
      const pen = icon.getContext("2d");
      if (pen) {
        pen.scale(3, 3);
        drawChute(pen, 64 / 3, 16, rank, 0, null, undefined, rank <= this.save.chuteRank);
      }
      item.append(icon, el("strong", "", ["Starter", "4/sec", "12/sec", "Merge"][rank]!),
        el("span", "", current ? "Equipped" : rank < this.save.chuteRank ? "Built" : `${stage.cost} wood`));
      upgrades.append(item);
    });
    list.append(upgrades);
    if (next) {
      const ready = this.world.wood >= next.cost;
      const effect = this.save.chuteRank + 1 === MAX_CHUTE ? "Merge triples before launch" : `${Math.round(1 / next.interval)} gems per second`;
      note(`Next upgrade · ${effect}.${ready ? "" : ` Gather ${next.cost - this.world.wood} more wood.`}`);
      list.append(this.button(`${next.name} · ${next.cost} wood`, () => this.upgradeChute(),
        "fga-button fga-button--small " + (ready ? "fga-button--buy" : "fga-button--waiting")));
    } else note("Maxed · 12 gems per second. Choose a merge target beside the chute to hold smaller gems for triples.");

    const truck = this.world.machines.find(m => m.kind === "logger");
    const actions = el("div", "fga-row");
    const tool = (id: ForestTool, label: string) => {
      const active = this.forestTool === id;
      const button = this.button(label, () => {
        this.select(null);
        this.forestTool = active ? null : id;
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, "fga-button fga-button--small " + (active ? "fga-tab--on" : "fga-forestry"));
      button.setAttribute("aria-pressed", String(active));
      actions.append(button);
    };
    tool("plant", "Plant trees");
    tool("cut", "Cut by hand");
    if (truck) tool("truck", "Send truck");
    list.append(actions);
    const hints = {
      plant: "Tap open grass or mud to plant a free sapling. It takes 30 seconds to grow.",
      cut: "Click any mature tree for 1 wood, including the original trees. The ground stays open.",
      truck: "Click a mature tree. The truck will cut it and bring 3 wood to the workshop.",
    };
    note(this.forestTool ? hints[this.forestTool] + " Esc ends the tool." : "Plant on grass or mud. Cut any mature tree for 1 wood by hand or 3 with a truck.");
    if (truck) {
      note(`Pinecone Logging Truck · ${this.machineStatus(truck)}${truck.logs ? ` · ${truck.logs} wood on board` : ""}. Auto harvests trees you plant. Use Send truck for scenery trees.`);
      list.append(this.button(truck.auto ? "Turn truck Auto off" : "Turn truck Auto on", () => {
        this.forestTool = null;
        this.toggleAuto(truck);
      }, "fga-button fga-button--small"));
    } else if (this.world.printing?.kind === "logger") {
      note(`Printing Pinecone Logging Truck · ${Math.floor(this.world.printing.t * 100)}%`);
    } else if (designFound(this.world, "logger")) {
      list.append(this.button(`Print logging truck · ${printCost(this.world, "logger")} metal`,
        () => this.printMachine("logger"), "fga-button fga-button--small fga-button--splash"));
    } else note("Complete the Tumble Tiller blueprint to unlock the logging truck too.");
  }

  workForest(tool: ForestTool, x: number, y: number): void {
    if (tool === "truck") {
      const truck = this.world.machines.find(m => m.kind === "logger");
      if (!truck || truck.logs || truck.job?.kind === "log") return this.toast("Let the truck finish this load first.");
      if (treeAt(this.world, x, y) !== 1) return this.toast("Choose a fully grown tree.");
      if (!orderMachine(this.world, truck, x, y, this.trayRoom())) return this.toast("The truck needs a clear path to the tree.");
      this.syncWalkers();
      this.toast("Truck dispatched! Watch for the wood delivery at the workshop.");
    } else {
      const error = tool === "plant" ? plantTree(this.world, x, y) : cutTree(this.world, x, y);
      if (error) return this.toast(error);
      this.burstAt({ x, y }, "sparkle", tool === "plant" ? "#58ba79" : "#d79755", 8);
      this.playEffect(tool === "plant" ? "sapling" : "chop");
      this.toast(tool === "plant" ? "Sapling planted! Pick another open tile or press Esc." : `+1 wood · ${this.world.wood} in the workshop.`);
    }
    this.dirty = true;
    this.rangeTimer = 0;
    this.renderHud();
    this.renderBar();
  }

  chooseLandTool(tool: LandTool | null): void {
    this.landTool = tool;
    if (this.mapTab === "terraform") this.renderBar();
  }

  renderTerraform(list: HTMLDivElement): void {
    const title = (step: number, label: string) => list.append(el("p", "fga-guide__title", `${step} / 3 · ${label}`));
    const note = (line: string) => list.append(el("p", "fga-guide__text", line));
    const machine = this.drivenMachine();
    if (!machine) {
      list.append(this.button("Auto expansion · Gem works", () => this.showAtlas("land"), "fga-button fga-button--small fga-works-open"));
      title(1, "Pick a machine");
      const printing = this.world.printing;
      if (!this.world.machines.length) {
        if (printing) {
          note(`Printing ${findDesign(printing.kind).name} · ${Math.floor(printing.t * 100)}%. Pick it here when it's ready.`);
          const progress = el("progress", "fga-guide__progress");
          progress.value = printing.t;
          progress.setAttribute("aria-label", "Printing your first machine");
          list.append(progress);
          return;
        }
        const design = DESIGNS.find(d => designFound(this.world, d.kind));
        if (!design) {
          const need = findDesign("tiller").pieces;
          note(`Tumble Tiller blueprint · ${this.world.pieces.tiller}/${need} at the printer. Click a dig spot three times or let your Muddy Meadows friends dig. The cart delivers the pieces.`);
          list.append(this.button("Show dig spots", () => {
            const spot = this.world.spots[0] ?? BUILDINGS.shed;
            this.musicFocus = spot;
            this.camera.centerOn(this.screenOf(spot.x, spot.y), 2);
            this.renderToolbar();
          }, "fga-button fga-button--splash"));
          return;
        }
        const cost = printCost(this.world, design.kind);
        const check = canPrint(this.world, design.kind, this.save.metal, this.crew().dwarfs);
        note(check === "noDwarfs" ? "Recruit a dwarf in the Shop to run the printer."
          : check === "metal" ? `You have ${this.save.metal} metal. Dig in the mine for ${cost - this.save.metal} more.`
          : "You need one machine. Print it here, then choose it to take the wheel.");
        const print = this.button(`Print ${design.name} · ${cost} metal`, () => this.printMachine(design.kind), "fga-button fga-button--buy");
        print.disabled = check !== "ok";
        list.append(print);
        return;
      }
      note("Any machine works. Taking the wheel turns off Auto and cancels its current job.");
      for (const item of this.world.machines) {
        const design = findDesign(item.kind);
        const pick = this.button(`Drive ${design.name} #${item.id}${item.auto ? " · Auto" : ""}`, () => {
          this.startDriving(item);
          this.canvas.focus({ preventScroll: true });
        }, "fga-button fga-button--small fga-guide__pick");
        pick.style.borderLeftColor = design.color;
        list.append(pick);
      }
      return;
    }

    const row = el("div", "fga-row");
    const tool = this.landTool;
    const at = { x: Math.round(machine.x), y: Math.round(machine.y) };
    const targets = tool ? neighbors(at.x, at.y).filter(p => canShapeLand(this.world, machine, tool, p.x, p.y)) : [];
    this.shorePath = tool === "extend" ? shoreRoute(this.world, machine) : null;
    const next = this.shorePath?.[0];
    if (this.landAdded) {
      list.append(el("strong", "fga-guide__win", `✓ ${plural(this.landAdded, "tile")} added · Drive onto new land to expand again or choose Gem field to plant here.`));
    }
    if (tool === "extend" && !targets.length && next) {
      const facing = facingFor(next.x - at.x, next.y - at.y);
      const hint = { se: "Right →", sw: "Down ↓", nw: "Left ←", ne: "Up ↑" }[facing];
      title(2, "Drive to water");
      note(`Follow the blue trail to the coast. Press the ${hint} arrow key or use the blue button.`);
      const drive = this.button(`Drive one step · ${hint}`, () => {
        driveStep(this.world, machine, facing);
        this.canvas.focus({ preventScroll: true });
      }, "fga-button fga-button--splash");
      drive.disabled = machine.path.length > 0;
      row.append(drive);
    } else if (tool && targets.length) {
      title(3, tool === "extend" ? "Add land" : LAND_TOOLS[tool]);
      note(tool === "extend" ? "Click a gold water tile to turn it into grass. You can also use the button below." : "Click a gold tile beside your machine to shape it.");
      for (const target of targets) {
        const dir = facingFor(target.x - at.x, target.y - at.y);
        const arrow = { se: "→", sw: "↓", nw: "←", ne: "↑" }[dir];
        row.append(this.button(`${LAND_TOOLS[tool]} ${arrow}`, () => {
          this.shapeTile(machine, target.x, target.y);
          this.canvas.focus({ preventScroll: true });
        }, "fga-button fga-button--buy"));
      }
    } else {
      title(2, "Find a tile");
      note(machine.path.length ? "Stop for a moment to use your tool." : tool === "extend"
        ? "No reachable shoreline. Clear obstacles or pick a different machine."
        : "Drive next to an open tile. Choose Add land below the map to expand the shore.");
    }
    row.append(this.button("Change machine", () => this.stopDriving(false), "fga-button fga-button--small"));
    list.append(row);
    note(`${findDesign(machine.kind).name} #${machine.id} · Esc to stop · A to resume Auto`);
  }

  addUpgradeLink(list: HTMLDivElement, from: "farm" | "workshop"): void {
    this.refreshUpgrades = renderUpgradeLink(list, this.world, this.save, () => {
      this.upgradePanel = from;
      this.renderBar();
      this.bar.querySelector<HTMLButtonElement>(".fga-upgrades-head button")?.focus({ preventScroll: true });
    });
  }

  closeUpgrades(): void {
    this.upgradePanel = null;
    this.renderBar();
    this.bar.querySelector<HTMLButtonElement>(".fga-upgrade-link")?.focus({ preventScroll: true });
  }

  buyFarmUpgrade(key: UpgradeKey): void {
    this.wakeAudio();
    if (!buyUpgrade(this.world, this.save, key)) return;
    const { name, effect } = upgradeOffer(this.world, key);
    this.dirty = true;
    this.playEffect("ready");
    this.toast(`${name} · ${effect}`);
    this.renderHud();
    this.renderBar();
  }

  renderWorkshop(list: HTMLDivElement): void {
    this.addUpgradeLink(list, "workshop");
    const crew = this.crew();
    const available = workshopLevels(this.world, crew.dwarfs);
    if (available < crew.dwarfs) list.append(el("p", "fga-shop__note",
      "Dwarves are building belts. Each returns to mining and printing after wiring an arm."));
    const note = (text: string): void => {
      list.append(el("p", "fga-shop__note", text));
    };
    const printing = this.world.printing;
    if (printing) {
      const design = findDesign(printing.kind);
      note(`Printing a ${design.name}: ${Math.floor(printing.t * 100)}% done.`);
    } else if (crew.dwarfs <= 0) {
      note("Nobody is running the 3D printer. Recruit a pewter dwarf for Dwarf Metal Mountain in the shop.");
    } else {
      note(available ? `The 3D printer is ready. You have ${plural(this.save.metal, "metal bit")}. The dwarfs mine about one every ${Math.round(45 / Math.max(1, available * this.boosts().mountain))} seconds.`
        : "All dwarves are on construction duty. You can queue a print now.");
    }
    const waiting = this.shedTotal();
    if (waiting > 0 || this.world.cart) {
      const cart = this.world.cart ? ` The cart is on its way up with ${plural(this.cartLoad(), "piece")}.` : "";
      note(`${plural(waiting, "blueprint piece")} waiting at the shed in Muddy Meadows.${cart}`);
    }
    const carried = this.carriedTotal();
    if (carried > 0) note(`${plural(carried, "blueprint piece")} riding up the hill in your machines.`);
    for (const design of DESIGNS) {
      const found = Math.min(design.pieces, piecesFound(this.world, design.kind));
      const atPrinter = Math.min(design.pieces, this.world.pieces[design.kind === "logger" ? "tiller" : design.kind]);
      const row = el("div", "fga-row fga-design");
      const vehicle = design.vehicle ? " (construction vehicle)" : "";
      row.append(el("span", "fga-design__name", `${design.name}${vehicle}`));
      if (!designFound(this.world, design.kind)) {
        const waitingMore = found > atPrinter ? `, ${found - atPrinter} on the way` : "";
        const next = nextDesign(this.world)?.kind === design.kind ? "being dug up now" : found > 0 ? "" : "not found yet";
        row.append(el("span", "fga-hint", `Blueprint ${atPrinter}/${design.pieces} pieces${waitingMore}${next ? `, ${next}` : ""}`));
        list.append(row);
        continue;
      }
      const owned = ownedCount(this.world, design.kind);
      const check = canPrint(this.world, design.kind, this.save.metal, crew.dwarfs);
      const cost = printCost(this.world, design.kind);
      if (check === "max") {
        row.append(el("span", "fga-hint", `✓ ${owned}/${maxCopies(design.kind, this.world)} built`));
      } else {
        const seconds = Math.round(printSeconds(design.kind, available, this.boosts()));
        const label = `Print · ${cost} metal${Number.isFinite(seconds) ? ` · ${seconds}s` : ""}`;
        const ready = check === "ok";
        const node = this.button(label, () => this.printMachine(design.kind), `fga-button fga-button--small${ready ? " fga-button--buy" : " fga-button--waiting"}`);
        node.setAttribute("aria-label", `Print a ${design.name} for ${cost} metal bits`);
        row.append(node);
        if (owned > 0) row.append(el("span", "fga-hint", `${owned}/${maxCopies(design.kind, this.world)} built`));
      }
      list.append(row);
      list.append(el("p", "fga-shop__note fga-design__job", `It ${design.job}.`));
    }
  }

  renderMachines(list: HTMLDivElement): void {
    if (this.world.machines.length === 0) {
      list.append(el("p", "fga-shop__note", "No machines yet. Dig up a whole blueprint, then print it in the Workshop."));
      return;
    }
    for (const home of ["emerald", "muddy"] as const) {
      const drivers = this.driverQueue(home).length;
      const jobs = this.world.machines.filter(machine => machine.auto && driverHome(machine.kind) === home).length;
      const work = home === "muddy" ? "excavators" : "other machines";
      const waiting = jobs > drivers ? ` · Hire ${jobs - drivers} more` : "";
      list.append(el("p", "fga-shop__note", `${REGION_NAMES[home]} · ${Math.min(jobs, drivers)}/${jobs} ${work} staffed${waiting}`));
    }
    list.append(el("p", "fga-shop__note", `${this.roomSummary()}. Click a machine, then a gold tile to send it.`));
    for (const machine of this.world.machines) {
      const design = findDesign(machine.kind);
      const row = el("div", "fga-row fga-design");
      const picked = this.selected?.type === "machine" && this.selected.id === machine.id;
      const number = machine.kind === "truck" && ownedCount(this.world, "truck") > 1 ? ` #${machine.id}` : "";
      row.append(el("span", "fga-design__name", `${design.name}${number} · ${this.machineStatus(machine)}`));
      row.append(
        this.button(picked ? "Picked" : "Pick", () => this.selectMachine(machine), `fga-button fga-button--small${picked ? " fga-tab--on" : ""}`),
        this.button(this.driving === machine.id ? "Stop driving" : "Drive", () => (this.driving === machine.id ? this.stopDriving(true) : this.startDriving(machine)), "fga-button fga-button--small"),
        this.button(machine.auto ? "Auto: on" : "Auto: off", () => this.toggleAuto(machine), `fga-button fga-button--small${machine.auto ? " fga-tab--on" : ""}`),
      );
      list.append(row);
    }
  }

  mergeOptions(friends: Resident[]): HTMLDivElement {
    const row = el("div", "fga-row");
    const shown = new Set<string>();
    const sorted = [...friends].sort((a, b) => a.level - b.level);
    for (const low of sorted) {
      if (shown.has(low.kind.id)) continue;
      const high = [...sorted].reverse().find(other => this.canMerge(low, other));
      if (!high) continue;
      shown.add(low.kind.id);
      row.append(this.button(`Merge ${high.kind.name} ★${low.level} + ★${high.level} → ★${mergedLevel(low.level, high.level)}`,
        () => this.mergeFriends(low, high), "fga-button fga-button--small fga-button--buy"));
    }
    return row;
  }

  renderFriends(list: HTMLDivElement): void {
    const note = (text: string): void => {
      list.append(el("p", "fga-shop__note", text));
    };
    for (const spot of BALLOON_SPOTS) {
      const friends = this.townFriends(spot);
      list.append(el("p", "fga-shop__head", `${REGION_NAMES[spot]} · ${friends.length}/${townCapacity(this.save, this.world, spot)} · ${ABILITY_NAMES[spot]}`));
      note(`${REGION_NAMES[spot]} friends ${ABILITY_TEXT[spot]}.`);
      if (friends.length === 0) {
        note("Nobody lives here yet. Recruit a friend in the shop.");
        continue;
      }
      const groups = new Map<string, Resident[]>();
      for (const resident of friends) {
        const key = `${resident.kind.id}:${resident.level}`;
        groups.set(key, [...(groups.get(key) ?? []), resident]);
      }
      const row = el("div", "fga-row");
      for (const group of groups.values()) {
        const first = group[0];
        if (!first) continue;
        const shades = group.some((resident) => resident.spy) ? " 🕶" : "";
        row.append(el("span", "fga-hint", `${first.kind.name} ★${first.level}${group.length > 1 ? ` ×${group.length}` : ""}${shades}`));
        if (first.kind.id === "unicorn") {
          row.append(this.button(this.world.rockCarrier === null ? "Lift a rock" : "Put rock down", () => {
            this.stopDriving(false);
            this.select({ type: "friend", id: first.id });
            this.toast(this.world.rockCarrier === null ? "Click a boulder for your Unicorn Foal to lift." : "Click empty grass to set the rock down.");
            this.canvas.focus({ preventScroll: true });
          }, "fga-button fga-button--small fga-button--buy"));
        }
      }
      list.append(row, this.mergeOptions(friends));
    }
  }

  renderAreaGames(list: HTMLDivElement): void {
    const room = townRoom(this.save);
    list.append(
      el("p", "fga-guide__title", `${this.roomSummary()} · ${(room - BASE_ROOM) / WIN_ROOM}/3 games won`),
      el("p", "fga-guide__text", `Each first win adds ${WIN_ROOM} permanent spots to every town. Recruit new drivers in the Shop.`),
    );
    const card = (area: BalloonSpot, name: string, goal: string, won: boolean, start: () => void) => {
      const button = this.button("", start, "fga-button fga-game-card fga-game-card--" + area);
      button.append(el("small", "", `${REGION_NAMES[area]} · ${won ? "✓ Won" : "+" + WIN_ROOM + " spots"}`),
        el("strong", "", name), el("span", "", goal));
      list.append(button);
    };
    card("emerald", "Scorch Bug Siege", "Evolve plants and defend the garden with gems.", this.save.defenseWon, () => this.startGame("defense"));
    card("muddy", "Costume Claw", "Time the excavator claw to win a costume.", this.save.clawWon, () => this.startGame("claw"));
    card("mountain", "Mine", "Clear one floor. Bosses appear every three depths.", this.save.deepest >= 1, () => this.enterDig());
    for (const boss of BOSSES) {
      if (this.save.deepest < boss.depth && !(boss.id === CRABBY.id && this.save.crabbyCaught)) continue;
      list.append(this.button(`Rematch ${boss.name} · Depth ${boss.depth}`, () => this.enterDig(boss.depth),
        "fga-button fga-button--small fga-button--splash"));
    }
  }

  startGame(kind: AreaGame["kind"]): void {
    this.gameResult = "";
    this.game = kind === "defense"
      ? { kind, state: createDefense(this.save.bestGem) }
      : { kind, state: createClaw(costumePrizes(this.save.found, this.save.skins)) };
    this.setScene("game");
    this.toast(kind === "defense" ? "Protect the garden from scorch bugs!" : "Catch a prize for your Friend book!");
    this.canvas.focus({ preventScroll: true });
    this.canvas.scrollIntoView({ block: "nearest" });
  }

  renderGameBar(): void {
    const game = this.game;
    if (!game) return;
    const defense = game.kind === "defense";
    const wonBefore = defense ? this.save.defenseWon : this.save.clawWon;
    this.bar.append(el("p", "fga-guide__title", defense ? "Scorch Bug Siege" : "Costume Claw"));
    if (this.gameResult) {
      this.bar.append(el("strong", "fga-guide__win", this.gameResult));
      const prize = game.kind === "claw" && game.state.phase === "won" && game.state.prize;
      if (prize) this.bar.append(this.button("See costume in Friend book", () => {
        this.bookPick = prize.kindId;
        this.setScene("book");
      }, "fga-button fga-button--buy"));
      this.bar.append(this.button("Play again", () => this.startGame(game.kind), "fga-button fga-button--splash"));
    } else {
      this.bar.append(el("p", "fga-guide__text", defense
        ? `Tap a bed to plant, then tap the plant to evolve it. Use 1–7 for the beds and Enter to start or pause. Plants fire copies of your ${gemColor(game.state.gem).name} gems for free.`
        : "Tap or press Space to start. Drop the claw when a prize lights up. Catch a new outfit for a friend or a wish star if you own every available outfit."));
      if (!wonBefore) this.bar.append(el("strong", "fga-guide__win", `First win · +${WIN_ROOM} spots in every town`));
    }
    this.bar.append(this.button("Back to the map", () => this.setScene("map")));
  }

  updateGame(game: AreaGame, dt: number): void {
    if (this.gameResult) return;
    if (game.kind === "defense") stepDefense(game.state, dt);
    else stepClaw(game.state, dt);
    if (game.state.phase !== "won" && game.state.phase !== "lost") return;
    if (game.state.phase === "won") {
      const before = townRoom(this.save);
      if (game.kind === "defense") {
        this.save.defenseWon = true;
        this.gameResult = "Garden defended!";
      } else {
        this.save.clawWon = true;
        const prize = game.state.prize;
        if (prize) {
          const result = unlockSkin(this.save.skins, prize.kindId, prize.skinId, this.pit.wishStars, "claw");
          this.save.skins = result.owned;
          this.gameResult = `${findSkin(prize.skinId).name} unlocked for ${findCreatureKind(prize.kindId).name}!`;
        } else {
          this.pit.wishStars += 1;
          this.gameResult = "You caught a wish star!";
        }
      }
      if (townRoom(this.save) > before) this.gameResult += ` +${WIN_ROOM} spots in every town! ${this.roomSummary()}.`;
      this.playEffect("win");
      this.persist();
      this.renderHud();
    } else {
      this.gameResult = game.kind === "defense" ? "The bugs got through. Try evolving your plants earlier." : "The claw came up empty. Try timing the glow.";
    }
    this.toast(this.gameResult, 6);
    this.renderBar();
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
      this.button("Back to the map", () => this.setScene("map"), "fga-button fga-button--small fga-button--primary"),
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
      note(`You have ${sparkle} sparkle. Click a portrait to recruit at ★1. Every recruit refreshes all three stalls.`);
      if (this.moreRoom()) list.append(this.button(`Play Area games · +${WIN_ROOM} spots per first win`, () => {
        this.mapTab = "games";
        this.setScene("map");
      }, "fga-button fga-button--small fga-button--splash"));
      for (const spot of BALLOON_SPOTS) {
        const kind = findCreatureKind(this.offers[spot]);
        const here = this.townFriends(spot).length;
        const cap = recruitLevelCap(this.save.tied[spot].length);
        const balloons = this.save.tied[spot].length;
        const nextAt = cap < 3 ? ` (${3 - (balloons % 3)} more for ★${cap + 1})` : "";
        const limit = townCapacity(this.save, this.world, spot);
        head(`${REGION_NAMES[spot]} · ${here}/${limit} friends · ${plural(balloons, "balloon")}${nextAt}`);
        if (here >= limit) {
          note(`Full! Merge to make room. ${kind.name} will stay in the shop.`);
          if (spot === "emerald" && upgradeOffer(this.world, "workshop").next) {
            note("Find Workshop expansion in Farm upgrades to add Emerald driver spots.");
          }
          list.append(this.mergeOptions(this.townFriends(spot)));
        }
        const row = el("div", "fga-row");
        for (let level = 1; level <= cap; level += 1) {
          const price = recruitPrice(level, this.residents.length);
          const ready = here < limit && sparkle >= price;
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
        if (resident.level >= MAX_PAID_LEVEL) continue;
        const key = `${resident.kind.id}:${resident.level}`;
        const group = groups.get(key);
        if (group) group.count += 1;
        else groups.set(key, { kind: resident.kind, level: resident.level, count: 1 });
      }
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
      note("Sparkle upgrades go to ★5. Merge any two of the same kind for free on the Friends tab to go higher.");
    } else if (this.shopTab === "stars") {
      note(`You have ${plural(this.pit.wishStars, "wish star")}. Skins are in the Friend book.`);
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
          list.append(row);
          continue;
        }
        row.append(
          buy(`Unlock ${special.name} · ${SPECIAL_COST} ⭐`, this.pit.wishStars >= SPECIAL_COST, () => this.buySpecial(spot),
            `Unlock ${special.name}: ${special.text}. Costs ${SPECIAL_COST} wish stars.`),
        );
        list.append(row);
        note(`${special.name}: ${special.text}.`);
      }
    } else {
      note(`You have ${plural(this.save.metal, "metal bit")}. Pewter dwarfs pave roads with them. The pewter dwarfs mine metal, and so do you in the mine.`);
      for (const route of ROUTES) {
        const level = this.world.roads[route];
        const what =
          route === "meadows"
            ? `the cart takes ${Math.round(cartSeconds(level))} seconds from the shed to the printer`
            : `machines drive ${(1.5 + 0.25 * level).toFixed(2).replace(/\.?0+$/, "")} times as fast on it`;
        head(`${ROUTE_NAMES[route]}: ${ROAD_NAMES[level] ?? ""}, ${what}`);
        const row = el("div", "fga-row");
        const cost = nextRoadCost(level);
        if (cost === null) {
          row.append(el("span", "fga-hint", "Paved in gold. As fast as it gets!"));
        } else {
          row.append(buy(`Pave to ${ROAD_NAMES[level + 1] ?? ""} · ${cost} metal`, this.save.metal >= cost, () => this.paveRoad(route)));
        }
        list.append(row);
      }
    }
    this.bar.append(tabs, list);
  }

  renderBalloonBar(): void {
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
    row.append(this.button("Done", () => this.setScene("map"), "fga-button fga-button--primary"));
    this.bar.append(row);
  }

  renderBookBar(): void {
    const row = el("div", "fga-row");
    const kind = this.bookPick ? findCreatureKind(this.bookPick) : null;
    if (kind && this.save.found.includes(kind.id)) {
      const owned = this.save.skins[kind.id] ?? [];
      const worn = this.save.wearing[kind.id] ?? {};
      const preview = el("canvas", "fga-portrait");
      preview.width = 240;
      preview.height = 224;
      const show = (outfit: Outfit) => {
        const ctx = preview.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, 240, 224);
        drawCreature(ctx, wearOutfit(kind, outfit), 120, 185, 47, this.time, { hop: 0, facing: 1, happy: true });
        const names = Object.values(outfit).map(id => findSkin(id).name);
        preview.setAttribute("aria-label", `${kind.name} · ${[...new Set(names)].join(", ") || "Classic"}`);
      };
      show(worn);
      const summary = el("div", "fga-wardrobe");
      const info = el("div", "");
      info.append(el("strong", "", `${kind.name} · ${plural(this.pit.wishStars, "wish star")}`),
        el("p", "fga-shop__note", "Mix and match. Hover to preview. Win pieces in Costume Claw or buy them here."),
        this.themeButton(kind.id));
      summary.append(preview, info);
      const box = el("div", "fga-shop");
      for (const slot of ["color", "hat", "hand", "outfit"] as const) {
        const names = { color: "Colors", hat: "Headwear", hand: "Handheld", outfit: "Outfits" };
        box.append(el("p", "fga-shop__head", names[slot]));
        const choices = el("div", "fga-row");
        if (slot !== "outfit" && worn[slot]) {
          choices.append(this.button(`Remove ${names[slot].toLowerCase()}`, () => {
            delete worn[slot];
            this.dirty = true;
            this.renderBar();
          }, "fga-button fga-button--small"));
        }
        for (const skin of SKINS.filter(s => s.slot === slot)) {
          const price = skinPrice(owned, skin.id);
          const active = isWearing(worn, skin.id);
          const caption = price ? `${skin.name} · ${price} ⭐` : `${active ? "Wearing" : "Wear"} ${skin.name}`;
          const style = active ? " fga-tab--on" : !price ? "" : this.pit.wishStars >= price ? " fga-button--buy" : " fga-button--waiting";
          const node = this.button(caption, () => price ? this.buySkin(kind.id, skin.id) : this.wearSkinFor(kind.id, skin.id),
            "fga-button fga-button--small" + style);
          if (!price) node.setAttribute("aria-pressed", String(active));
          const tryOn = () => show(equipSkin(worn, [...owned, skin.id], skin.id));
          node.addEventListener("mouseenter", tryOn);
          node.addEventListener("focus", tryOn);
          node.addEventListener("mouseleave", () => show(worn));
          node.addEventListener("blur", () => show(worn));
          choices.append(node);
        }
        box.append(choices);
      }
      box.append(el("p", "fga-shop__note", "Holiday includes the Santa hat and candy cane. Collect both to complete it for free."));
      const back = el("div", "fga-row");
      back.append(this.button("Back to the map", () => this.setScene("map"), "fga-button fga-button--primary"));
      this.bar.append(summary, box, back);
      return;
    }
    row.append(
      el("span", "fga-hint", "Click a friend to mix and match costumes or play their theme."),
      this.button("Back to the map", () => this.setScene("map"), "fga-button fga-button--primary"),
    );
    this.bar.append(row);
  }

  renderDigBar(): void {
    const dig = this.dig;
    if (!dig) return;
    const here = bossAtDepth(dig.depth);
    const next = nextBossDepth(dig.depth);
    const crab = nextCrabbyDepth(dig.depth);
    const boss = bossAtDepth(next);
    const guide = el("div", "fga-mine-guide");
    guide.append(el("strong", "", `Depth ${dig.depth}${here ? " · " + here.name : ""}`),
      el("span", "", `Next boss · ${boss?.name} at ${next} (${plural(next - dig.depth, "floor")} down)`));
    if (next !== crab) guide.append(el("span", "", `Crabby returns at ${crab} · ${plural(crab - dig.depth, "floor")} down`));
    const yieldNow = balloonYield(this.save.balloonRank);
    const cost = BALLOON_COSTS[this.save.balloonRank];
    guide.append(el("span", "", `Balloon maker · ${plural(yieldNow, "balloon")} per ${PARTS_PER_BALLOON} sparkles`));
    if (cost) guide.append(this.button(`Upgrade to ${yieldNow + 1} per ${PARTS_PER_BALLOON} · ${cost} metal`, () => {
      if (this.save.metal < cost) return this.toast(`Dig up ${cost - this.save.metal} more metal to upgrade the balloon maker.`);
      this.save.metal -= cost;
      this.save.balloonRank++;
      this.dirty = true;
      this.playEffect("maker");
      this.renderHud();
      this.renderBar();
      this.canvas.focus({ preventScroll: true });
    }, "fga-button fga-button--small fga-button--buy"));
    this.bar.append(guide);
    this.bar.append(el("p", "fga-guide__text", this.save.deepest >= 1
      ? `✓ Mine cleared · ${this.roomSummary()}`
      : `Clear one floor to add ${WIN_ROOM} spots in every town.`));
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
      row.append(this.button("Back to the map", () => this.setScene("map")));
      this.bar.append(row);
      return;
    }
    const top = el("div", "fga-row");
    for (const [duo, label] of [[false, "Solo"], [true, "Two players"]] as const) {
      const active = duo === Boolean(dig.fairy);
      const mode = this.button(label, () => {
        setDuo(dig, duo);
        this.mineInput.reset();
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, `fga-button fga-button--small${active ? " fga-tab--on" : ""}`);
      mode.setAttribute("aria-pressed", String(active));
      top.append(mode);
    }
    const picker = el("select", "fga-button fga-button--small");
    picker.setAttribute("aria-label", "Play as miner");
    picker.dataset.mineRoster = "";
    picker.append(new Option("Dwarf", ""));
    for (const kind of CREATURE_KINDS) {
      if (this.player.avatar === kind.id || this.save.found.includes(kind.id)) picker.append(new Option(kind.name, kind.id));
    }
    picker.value = dig.miner?.id ?? "";
    picker.disabled = dig.carryingRock;
    picker.addEventListener("focus", this.mineInput.reset);
    picker.addEventListener("change", () => {
      if (!dig.carryingRock) {
        dig.miner = CREATURE_KINDS.find(kind => kind.id === picker.value &&
          (this.player.avatar === kind.id || this.save.found.includes(kind.id))) ?? null;
      }
      this.renderBar();
      this.canvas.focus({ preventScroll: true });
    });
    const miner = el("label", "fga-chip", dig.fairy ? "P2 miner" : "Miner");
    miner.append(picker);
    const keys = el("p", "fga-shop__note", dig.fairy
      ? "P1 Fairy · WASD to fly through tunnels, Space to pump. P2 Miner · Arrows to dig, / to place dirt behind you. Hearts are shared."
      : "Arrows or WASD to dig, Space to pump, / to place dirt behind you. Find garden friends to play as them.");
    const controls = el("div", "fga-row");
    const pump = this.button("Pump!", () => {
      this.canvas.focus({ preventScroll: true });
      this.doPump();
    }, "fga-pump");
    const dirt = this.button("Place dirt /", () => this.doMineAction("dirt"), "fga-button fga-button--small");
    if (dig.fairy) {
      const fairySide = el("div", "fga-dig-side");
      const minerSide = el("div", "fga-dig-side");
      pump.className = "fga-button fga-button--splash fga-button--small";
      pump.textContent = "P1 · Pump!";
      dirt.textContent = "P2 · Place dirt";
      fairySide.append(this.minePad(true), pump);
      minerSide.append(this.minePad(false), dirt);
      controls.append(fairySide, minerSide);
    } else {
      const side = el("div", "fga-dig-side");
      side.append(pump, dirt);
      controls.append(this.minePad(false), side);
    }
    this.bar.append(top, miner, keys, controls);
    const actions = el("div", "fga-row");
    if (dig.miner?.id === "unicorn") {
      keys.textContent += " Use the period key (.) beside a rock to lift it or put it down in a free tunnel.";
      const rock = this.button(dig.carryingRock ? "Put rock down" : "Lift rock", () => this.doMineAction("rock"),
        "fga-button fga-button--buy fga-button--small");
      rock.dataset.mineRock = "";
      actions.append(rock);
    }
    actions.append(this.button("Leave the mine", () => this.setScene("map"), "fga-button fga-button--small"));
    this.bar.append(actions);
  }

  minePad(fairy: boolean): HTMLDivElement {
    const pad = el("div", "fga-pad");
    const arrows: [Dir, string][] = [
      ["up", "▲"], ["left", "◀"], ["right", "▶"], ["down", "▼"],
    ];
    for (const [dir, symbol] of arrows) {
      const key = el("button", `fga-pad__key fga-pad__key--${dir}`, symbol);
      key.type = "button";
      key.setAttribute("aria-label", `${fairy ? "Fly" : "Dig"} ${dir}`);
      const press = (event: PointerEvent): void => {
        event.preventDefault();
        this.wakeAudio();
        this.mineInput.hold(String(event.pointerId), dir, fairy);
        key.setPointerCapture?.(event.pointerId);
      };
      const release = (event: PointerEvent): void => {
        this.mineInput.hold(String(event.pointerId), null, fairy);
      };
      key.addEventListener("pointerdown", press);
      key.addEventListener("pointerup", release);
      key.addEventListener("pointercancel", release);
      key.addEventListener("lostpointercapture", release);
      pad.append(key);
    }
    return pad;
  }

  upgradeChute(): void {
    const next = CHUTES[this.save.chuteRank + 1];
    if (!next) return;
    if (this.world.wood < next.cost) return this.toast(`Gather ${next.cost - this.world.wood} more wood to upgrade the chute.`);
    this.world.wood -= next.cost;
    this.save.chuteRank += 1;
    this.chuteTimer = 0;
    this.dirty = true;
    this.starChime();
    this.toast(`${next.name} unlocked! ${this.save.autoDrop ? "The chute is ready." : "Turn on the chute beside the map."}`);
    this.renderHud();
    this.renderBar();
  }

  toggleChute(): void {
    this.save.autoDrop = !this.save.autoDrop;
    this.chuteTimer = 0;
    this.dirty = true;
    this.toast(
      this.save.autoDrop
        ? "The gem chute drops new gems in the pool by itself."
        : "Gem chute off. Pick a gem beside the map and click the pool to drop it where you like.",
    );
    this.renderBar();
  }

  // ---------- keys ----------

  handleKey(event: KeyboardEvent, down: boolean): void {
    if (!this.root.isConnected || this.mixer?.open || this.atlasPanel) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (down && !event.repeat) this.wakeAudio();
    // On a button, Enter, Space and Tab keep their usual jobs.
    if (target instanceof HTMLElement && target.closest("button, summary, a") && (event.key === "Enter" || event.key === " " || event.key === "Tab")) {
      return;
    }
    if (this.scene === "game" && this.game) {
      if (!down || event.repeat) return;
      if (event.key === "Escape") this.setScene("map");
      else if (!this.gameResult) {
        if (event.key === " " || event.key === "Enter") event.preventDefault();
        if (this.game.kind === "defense") keyDefense(this.game.state, event.key);
        else keyClaw(this.game.state, event.key);
      }
      return;
    }
    if (this.scene === "dig") {
      this.handleDigKey(event, down);
      return;
    }
    const facing = ARROWS[event.key];
    if (this.scene === "map" && facing) {
      event.preventDefault();
      if (this.driving !== null) {
        if (down) this.driveDir = facing;
        else if (this.driveDir === facing) this.driveDir = null;
        return;
      }
      if (!down) return;
      this.moveCursor(facing);
      return;
    }
    if (!down) return;
    const key = event.key.toLowerCase();
    if (event.key === "Escape") {
      event.preventDefault();
      if (this.scene !== "map") this.setScene("map");
      else if (this.upgradePanel) this.closeUpgrades();
      else if (this.buildTool) {
        this.buildTool = null;
        this.roadStart = null;
        this.renderBar();
      }
      else if (this.forestTool) {
        this.forestTool = null;
        this.renderBar();
      }
      else if (this.driving !== null) this.stopDriving(true);
      else if (this.selected) this.select(null);
      return;
    }
    if (event.repeat) return;
    if (this.scene === "map") {
      if (["+", "=", "-", "0", "l"].includes(key)) {
        event.preventDefault();
        if (key === "l") this.camera.labels = !this.camera.labels;
        else if (key === "0") {
          this.musicFocus = null;
          this.camera.centerOn(globePoint(7.5, 7.5), 1);
        }
        else this.camera.setZoom(this.camera.zoom + (key === "-" ? -0.25 : 0.25));
        this.renderToolbar();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (this.driving !== null) this.driverUseTool();
        else this.actOnTile(this.cursor.x, this.cursor.y);
        return;
      }
      if (event.key === "Tab") {
        if (this.world.machines.length === 0) return;
        event.preventDefault();
        this.cycleMachine(event.shiftKey ? -1 : 1);
        return;
      }
      const machine = this.selectedMachine() ?? machineAt(this.world, this.cursor.x, this.cursor.y);
      if (key === "d") {
        event.preventDefault();
        if (this.driving !== null) this.stopDriving(true);
        else if (machine) this.startDriving(machine);
        else this.toast("Pick a machine first: click it, or press Tab.");
        return;
      }
      if (key === "a") {
        event.preventDefault();
        if (machine) this.toggleAuto(machine);
        return;
      }
    }
    // One letter for each place, so you can play without the mouse.
    const action: Record<string, () => void> = {
      p: () => this.setScene(this.scene === "shop" ? "map" : "shop"),
      b: () => this.setScene(this.scene === "book" ? "map" : "book"),
      t: () => this.setScene(this.scene === "balloons" ? "map" : "balloons"),
      m: () => this.enterDig(),
      c: () => this.toggleChute(),
    };
    const run = action[key];
    if (run) {
      event.preventDefault();
      run();
    }
  }

  handleDigKey(event: KeyboardEvent, down: boolean): void {
    if (down && event.key === "Escape") {
      event.preventDefault();
      this.setScene("map");
      return;
    }
    if (this.dig?.phase !== "play") return;
    if (this.mineInput.key(event.key, down, Boolean(this.dig.fairy))) {
      event.preventDefault();
      return;
    }
    if (down && [" ", "Enter", "/", "."].includes(event.key)) {
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === "/") this.doMineAction("dirt");
      else if (event.key === ".") this.doMineAction("rock");
      else this.doPump();
    }
  }

  moveCursor(facing: Facing): void {
    const step = { ne: [0, -1], se: [1, 0], sw: [0, 1], nw: [-1, 0] }[facing];
    this.cursor = {
      x: Math.max(0, Math.min(COLS - 1, this.cursor.x + (step[0] ?? 0))),
      y: Math.max(0, Math.min(ROWS - 1, this.cursor.y + (step[1] ?? 0))),
    };
    this.camera.reveal(this.screenOf(this.cursor.x, this.cursor.y));
    this.musicFocus = this.cursor;
    this.playEffect("cursor");
  }

  // ---------- the map: picking and acting ----------

  heightAt = (x: number, y: number): number => heightAt(this.world, x, y);

  screenOf(x: number, y: number): ScreenPoint {
    return globePoint(x, y);
  }

  tileAt(sx: number, sy: number): Pos | null {
    const p = this.camera.toMap({ x: sx, y: sy });
    return globePick(p.x, p.y);
  }

  // Accept the canopy as well as the small cell at the trunk.
  forestTileAt(sx: number, sy: number): Pos | null {
    const tile = this.tileAt(sx, sy);
    if (this.forestTool === "plant" || (tile && treeAt(this.world, tile.x, tile.y) !== null)) return tile;
    for (const offset of [24, 36, 12]) {
      const candidate = this.tileAt(sx, sy + offset * this.camera.zoom);
      if (!candidate || treeAt(this.world, candidate.x, candidate.y) !== 1) continue;
      const p = this.camera.toMap({ x: sx, y: sy });
      const tree = this.screenOf(candidate.x, candidate.y);
      if (Math.abs(p.x - tree.x) <= 17 && tree.y - p.y <= 48) return candidate;
    }
    return tile;
  }

  selectedMachine(): Machine | null {
    const selected = this.selected;
    if (selected?.type !== "machine") return null;
    return this.world.machines.find((machine) => machine.id === selected.id) ?? null;
  }

  selectedFriend(): Resident | null {
    const selected = this.selected;
    if (selected?.type !== "friend") return null;
    return this.residents.find((resident) => resident.id === selected.id) ?? null;
  }

  drivenMachine(): Machine | null {
    return this.driving === null ? null : (this.world.machines.find((machine) => machine.id === this.driving) ?? null);
  }

  select(selection: Selection): void {
    if (selection) this.forestTool = null;
    if (this.driving !== null && (selection?.type !== "machine" || selection.id !== this.driving)) this.stopDriving(false);
    this.selected = selection;
    this.rangeTimer = 0;
    if (this.mapTab === "machines") this.renderBar();
  }

  selectMachine(machine: Machine): void {
    this.select({ type: "machine", id: machine.id });
    this.cursor = { x: Math.round(machine.x), y: Math.round(machine.y) };
    this.musicFocus = this.cursor;
    this.camera.reveal(this.screenOf(machine.x, machine.y));
    this.playEffect("select");
  }

  cycleMachine(direction: number): void {
    const machines = this.world.machines;
    const current = this.selectedMachine();
    const index = current ? machines.indexOf(current) : -1;
    const next = machines[(index + direction + machines.length) % machines.length];
    if (next) this.selectMachine(next);
  }

  // The friend standing near a screen spot, front ones first.
  walkerAt(sx: number, sy: number): Walker | undefined {
    return [...this.world.walkers]
      .sort((a, b) => b.x + b.y - (a.x + a.y))
      .find((walker) => {
        const p = this.screenOf(walker.x, walker.y);
        return Math.hypot(sx - p.x, sy - (p.y - 12)) < 13;
      });
  }

  handleTap(x: number, y: number, secondary: boolean): void {
    if (this.scene === "game" && this.game) {
      if (secondary || this.gameResult) return;
      this.canvas.focus({ preventScroll: true });
      if (this.game.kind === "defense") tapDefense(this.game.state, x, y);
      else tapClaw(this.game.state, x, y);
      return;
    }
    if (this.scene !== "map") {
      this.tapWindow(x - OX, y);
      return;
    }
    if (x >= COLUMN_X - 4) {
      this.tapColumn(x, y);
      return;
    }
    this.canvas.focus({ preventScroll: true });
    if (secondary) {
      // Right click lets go of whatever is picked.
      if (this.buildTool) {
        this.buildTool = null;
        this.roadStart = null;
        this.renderBar();
        return;
      }
      if (this.forestTool) {
        this.forestTool = null;
        this.renderBar();
        return;
      }
      if (this.driving !== null) this.stopDriving(true);
      else this.select(null);
      return;
    }
    const point = this.camera.toMap({ x, y });
    if (this.buildTool || this.forestTool) {
      const tile = this.buildTool ? this.tileAt(x, y) : this.forestTileAt(x, y);
      if (tile) {
        this.cursor = tile;
        this.actOnTile(tile.x, tile.y);
      }
      return;
    }
    const walker = this.walkerAt(point.x, point.y);
    if (walker && this.driving === null) {
      const resident = this.residents.find((item) => item.id === walker.id);
      if (resident) {
        this.musicFocus = { x: walker.x, y: walker.y };
        this.petResident(resident, walker);
        this.select({ type: "friend", id: resident.id });
        if (resident.kind.id === "unicorn") this.toast(this.world.rockCarrier === null
          ? "Strong little foal! Click a boulder to pick it up." : "Click empty grass to put the rock down.");
        return;
      }
    }
    const tile = this.tileAt(x, y);
    if (!tile) {
      this.select(null);
      return;
    }
    this.cursor = tile;
    this.actOnTile(tile.x, tile.y);
  }

  // What clicking a tile (or pressing Enter on it) does.
  actOnTile(x: number, y: number): void {
    this.musicFocus = { x, y };
    if (this.buildTool) return this.placeTransport(x, y);
    if (this.forestTool) return this.workForest(this.forestTool, x, y);
    const driven = this.drivenMachine();
    if (driven && this.landTool) {
      this.shapeTile(driven, x, y);
      return;
    }
    const friend = this.selectedFriend();
    if (friend?.kind.id === "unicorn" && (this.world.rockCarrier !== null || terrainAt(this.world, x, y) === "boulder")) {
      const error = moveGardenRock(this.world, friend, x, y);
      if (error) return this.toast(error);
      friend.hop = 0.001;
      this.dirty = true;
      this.playEffect("rock");
      this.burstAt({ x, y }, "sparkle", "#ffdf65", 10);
      this.toast(this.world.rockCarrier === null ? "Rock set down!" : "Your Unicorn Foal lifted it! Click empty grass to put it down.");
      this.renderBar();
      return;
    }
    const there = machineAt(this.world, x, y);
    const picked = this.selectedMachine();
    if (!picked && !there && this.world.piles.some(p => p.x === x && p.y === y)) {
      return this.collectGems({ x, y });
    }
    if (there && there !== picked) {
      this.selectMachine(there);
      return;
    }
    if (picked) {
      if (there === picked) {
        this.select(null);
        return;
      }
      if (this.driving === picked.id) return;
      const job = jobFor(this.world, picked, x, y, this.trayRoom());
      if (orderMachine(this.world, picked, x, y, this.trayRoom())) {
        const name = findDesign(picked.kind).name;
        this.toast(job === "log" ? "The logging truck will cut this tree and deliver wood to the workshop."
          : job ? `The ${name} is on its way to do some ${JOB_NAMES[job]}. It stays there until you send it somewhere else or turn Auto back on.` : `The ${name} is driving there.`);
        this.playEffect("send");
        this.dirty = true;
        this.syncWalkers();
        this.renderBar();
      } else {
        this.toast(`The ${findDesign(picked.kind).name} can't get there. Machines drive on grass, mud, roads and fields.`);
      }
      return;
    }
    const building = baseTile(x, y).building;
    if (building) {
      this.openBuilding(building);
      return;
    }
    const before = this.world.spots.length;
    const result = handWork(this.world, x, y, this.trayRoom(), this.boosts());
    this.handleWorldEvents(result.events);
    switch (result.result) {
      case "till":
        this.playEffect("till");
        this.burstAt({ x, y }, "sparkle", "#c98b5a", 6, 4);
        break;
      case "plant":
        this.playEffect("plant");
        this.burstAt({ x, y }, "sparkle", "#5fc77e", 6, 4);
        this.showTipOnceDelayed("plant", "Planted by hand! Crops grow by themselves. A Sprinkle Spreader feeds them so they grow twice as fast and give better gems.");
        break;
      case "growing":
        this.toast(`This gem crop is ${Math.floor((plotAt(this.world, x, y)?.grow ?? 0) * 100)}% grown.`);
        break;
      case "full":
        this.toast("The gem tray is full. Turn the gem chute on, or make room in the gem pool.");
        break;
      case "dig":
        this.playEffect("dig");
        this.burstAt({ x, y }, "drop", "#9a7048", 4, 4);
        if (this.world.spots.length === before) this.toast("Dig, dig! Two more clicks dig up the blueprint piece. Muddy Meadows friends dig these by themselves too.");
        break;
      default: {
        const terrain = terrainAt(this.world, x, y);
        if (terrain === "boulder" || terrain === "bramble") {
          this.toast(`That ${TERRAIN_NAMES[terrain].toLowerCase()} is too big to move by hand. The Bumble Dozer or the Unicorn Excavator can push it away.`);
        }
        break;
      }
    }
    this.dirty = true;
  }

  showTipOnceDelayed(key: string, text: string): void {
    if (this.save.tips.includes(key)) return;
    this.save.tips.push(key);
    this.toast(text, 5);
  }

  openBuilding(building: Building): void {
    switch (building) {
      case "mine":
        this.enterDig();
        break;
      case "shop":
        this.setScene("shop");
        break;
      case "workshop":
        this.mapTab = "workshop";
        this.upgradePanel = null;
        this.renderBar();
        this.toast("The 3D printer workshop. Pick a blueprint to print on the Workshop tab beside the map.");
        break;
      case "garage":
        this.mapTab = "machines";
        this.renderBar();
        this.toast(this.world.machines.length > 0 ? "The machine garage. Your machines are listed beside the map." : "The machine garage. Machines park here when they have nothing to do.");
        break;
      case "shed": {
        const waiting = this.shedTotal();
        this.toast(waiting > 0 ? `${plural(waiting, "blueprint piece")} waiting here for the cart.` : "The blueprint shed. Pieces dug up in Muddy Meadows wait here for the cart.");
        break;
      }
      case "pit":
        this.forestTool = null;
        this.scrollPositions.set("forestry", 0);
        this.mapTab = "forestry";
        this.renderBar();
        this.toast("Upgrade the chute with wood. Three matching gems merge in the pool.");
        break;
    }
  }

  chuteX(): number {
    const width = PIT_W * PIT_SCALE;
    return PIT_AT.x + (this.shot ? Math.max(22, Math.min(width - 22, this.shot.x * PIT_SCALE)) : width / 2);
  }

  tapColumn(x: number, y: number): void {
    if (this.save.autoDrop && Math.abs(x - this.chuteX()) < 24 && Math.abs(y - PIT_AT.y - 12) < 18) {
      this.forestTool = null;
      this.mapTab = "forestry";
      this.scrollPositions.set("forestry", 0);
      this.renderBar();
      return;
    }
    const localX = (x - PIT_AT.x) / PIT_SCALE;
    const localY = (y - PIT_AT.y) / PIT_SCALE;
    if (localX < -10 || localX > PIT_W + 10 || localY < -40 || localY > PIT_H + 10) return;
    if (this.save.autoDrop) {
      this.toast("The gem chute is dropping gems by itself. Turn it off beside the map to drop gems where you like.");
      return;
    }
    this.dropSelectedGem(Math.max(10, Math.min(PIT_W - 10, localX)));
  }

  tapWindow(x: number, y: number): void {
    switch (this.scene) {
      case "shop": {
        if (x < 0 || x > SW) return this.setScene("map");
        const stall = BALLOON_SPOTS.find((spot) => Math.abs(x - STALLS[spot]) <= 52 && y >= 112 && y <= 278);
        if (stall) this.recruit(stall, 1);
        return;
      }
      case "balloons":
        for (const spot of BALLOON_SPOTS) {
          const panel = TIE_PANELS[spot];
          if (x >= 0 && x <= SW && y >= panel.y && y <= panel.y + panel.h) {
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
            this.playEffect("book");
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
        if (x < 0 || x > SW) this.setScene("map");
        break;
    }
  }

  petResident(resident: Resident, walker: Walker): void {
    resident.hop = 0.001;
    resident.happyFor = 1.4;
    walker.wait = Math.max(walker.wait, 1.5);
    const p = this.camera.toScreen(this.screenOf(walker.x, walker.y));
    this.burst(p.x, p.y - 22 * this.camera.zoom, "heart", "#ff6fa8", 4);
    this.playEffect("pet", 660 + Math.random() * 200);
  }

  // ---------- machines ----------

  machineStatus(machine: Machine): string {
    if (this.driving === machine.id) return "you are driving";
    if (machine.kind === "truck" && machine.gems.length) {
      const load = plural(machine.gems.length, "gem");
      if (!machine.auto || !this.driverOf(machine)) return `${load} aboard · assign a driver or collect in Gem farm`;
      if (!machine.path.length && !this.trayRoom()) return `${load} aboard · tray full`;
      return `hauling ${load} to the pool`;
    }
    if (machine.kind === "truck" && machine.auto && this.driverOf(machine) && !machine.job && this.world.piles.length) {
      return "collecting gem piles";
    }
    if (machine.job) return machine.path.length > 0 ? `on the way to do some ${JOB_NAMES[machine.job.kind]}` : JOB_NAMES[machine.job.kind];
    if (machine.path.length > 0) return machine.auto ? "driving" : "driving where you sent it";
    if (!machine.auto) return "waiting for you";
    const driver = this.driverOf(machine);
    if (!driver) return `needs a ${REGION_NAMES[driverHome(machine.kind)]} driver`;
    return `on Auto with ${driver.kind.name}, nothing to do`;
  }

  printMachine(kind: MachineKind): void {
    const crew = this.crew();
    const check = canPrint(this.world, kind, this.save.metal, crew.dwarfs);
    const design = findDesign(kind);
    if (check !== "ok") {
      const why: Record<Exclude<typeof check, "ok">, string> = {
        notFound: `The ${design.name} blueprint isn't whole yet.`,
        busy: "The printer is busy. One machine at a time!",
        max: `You have all the ${design.name}s you can use.`,
        noDwarfs: "Nobody is running the printer. Recruit a pewter dwarf in the shop.",
        metal: `Printing takes ${plural(printCost(this.world, kind), "metal bit")} and you have ${this.save.metal}. The dwarfs mine more, and you can dig some in the mine.`,
      };
      this.toast(why[check], 4);
      return;
    }
    const cost = startPrint(this.world, kind, this.save.metal, crew.dwarfs);
    if (cost === null) return;
    this.save.metal -= cost;
    this.dirty = true;
    this.playEffect("print");
    this.burstAt(BUILDINGS.workshop, "sparkle", design.color, 10, 24);
    this.toast(`The pewter dwarfs started printing a ${design.name}!`, 3);
    this.renderHud();
    this.renderBar();
  }

  toggleAuto(machine: Machine): void {
    machine.auto = !machine.auto;
    if (this.driving === machine.id) this.stopDriving(false);
    machine.path = machine.auto ? [] : machine.path;
    machine.job = machine.auto ? null : machine.job;
    this.syncWalkers();
    this.dirty = true;
    const name = findDesign(machine.kind).name;
    if (machine.auto) {
      const driver = this.driverOf(machine);
      this.toast(driver ? `${driver.kind.name} hopped in the ${name}. It works on its own now.` : `The ${name} is on Auto. Recruit a ${REGION_NAMES[driverHome(machine.kind)]} driver.`, 4);
      if (!driver) this.queueTip("driver");
    } else {
      this.toast(`The ${name} waits for you now. Click a tile to send it, or press D to drive it.`);
    }
    this.renderBar();
  }

  startDriving(machine: Machine): void {
    const guided = this.mapTab === "terraform";
    this.landTool = guided ? "extend" : null;
    this.landAdded = 0;
    if (guided) this.camera.centerOn(this.screenOf(machine.x, machine.y), Math.max(1.75, this.camera.zoom));
    this.camera.reveal(this.screenOf(machine.x, machine.y));
    this.dirty = true;
    this.driving = machine.id;
    this.select({ type: "machine", id: machine.id });
    machine.auto = false;
    machine.path = machine.path.slice(0, 1);
    machine.job = null;
    this.syncWalkers();
    this.playEffect("drive");
    if (guided) this.toast("Add land is ready. Drive to the shore and click a gold water tile.");
    else {
      this.toast(`You're at the wheel of the ${findDesign(machine.kind).name}! Arrows drive, Space works, Esc gets out.`);
      this.showTipOnce("drive");
    }
    this.renderBar();
  }

  stopDriving(say: boolean): void {
    if (this.driving === null) return;
    const machine = this.drivenMachine();
    if (machine) this.musicFocus = { x: machine.x, y: machine.y };
    this.landTool = null;
    this.shorePath = null;
    this.driving = null;
    this.driveDir = null;
    if (machine && say) this.toast(`You hopped out of the ${findDesign(machine.kind).name}. Press A to put it back on Auto.`);
    if (this.scene === "map") this.renderBar();
  }

  driverUseTool(): void {
    const machine = this.drivenMachine();
    if (!machine) return;
    if (this.landTool) {
      const tile = facingTile(machine);
      return this.shapeTile(machine, tile.x, tile.y);
    }
    const events = useTool(this.world, machine, this.trayRoom(), this.boosts());
    if (!events.length && machine.kind === "truck" && machine.gems.length && !this.trayRoom()) {
      return this.toast("The tray is full. Launch some gems to unload the truck.");
    }
    if (events.length === 0) {
      const design = findDesign(machine.kind);
      this.playEffect("noTool");
      this.toast(`Nothing for the ${design.name} to do here. It ${design.job}.`);
      return;
    }
    const work = events.find(e => e.kind === "dig" || e.kind === "clear");
    if (work) this.animateDig(machine, { x: work.x, y: work.y });
    this.playEffect("tool");
    this.handleWorldEvents(events);
    this.dirty = true;
  }

  animateDig(machine: Machine, tile: Pos): void {
    if (isExcavator(machine.kind)) this.manualDig = { id: machine.id, start: this.time, tile };
  }

  updateDriving(): void {
    const machine = this.drivenMachine();
    if (!machine) {
      this.driving = null;
      return;
    }
    if (this.driveDir && machine.path.length === 0) {
      const facing = this.driveDir;
      if (!driveStep(this.world, machine, facing)) {
        if (this.noticeCooldown <= 0) {
          this.playEffect("blocked");
          this.noticeCooldown = 0.6;
        }
      }
    }
    this.cursor = { x: Math.round(machine.x), y: Math.round(machine.y) };
    if (this.driveDir || machine.path.length) {
      const p = this.screenOf(machine.x, machine.y);
      if (this.mapTab === "terraform") this.camera.centerOn(p);
      else this.camera.reveal(p);
    }
  }

  // ---------- the world at work ----------

  handleWorldEvents(events: WorldEvent[]): void {
    let hud = false;
    let bar = false;
    for (const event of events) {
      const tile = { x: event.x, y: event.y };
      switch (event.kind) {
        case "till":
          this.burstAt(tile, "sparkle", "#c98b5a", 4, 4);
          break;
        case "plant":
        case "feed":
          this.burstAt(tile, "drop", "#7cc8ff", 4, 4);
          break;
        case "harvest":
          for (const level of event.gems ?? []) {
            const from = this.camera.toScreen(this.screenOf(event.x, event.y));
            this.receive(level, { x: from.x, y: from.y - 14 * this.camera.zoom });
          }
          this.burstAt(tile, "sparkle", gemColor(event.gems?.[0] ?? 0).fill, 8, 12);
          if (this.scene === "map") this.playEffect("harvest");
          break;
        case "clear":
          this.burstAt(tile, "confetti", "#ffffff", 10, 8);
          this.playEffect("clear");
          if (this.noticeCooldown <= 0) {
            this.toast(regionAt(event.x, event.y) === "emerald" ? "Pushed away! There's room for a new gem field there now." : "Pushed away!");
            this.noticeCooldown = 4;
          }
          break;
        case "dig":
          if (event.metal) {
            this.save.metal += event.metal;
            hud = true;
          }
          if (event.pieces && event.design) {
            this.burstAt(tile, "sparkle", "#4c8de0", 8, 10);
            this.playEffect("part");
            if (this.noticeCooldown <= 0) {
              const who = event.walker !== undefined ? this.residents.find((resident) => resident.id === event.walker)?.kind.name : undefined;
              const design = findDesign(event.design);
              this.toast(`${who ? `${who} dug` : "Dug"} up a piece of the ${design.name} blueprint!`, 3);
              this.noticeCooldown = 5;
            }
          }
          bar = true;
          break;
        case "delivered":
          this.burstAt(tile, "sparkle", "#4c8de0", 10, 24);
          bar = true;
          break;
        case "unload": {
          this.burstAt(tile, "sparkle", "#4c8de0", 10, 24);
          const hauler = this.world.machines.find((machine) => machine.id === event.machine);
          if (hauler && event.pieces && this.noticeCooldown <= 0) {
            this.toast(`The ${findDesign(hauler.kind).name} brought ${plural(event.pieces, "blueprint piece")} up to the 3D printer!`, 3);
            this.noticeCooldown = 4;
          }
          bar = true;
          break;
        }
        case "found":
          if (event.design) {
            const design = findDesign(event.design);
            this.burstAt(tile, "confetti", "#ffffff", 30, 24);
            this.playEffect("blueprint");
            this.toast(`The ${design.name} blueprint is whole! It ${design.job}. Print it at the workshop.`, 6);
            this.queueTip("found");
            if (this.mapTab === "terraform" && this.scene === "map") this.renderBar();
            bar = true;
            hud = true;
          }
          break;
        case "printed":
          if (event.design) {
            const design = findDesign(event.design);
            this.burstAt(tile, "confetti", "#ffffff", 30, 14);
            this.playEffect("ready");
            const machine = this.world.machines.find((item) => item.id === event.machine);
            this.syncWalkers();
            const driver = machine ? this.driverOf(machine) : null;
            const who = driver ? ` ${driver.kind.name} hopped in to drive it.` : ` It needs a ${REGION_NAMES[driverHome(event.design)]} driver for Auto, or you can drive it yourself.`;
            this.toast(`The pewter dwarfs printed a ${design.name}!${who}`, 6);
            if (!this.forestTool && !this.buildTool && machine && this.world.machines.length === 1) this.selectMachine(machine);
            if ((this.mapTab === "terraform" || this.mapTab === "forestry") && this.scene === "map") this.renderBar();
            this.queueTip("machine");
            bar = true;
            hud = true;
          }
          break;
        case "log":
        case "deliver":
          bar = true;
          hud = true;
          this.burstAt(tile, "sparkle", "#fed276", 8);
          if (event.kind === "deliver" && this.scene === "map") this.toast(`${event.machine ? "Truck" : "Belt"} delivered ${event.wood} wood!`);
          break;
        case "wired":
          this.burstAt(tile, "sparkle", "#41d6b0", 12);
          this.playEffect("ready");
          if (this.scene === "map") this.toast("Wiring finished. Your new belt is running!");
          bar = true;
          break;
        case "pickup":
          this.burstAt(tile, "sparkle", "#99ead8", 3);
          break;
        case "pile":
          this.burstAt(tile, "sparkle", "#ffe0ac", 5);
          if (event.machine && !this.world.machines.some(m => m.kind === "truck" && m.auto && m.driver > 0)) {
            this.showTipOnceDelayed("piles", "The Gem Gobbler leaves piles. Click a pile or Collect piles to fill the tray. A Dumpling Truck can do this on Auto.");
          }
          bar = true;
          break;
        case "metal":
          this.save.metal += event.metal ?? 0;
          hud = true;
          break;
        default:
          break;
      }
    }
    if (events.length > 0) this.dirty = true;
    if (hud) this.hudTimer = Math.min(this.hudTimer, 0.2);
    if (bar && this.scene === "map") this.barTimer = Math.min(this.barTimer, 0.2);
  }

  // Pieces riding up the hill in machines.
  carriedTotal(): number {
    return this.world.machines.reduce((sum, machine) => sum + DESIGNS.reduce((count, design) => count + machine.cargo[design.kind], 0), 0);
  }

  shedTotal(): number {
    return DESIGNS.reduce((sum, design) => sum + this.world.shed[design.kind], 0);
  }

  cartLoad(): number {
    const cart = this.world.cart;
    return cart ? DESIGNS.reduce((sum, design) => sum + cart.load[design.kind], 0) : 0;
  }

  updateWorld(dt: number): void {
    if (this.driving !== null) this.updateDriving();
    this.walkerTimer -= dt;
    if (this.walkerTimer <= 0) {
      this.walkerTimer = 1;
      this.syncWalkers();
    }
    const driving = this.drivenMachine();
    const moving = driving && driving.path.length > 0;
    if (this.manualDig && (this.time - this.manualDig.start > 1.2 || moving)) this.manualDig = null;
    const events = stepWorld(this.world, this.crew(), this.boosts(), dt, this.trayRoom());
    this.handleWorldEvents(events);
    if (this.watchingTruck !== null && this.scene === "map" && this.mapTab === "farm" && !driving) {
      const truck = this.world.machines.find(m => m.kind === "truck" && m.id === this.watchingTruck);
      if (truck) this.camera.centerOn(this.screenOf(truck.x, truck.y));
    }
    // A machine you are driving stays yours.
    if (driving) {
      driving.auto = false;
      if (moving && !driving.path.length && this.mapTab === "terraform") this.renderBar();
    }
    for (const gem of this.flyingGems) gem.t += dt / 1.2;
    const landed = this.flyingGems.filter((gem) => gem.t >= 1);
    if (landed.length > 0) {
      this.flyingGems = this.flyingGems.filter((gem) => gem.t < 1);
      for (const gem of landed) this.addToTray(gem.level);
      this.dirty = true;
      if (this.scene === "map") this.barTimer = Math.min(this.barTimer, 0.2);
    }
  }

  // ---------- gem pool ----------

  stirPool(): void {
    if (this.stirWait > 0) {
      this.toast(`The pool needs ${Math.ceil(this.stirWait)} more seconds before you can stir it again.`);
      return;
    }
    if (this.pit.gems.length === 0) {
      this.toast("The gem pool is empty. Stir it once some gems are in.");
      return;
    }
    splashPit(this.pit, 1.2);
    this.stirWait = STIR_WAIT;
    for (let i = 0; i < 4; i += 1) {
      this.burst(PIT_AT.x + randomBetween(20, 180), PIT_AT.y + randomBetween(40, 130), "drop", "#7cc8ff", 6);
    }
    this.playEffect("stir");
    this.toast("Swish! The gems are all mixed up.");
    this.renderBar();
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
        this.toast("No gems in the tray yet. Harvest gem crops in Emerald Valley.");
        return;
      }
      level = first;
      this.selectedGem = first;
    }
    this.dropFromTray(level, localX);
  }

  dropFromTray(level: number, localX: number): void {
    this.save.gemsToPlace[level] = Math.max(0, (this.save.gemsToPlace[level] ?? 1) - 1);
    const gem = dropGem(this.pit, level, localX);
    this.shot = { at: this.time, level, merge: false, x: localX };
    if (this.save.autoDrop && this.save.chuteRank > 0) gem.vy = this.save.chuteRank === 1 ? 240 : 640;
    if (this.scene === "map" && (!this.save.autoDrop || this.save.chuteRank === 0)) this.playEffect("drop", 520 + level * 60);
    if ((this.save.gemsToPlace[level] ?? 0) <= 0) {
      this.selectedGem = this.firstGemLevel() ?? 0;
    }
    this.dirty = true;
    if (this.scene === "map") this.barTimer = Math.min(this.barTimer, 0.2);
  }

  // One launch or one merge per beat, even if the pool is too full to launch.
  updateChute(dt: number): void {
    if (!this.save.autoDrop) return;
    this.chuteTimer -= dt;
    if (this.chuteTimer > 0) return;
    const action = chuteAction(this.save.gemsToPlace, this.save.chuteRank, this.save.chuteTarget);
    if (!action || (action.kind === "launch" && isPitFull(this.pit))) {
      this.chuteTimer = 0;
      return;
    }
    this.chuteTimer += chuteSetting(this.save.chuteRank).interval;
    const { level } = action;
    if (action.kind === "launch") {
      this.dropFromTray(level, chooseDropX(this.pit.gems, level, PIT_W));
      return;
    }
    const kind = mergeInChute(this.save.gemsToPlace, level);
    if (!kind) return;
    this.shot = { at: this.time, level, merge: true, x: PIT_W / 2 };
    if (kind === "wish") this.pit.wishStars += 1;
    this.handleGemMerges([{ kind, level: Math.min(TOP_GEM, level + 1), x: PIT_W / 2, y: 0 }]);
    this.barTimer = Math.min(this.barTimer, 0.2);
  }

  updatePit(dt: number): void {
    this.handleGemMerges(stepPit(this.pit, dt));
  }

  handleGemMerges(events: PitEvent[]): void {
    if (events.length === 0) return;
    this.dirty = true;
    const show = this.scene === "map";
    for (const event of events) {
      const x = PIT_AT.x + event.x * PIT_SCALE;
      const y = PIT_AT.y + event.y * PIT_SCALE;
      const before = this.save.gemMerges;
      this.save.gemMerges += 1;
      const earned = starsForMerges(before, this.save.gemMerges);
      if (event.kind === "wish") {
        if (show) this.burst(x, y, "confetti", "#ffffff", 40);
        this.playEffect("rainbow");
        this.toast("Three Rainbow gems made a wish star! ⭐", 4);
        this.queueTip("stars");
      } else {
        if (show) {
          this.burst(x, y, "sparkle", gemColor(event.level).fill, 12);
          this.playEffect("merge", 440 * Math.pow(1.122, event.level * 2));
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
        if (show) this.burst(PIT_AT.x + 98, PIT_AT.y + 20, "confetti", "#ffffff", 30);
        this.playEffect("milestone");
        this.toast(`${this.save.gemMerges} gem merges made a wish star! ⭐ Spend it in the Shop or the Friend book.`, 4);
        this.queueTip("stars");
      }
    }
    this.hudTimer = Math.min(this.hudTimer, 0.2);
  }

  // ---------- friends ----------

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

  mergeFriends(gone: Resident, target: Resident): void {
    if (!this.residents.includes(gone) || !this.residents.includes(target) || !this.canMerge(gone, target)) return;
    const from = target.level;
    target.level = mergedLevel(gone.level, target.level);
    target.spy = target.spy || gone.spy;
    target.happyFor = 2.5;
    target.hop = 0.001;
    if (this.world.rockCarrier === gone.id) this.world.rockCarrier = target.id;
    if (this.selectedFriend() === gone) this.select({ type: "friend", id: target.id });
    this.residents = this.residents.filter((resident) => resident !== gone);
    this.save.friendMerges += 1;
    this.syncWalkers();
    this.dirty = true;
    const walker = this.world.walkers.find((item) => item.id === target.id);
    if (walker) {
      const p = this.camera.toScreen(this.screenOf(walker.x, walker.y));
      this.burst(p.x, p.y - 20, "sparkle", "#fff3a0", 18);
      this.burst(p.x, p.y - 20, "heart", "#ff6fa8", 6);
    }
    this.playEffect("combine");
    this.toast(`${target.kind.name} ★${gone.level} + ★${from} → ★${target.level}! One spot opened in ${REGION_NAMES[target.kind.home]}.`, 5);
    this.renderHud();
    this.renderBar();
  }

  // ---------- shop ----------

  rollOffer(spot: BalloonSpot, refresh = false): void {
    this.offers[spot] = pickCreatureKind(spot, this.save.bestGem, this.save.found,
      Math.random, refresh ? this.offers[spot] : undefined).id;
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
    this.toast(`That costs ${price} sparkle and your gems add up to ${this.sparkle()}. ${short} more to go. Harvest more gem crops in Emerald Valley.`, 4);
  }

  recruit(spot: BalloonSpot, level: number): void {
    if (this.townFriends(spot).length >= townCapacity(this.save, this.world, spot)) {
      const hint = this.moreRoom() ? "Win an Area game to add spots or merge two friends." : "Merge two friends there to make room.";
      this.toast(`${REGION_NAMES[spot]} is full. ${hint}`, 4);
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
    this.syncWalkers();
    for (const town of BALLOON_SPOTS) this.rollOffer(town, true);
    this.dirty = true;
    this.playEffect("recruit");
    const fresh = isNew ? ` New friend and jukebox theme unlocked! ${REGION_NAMES[kind.home]} friends ${ABILITY_TEXT[kind.home]}.` : "";
    this.toast(`A level ${level} ${kind.name} moved to ${REGION_NAMES[spot]}!${fresh}`, 5);
    if (this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
  }

  upgrade(kindId: string, level: number): void {
    const resident = this.residents.find((item) => item.kind.id === kindId && item.level === level);
    if (!resident || resident.level >= MAX_PAID_LEVEL) return;
    const price = upgradePrice(level);
    if (!this.spend(price)) {
      this.notEnough(price);
      return;
    }
    resident.level += 1;
    resident.happyFor = 2;
    this.syncWalkers();
    this.playEffect("upgrade");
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
    if (this.needStars(skinPrice(this.save.skins[kindId] ?? [], skinId))) return;
    const result = unlockSkin(this.save.skins, kindId, skinId, this.pit.wishStars);
    if (!result.unlocked) return;
    this.save.skins = result.owned;
    this.pit.wishStars = result.wishStars;
    this.save.wearing[kindId] = equipSkin(this.save.wearing[kindId] ?? {}, result.owned[kindId] ?? [], skinId);
    this.starChime();
    this.toast(`Every ${findCreatureKind(kindId).name} is wearing ${skin.name} now!`);
    this.renderHud();
    this.renderBar();
  }

  wearSkinFor(kindId: string, skinId: string): void {
    this.save.wearing[kindId] = equipSkin(this.save.wearing[kindId] ?? {}, this.save.skins[kindId] ?? [], skinId);
    this.dirty = true;
    this.playEffect("wear");
    this.renderBar();
  }

  starChime(): void {
    this.dirty = true;
    this.playEffect("unlock");
  }

  paveRoad(route: Route): void {
    const level = this.world.roads[route];
    const cost = nextRoadCost(level);
    if (cost === null) return;
    if (this.save.metal < cost) {
      this.toast(`Paving takes ${plural(cost, "metal bit")} and you have ${this.save.metal}. The dwarfs mine more, and you can dig some in the mine.`, 4);
      return;
    }
    this.save.metal -= cost;
    this.world.roads[route] = Math.min(MAX_ROAD, level + 1);
    this.dirty = true;
    this.playEffect("road");
    this.toast(`The pewter dwarfs paved the ${ROUTE_NAMES[route].split(" (")[0]} with ${ROAD_NAMES[level + 1]?.toLowerCase() ?? "stone"}!`, 4);
    this.setScene("map");
    for (const tile of ROUTE_TILES[route]) this.burstAt(tile, "sparkle", "#ffd25c", 2, 2);
  }

  // ---------- the mine ----------

  spies(): Resident[] {
    return this.residents.filter((resident) => resident.spy);
  }

  newDigRound(depth: number, hearts: number): DigState {
    return createDigRound(depth, Math.random, hearts, {
      duo: Boolean(this.dig?.fairy),
      miner: this.dig ? this.dig.miner : CREATURE_KINDS.find(c => c.id === this.player.avatar),
      kinds: pickMonsterKinds(depth, this.save.released),
      bossPumps: bossAtDepth(depth) ? bossPumps(depth, this.spies().length) : null,
    });
  }

  digArrivalText(depth: number): string {
    const boss = bossAtDepth(depth);
    if (boss) {
      const hint = boss.id === CRABBY.id ? (this.spies().length ? "His spies warned him. Keep pumping!" : "Catch him in a balloon!")
        : boss.id === "flutterquartz" ? "Watch for her quick dashes!" : "His shell takes extra pumps!";
      return `Depth ${depth} · ${boss.name}! ${hint}`;
    }
    return depth === 1
      ? "Into the mine under Dwarf Metal Mountain! Dig sparkles for balloon parts and metal for the printer, then pump a balloon around each critter."
      : `Depth ${depth}! Deeper tunnels, more critters.`;
  }

  enterDig(depth = 1): void {
    if (this.save.emptyBalloons < LENT_BALLOONS) {
      this.save.emptyBalloons = LENT_BALLOONS;
      this.dirty = true;
    }
    this.dig = this.newDigRound(depth, 3);
    this.toast(this.digArrivalText(depth), 4);
    this.setScene("dig");
  }

  nextDigLevel(): void {
    const previous = this.dig;
    const depth = (previous?.depth ?? 0) + 1;
    this.mineInput.reset();
    this.dig = this.newDigRound(depth, Math.min(3, (previous?.hearts ?? 3) + 1));
    this.toast(this.digArrivalText(depth), 4);
    this.renderBar();
  }

  doPump(): void {
    if (!this.dig) return;
    this.handleDigEvents(pumpDig(this.dig, this.pumpPower(), this.save.emptyBalloons));
  }

  doMineAction(action: "dirt" | "rock"): void {
    const dig = this.dig;
    if (!dig || dig.phase !== "play") return;
    this.canvas.focus({ preventScroll: true });
    if (action === "dirt") {
      if (placeDirt(dig)) this.playEffect("dirt");
      else this.toast(dig.dirt < 1 ? "Dig through soil to collect dirt." : "Leave a free tunnel tile behind you first.");
      return;
    }
    if (dig.miner?.id !== "unicorn") {
      this.toast("Only a Unicorn Foal can lift rocks. Choose one as your miner after you find it.");
    } else if (moveRock(dig)) {
      this.playEffect(dig.carryingRock ? "lift" : "lower");
      this.toast(dig.carryingRock ? "Strong as a unicorn! Carry it to a free tunnel." : "Rock set down!");
      // Keep both pads mounted so a second player's held pointer survives.
      const picker = this.bar.querySelector<HTMLSelectElement>("[data-mine-roster]");
      const rock = this.bar.querySelector<HTMLButtonElement>("[data-mine-rock]");
      if (picker) picker.disabled = dig.carryingRock;
      if (rock) rock.textContent = dig.carryingRock ? "Put rock down" : "Lift rock";
    } else {
      this.toast(dig.carryingRock ? "Move next to a free tunnel to set it down." : "Stand beside a big grey rock.");
    }
  }

  handleDigEvents(events: DigEvent[]): void {
    const dig = this.dig;
    if (!dig) return;
    for (const event of events) {
      switch (event.kind) {
        case "ore":
          this.save.metal += 1;
          this.dirty = true;
          this.playEffect("ore");
          break;
        case "sparkle": {
          const crafted = craftBalloons(this.save.balloonParts + balloonYield(this.save.balloonRank), this.save.emptyBalloons);
          this.save.balloonParts = crafted.parts;
          this.save.emptyBalloons = crafted.empty;
          this.dirty = true;
          this.playEffect("sparkle");
          if (crafted.made > 0) {
            this.playEffect("made");
            this.toast(`Made ${plural(crafted.made, "balloon")}! You have ${plural(this.save.emptyBalloons, "empty balloon")}.`);
          }
          break;
        }
        case "noBalloon":
          this.playEffect("empty");
          this.toast(`Dig ${plural(Math.ceil((PARTS_PER_BALLOON - this.save.balloonParts) / balloonYield(this.save.balloonRank)), "sparkle")} to make another balloon.`);
          break;
        case "pump": {
          const target = dig.monsters.find((monster) => monster.id === dig.hoseTarget);
          const fill = target ? target.inflate / target.needed : 0.25;
          this.playEffect("pump", 300 + fill * 360);
          break;
        }
        case "inflated": {
          // Parts accumulated at the carrying limit fill the next free slot.
          const refill = craftBalloons(this.save.balloonParts, Math.max(0, this.save.emptyBalloons - 1));
          this.save.emptyBalloons = refill.empty;
          this.save.balloonParts = refill.parts;
          this.dirty = true;
          this.playEffect("inflated");
          break;
        }
        case "miss":
          this.playEffect("miss");
          break;
        case "balloon": {
          const item = event.balloon ?? { kind: "grumpling", level: 1 };
          const before = findTriples(this.save.basket).length;
          if (event.boss || this.save.basket.length < MAX_BASKET) this.save.basket.push(item);
          this.dirty = true;
          if (item.kind === CRABBY.id && !this.save.crabbyCaught) {
            this.catchCrabby();
          } else if (event.boss) {
            this.playEffect("boss");
            this.toast(`${findMonsterKind(item.kind).name} caught! A ★${item.level} balloon is in your basket.`, 5);
          } else if (findTriples(this.save.basket).length > before) {
            const name = findMonsterKind(item.kind).name;
            this.toast(`Three ★${item.level} ${name} balloons! Merge them into a stronger ${name}, or release them so more ${name}s turn up. Both are on Tie balloons.`, 5);
          }
          this.renderHud();
          break;
        }
        case "bonk":
          this.playEffect("bonk");
          this.toast("Bonk! A critter bumped you back to the top. Catch them before they reach you.");
          break;
        case "cleared": {
          const first = this.save.deepest < 1;
          this.save.deepest = Math.max(this.save.deepest, dig.depth);
          this.player.deepest = Math.max(this.player.deepest, dig.depth);
          this.dirty = true;
          this.toast(first ? `First mine clear! ${this.roomSummary()}.`
            : "Every critter is floating in a balloon! Dig deeper, or tie your balloons.", 4);
          if (first) this.persist();
          this.renderBar();
          break;
        }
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
    this.playEffect("crabby");
    const names = listNames([...new Set(spies.map((spy) => spy.kind.name))]);
    const reveal =
      spies.length > 0
        ? ` The ${names} in sunglasses ${spies.length === 1 ? "was his spy! It took its sunglasses off and is a real friend now." : "were his spies! They took their sunglasses off and are real friends now."}`
        : "";
    this.toast(`You caught ${CRABBY.name} in a balloon!${reveal} His balloon is a ★5 balloon to tie.`, 7);
  }

  pumpPower(): number {
    return pumpPower(this.leveled(), this.boosts().mountain);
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
    this.playEffect("tie");
    const name = findMonsterKind(item.kind).name;
    const boost = balloonBoost(this.save.tied[spot]).toFixed(1).replace(/\.0$/, "");
    const work = ` ${REGION_NAMES[spot]} friends now work ${boost} times as hard.`;
    if (capAfter > capBefore) {
      this.playEffect("cap");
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
    this.playEffect("triple");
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
    this.playEffect("release");
    const name = findMonsterKind(triple.kind).name;
    const count = result.released[triple.kind] ?? 0;
    this.toast(`You let three ${name}s go home to the mine. Now ${plural(count, `extra ${name}`)} turn${count === 1 ? "s" : ""} up on every dig.`, 5);
    this.renderBar();
  }

  // ---------- frame loop ----------

  frame(now: number): void {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.update(dt);
    if (!this.atlasPanel) this.draw();
    this.frameId = requestAnimationFrame((next) => this.frame(next));
  }

  update(dt: number): void {
    if (this.save.sound && this.save.musicMode === "auto" && this.audio?.state === "running" && !document.hidden) {
      this.ambient.update(this.audio, this.musicBiome(), this.save.found);
    }
    this.refreshSong?.();
    if (this.mixer?.open) return;
    this.time += dt;
    this.noticeCooldown = Math.max(0, this.noticeCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove("fga-toast--show");
    } else if (this.pendingTips.length > 0 && this.scene === "map") {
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

    const stirring = this.stirWait > 0;
    this.stirWait = Math.max(0, this.stirWait - dt);
    if (stirring && this.stirWait <= 0 && this.scene === "map") this.barTimer = 0;
    // The towns keep working whatever you are looking at.
    this.updateWorld(dt);
    const best = this.save.bestGem;
    const transport = ship(this.save, this.world, this.pit, dt, this.flyingGems.length);
    if (best < this.save.bestGem) for (const spot of BALLOON_SPOTS) this.rollOffer(spot);
    if (transport.delivered || transport.built || transport.arrivals) {
      this.dirty = true;
      this.hudTimer = Math.min(this.hudTimer, 0.2);
      this.barTimer = Math.min(this.barTimer, 0.2);
    }
    this.atlasPanel?.frame(this.time);
    this.updateChute(dt);
    this.updatePit(dt);
    for (const resident of this.residents) {
      resident.happyFor = Math.max(0, resident.happyFor - dt);
      if (resident.hop > 0) {
        resident.hop += dt / 0.45;
        if (resident.hop >= 1) resident.hop = 0;
      }
    }
    this.rangeTimer -= dt;
    if (this.rangeTimer <= 0) {
      this.rangeTimer = 0.25;
      this.updateRanges();
      this.refreshFarm?.(this.trayRoom());
      this.refreshUpgrades?.();
      this.refreshBuild?.();
    }
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 2;
      this.renderHud();
    }
    this.barTimer -= dt;
    if (this.barTimer <= 0) {
      // Keep the panel fresh (printing progress, machine jobs), but not every frame.
      this.barTimer = this.scene === "map" ? 1 : 1e9;
      const guideWaiting = this.mapTab === "terraform" && this.world.machines.length === 0;
      if (!this.atlasPanel && this.scene === "map" && !this.bar.contains(document.activeElement) &&
        (guideWaiting || !this.bar.querySelector(".fga-shop:hover"))) this.renderBar();
    }
    // Like Cookie Clicker: also save once a minute even when nothing changed.
    this.minuteTimer += dt;
    if (this.minuteTimer > 60) this.persist();
    if (this.scene === "game" && this.game) this.updateGame(this.game, dt);
    if (this.scene === "dig" && this.dig) {
      this.handleDigEvents(stepDig(this.dig, this.mineInput, dt));
    }
    for (const balloon of this.flying) balloon.t += dt / 0.8;
    this.flying = this.flying.filter((balloon) => balloon.t < 1);

    this.saveTimer += dt;
    if (this.dirty && this.saveTimer > 3) {
      this.saveTimer = 0;
      this.persist();
    }
  }

  // Blue tiles where the picked machine can drive, gold tiles where it can work.
  updateRanges(): void {
    const machine = this.selectedMachine();
    if (!machine || this.driving === machine.id) {
      this.driveTiles = [];
      this.workTiles = [];
      return;
    }
    this.driveTiles = reachable(this.world, machine, 6);
    const room = this.trayRoom();
    const work: Pos[] = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (jobFor(this.world, machine, x, y, room)) work.push({ x, y });
      }
    }
    this.workTiles = work;
  }

  // ---------- drawing ----------

  draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (this.scene === "game" && this.game) {
      ctx.save();
      if (this.game.kind === "defense") drawDefense(ctx, this.game.state, this.time);
      else drawClaw(ctx, this.game.state, this.time);
      ctx.restore();
      return;
    }
    this.drawMap(ctx);
    this.drawColumn(ctx);
    if (this.scene === "map") {
      if (this.camera.labels) {
        this.drawUnitWindow(ctx);
        this.drawTerrainWindow(ctx);
      }
      this.drawFlyingGems(ctx);
      this.drawParticles(ctx);
      return;
    }
    // Other screens open as a window over the map.
    ctx.fillStyle = "rgba(60, 40, 80, 0.45)";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(OX, 0);
    roundRect(ctx, 0, 0, SW, SH, 18);
    ctx.clip();
    switch (this.scene) {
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
    ctx.restore();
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

  // A tactics-style info window: a rounded panel with a soft border.
  panel(ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, title: string): void {
    ctx.save();
    roundRect(ctx, box.x, box.y, box.w, box.h, 12);
    const fill = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    fill.addColorStop(0, "rgba(255, 250, 255, 0.95)");
    fill.addColorStop(1, "rgba(240, 228, 255, 0.95)");
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "#b79cff";
    ctx.lineWidth = 2;
    ctx.stroke();
    roundRect(ctx, box.x + 3, box.y + 3, box.w - 6, box.h - 6, 10);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = "800 12px ui-rounded, system-ui, sans-serif";
    ctx.fillStyle = "#7a5aa8";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(title, box.x + 12, box.y + 18);
    ctx.restore();
  }

  // Text that squeezes to fit when a maxWidth is given, so it never spills out of a window.
  text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size = 11, weight = 600, color = "#5b3b78", align: CanvasTextAlign = "left", maxWidth?: number): void {
    ctx.font = `${weight} ${size}px ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    if (maxWidth !== undefined && maxWidth > 0) ctx.fillText(value, x, y, maxWidth);
    else ctx.fillText(value, x, y);
  }

  bar2(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, value: number, color: string): void {
    roundRect(ctx, x, y, w, 7, 3.5);
    ctx.fillStyle = "rgba(91, 59, 120, 0.15)";
    ctx.fill();
    if (value > 0) {
      roundRect(ctx, x, y, Math.max(7, w * Math.min(1, value)), 7, 3.5);
      ctx.fillStyle = color;
      ctx.fill();
    }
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

  drawFlyingGems(ctx: CanvasRenderingContext2D): void {
    const end = { x: PIT_AT.x + PIT_W * PIT_SCALE * 0.5, y: PIT_AT.y - 6 };
    for (const gem of this.flyingGems) {
      if (gem.t < 0) continue;
      const k = gem.t;
      const ease = k * k * (3 - 2 * k);
      const x = gem.from.x + (end.x - gem.from.x) * ease;
      const y = gem.from.y + (end.y - gem.from.y) * ease - Math.sin(k * Math.PI) * 80;
      drawGem(ctx, gem.level, x, y, 5, this.time);
    }
  }

  // The map: every tile and what stands on it, back to front.
  drawMap(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#d8eeff");
    sky.addColorStop(0.6, "#f6e8ff");
    sky.addColorStop(1, "#ffe9f4");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, COLUMN_X - 4, H);
    ctx.clip();
    const camera = this.camera;
    ctx.translate(camera.dx, camera.dy);
    ctx.scale(camera.zoom, camera.zoom);
    drawGlobe(ctx, this.time);
    const near = camera.toMap({ x: -40, y: -40 });
    const far = camera.toMap({ x: COLUMN_X + 40, y: H + 96 });
    const picked = this.selectedMachine();
    const driven = this.drivenMachine();
    const showRange = this.scene === "map" && picked !== null && driven === null;
    const driveSet = new Set(this.driveTiles.map((pos) => `${pos.x},${pos.y}`));
    const trail = this.mapTab === "terraform" && driven && this.landTool === "extend" ? this.shorePath : null;
    const trailSet = new Set(trail?.map(pos => `${pos.x},${pos.y}`));
    const workSet = new Set(this.workTiles.map((pos) => `${pos.x},${pos.y}`));
    const pathSet = new Set((picked?.path ?? []).map((pos) => `${pos.x},${pos.y}`));
    const roadLevel = new Map<string, number>();
    for (const route of ROUTES) {
      for (const pos of ROUTE_TILES[route]) {
        const key = `${pos.x},${pos.y}`;
        roadLevel.set(key, Math.max(roadLevel.get(key) ?? 0, this.world.roads[route]));
      }
    }

    // Paint the surface before any tall objects so a neighboring cell
    // cannot clip a tree, driver or the far end of an inserter.
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const p = globePoint(x, y);
      if (p.x < near.x || p.x > far.x || p.y < near.y || p.y > far.y) continue;
      drawGround(ctx, this.world, x, y, this.time, roadLevel.get(x + "," + y) ?? 0);
    }

    const tint = (x: number, y: number, fill: string, stroke: string) => {
      globePath(ctx, x, y);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    };

    // Things that stand on the map, drawn in order from back to front.
    const things: { depth: number; draw: () => void }[] = [];
    const drawTransitTile = prepareTransit(ctx, this.world, null, this.time, things);
    for (const pile of this.world.piles) {
      const p = this.screenOf(pile.x, pile.y);
      things.push({ depth: pile.x + pile.y + 0.4, draw: () => drawGemStack(ctx, pile.gems, p.x + 9, p.y, this.time) });
    }
    const tool = this.buildTool;
    const preview = tool === "road" ? roadPath(this.world, this.roadStart ?? this.cursor, this.cursor)
      : tool === "gem" || tool === "freight" ? beltPath(this.world, tool, this.cursor.x, this.cursor.y) : null;
    const track = new Set(preview?.map(t => `${t.x},${t.y}`));
    for (const machine of this.world.machines) {
      things.push({ depth: Math.round(machine.x) + Math.round(machine.y) + 0.6, draw: () => this.drawMachineOnMap(ctx, machine) });
    }
    for (const walker of this.world.walkers) {
      things.push({ depth: Math.round(walker.x) + Math.round(walker.y) + 0.7, draw: () => this.drawWalker(ctx, walker) });
    }
    const cart = cartSpot(this.world);
    if (cart) {
      const load = this.cartLoad();
      things.push({ depth: Math.round(cart.x) + Math.round(cart.y) + 0.65, draw: () => drawCart(ctx, this.screenOf(cart.x, cart.y), this.time, load) });
    }
    things.sort((a, b) => a.depth - b.depth);
    let next = 0;

    for (let depth = 0; depth <= COLS + ROWS - 2; depth += 1) {
      for (let x = Math.max(0, depth - (ROWS - 1)); x <= Math.min(COLS - 1, depth); x += 1) {
        const y = depth - x;
        const base = baseTile(x, y);
        const terrain = terrainAt(this.world, x, y);
        const p = globePoint(x, y);
        if (p.x < near.x || p.x > far.x || p.y < near.y || p.y > far.y) continue;
        const key = `${x},${y}`;
        if (this.forestTool === "plant" && this.cursor.x === x && this.cursor.y === y && canPlantTree(this.world, x, y)) {
          tint(x, y, "rgba(28, 191, 104, .36)", "#c4ffda");
        }

        drawTransitTile(x, y, p);
        if (track.has(key)) tint(x, y, "rgba(81,156,243,.44)", "#d4efff");
        else if ((tool === "gem" || tool === "freight") && preview && inReach(this.cursor, { x, y })) {
          tint(x, y, "rgba(255,209,77,.34)", "#ffe388");
        }
        if (showRange) {
          if (workSet.has(key)) tint(x, y, "rgba(255, 196, 60, 0.45)", "rgba(200, 140, 20, 0.8)");
          else if (driveSet.has(key)) tint(x, y, "rgba(92, 160, 255, 0.32)", "rgba(60, 120, 220, 0.55)");
        }
        if (pathSet.has(key)) tint(x, y, "rgba(255, 255, 255, 0.35)", "rgba(255, 255, 255, 0.9)");
        if (trailSet.has(key)) {
          tint(x, y, "rgba(46, 163, 255, .67)", "#e3f9ff");
          ctx.fillStyle = "#fff";
          circle(ctx, p.x, p.y, 3);
          ctx.fill();
        }
        if (driven && this.landTool && canShapeLand(this.world, driven, this.landTool, x, y)) {
          tint(x, y, "rgba(255, 211, 46, .86)", "#fff7cd");
          if (this.landTool === "extend") this.text(ctx, "+", p.x, p.y, 16, 900, "#885207", "center");
        }
        const spot = spotAt(this.world, x, y);
        if (spot) {
          const digging = this.world.walkers.some((walker) => walker.spot === spot.id && walker.digging);
          drawDigSpot(ctx, p, spot.size, spot.dug, this.time, digging);
        }
        if (this.scene === "map" && this.cursor.x === x && this.cursor.y === y) {
          tint(x, y, "rgba(255,255,255,.2)", driven ? "#ffd23f" : "#ffffff");
        }
        switch (terrain) {
          case "tree": {
            const growth = treeAt(this.world, x, y) ?? 1;
            if (growth === 1 && (this.forestTool === "cut" || this.forestTool === "truck")) {
              tint(x, y, "#f7d569", "#ffffe8");
            }
            drawTree(ctx, p, this.time, x * 3 + y, growth);
            break;
          }
          case "boulder":
            drawBoulder(ctx, p);
            break;
          case "bramble":
            drawBramble(ctx, p, this.time);
            break;
          default:
            break;
        }
        if (base.building) this.drawBuilding(ctx, base.building, p);
        for (const spot of BALLOON_SPOTS) {
          const post = BALLOON_POSTS[spot];
          if (post.x === x && post.y === y) this.drawBalloonPost(ctx, spot, p);
        }
      }
      // Machines and friends standing on this row of tiles.
      while (next < things.length && (things[next]?.depth ?? Infinity) < depth + 1) {
        things[next]?.draw();
        next += 1;
      }
    }
    while (next < things.length) {
      things[next]?.draw();
      next += 1;
    }

    // Town names.
    if (camera.labels) for (const spot of BALLOON_SPOTS) {
      const at = TOWN_LABELS[spot];
      const p = globePoint(at.x, at.y);
      const friends = this.townFriends(spot).length;
      this.label(ctx, `${REGION_NAMES[spot]} · ${friends}/${townCapacity(this.save, this.world, spot)}`, p.x, p.y - 30, 10);
    }

    // The fairy hovers over the tile cursor.
    if (this.scene === "map" && !driven) {
      const p = globePoint(this.cursor.x, this.cursor.y);
      drawFairy(ctx, p.x + 14, p.y - 36 + Math.sin(this.time * 3) * 3, this.time, 1);
    }
    ctx.restore();
    if (this.scene === "map" && camera.labels) {
      const hint = driven
        ? `${this.landTool ? LAND_TOOLS[this.landTool] : findDesign(driven.kind).name} · Arrows drive · Space acts · Esc stops`
        : "Drag to pan · Scroll to zoom · Click a tile to act";
      this.label(ctx, hint, 528, 580, 10);
    }
  }

  drawBuilding(ctx: CanvasRenderingContext2D, building: Building, p: ScreenPoint): void {
    switch (building) {
      case "workshop": {
        const printing = this.world.printing;
        drawWorkshop(ctx, p, this.time, printing ? { color: findDesign(printing.kind).color, t: printing.t } : null);
        break;
      }
      case "mine":
        drawMineDoor(ctx, p, this.time);
        break;
      case "shed":
        drawShed(ctx, p, this.shedTotal());
        break;
      case "garage":
        drawGarage(ctx, p);
        break;
      case "pit":
        drawPitFountain(ctx, p, this.time);
        drawChute(ctx, p.x + 14, p.y - 19, this.save.chuteRank, this.time, this.shot, this.firstGemLevel(), this.save.autoDrop);
        break;
      case "shop":
        drawShopStall(ctx, p);
        break;
    }
  }

  drawBalloonPost(ctx: CanvasRenderingContext2D, spot: BalloonSpot, p: ScreenPoint): void {
    const tied = this.save.tied[spot].slice(-6);
    if (tied.length === 0) return;
    ctx.fillStyle = "#8a5a3c";
    ctx.fillRect(p.x - 1.5, p.y - 12, 3, 14);
    tied.forEach((item, index) => {
      const bx = p.x + (index - (tied.length - 1) / 2) * 8;
      const by = p.y - 40 - (index % 2) * 8 + Math.sin(this.time * 2 + index) * 2;
      ctx.strokeStyle = "rgba(80, 60, 90, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 12);
      ctx.lineTo(bx, by + 7);
      ctx.stroke();
      drawLatexBalloon(ctx, item.kind, balloonColor(item), bx, by, 6, 1, this.time);
    });
  }

  drawMachineOnMap(ctx: CanvasRenderingContext2D, machine: Machine): void {
    const p = this.screenOf(machine.x, machine.y);
    const driver = this.driverOf(machine);
    const driven = this.driving === machine.id;
    const working = machine.job !== null && machine.path.length === 0;
    const cargo = machine.kind === "logger" ? machine.logs : DESIGNS.reduce((sum, design) => sum + machine.cargo[design.kind], 0);
    const job = working ? machine.job : null;
    const manual = this.manualDig?.id === machine.id && !machine.path.length ? this.manualDig : null;
    const digging = job && isExcavator(machine.kind) && (job.kind === "dig" || job.kind === "clear") ? job : null;
    const digPhase = digging ? digging.done / WORK_SECONDS[digging.kind] : manual ? (this.time - manual.start) / 1.2 : undefined;
    const digTarget = digging ? this.screenOf(digging.tx, digging.ty)
      : manual ? this.screenOf(manual.tile.x, manual.tile.y) : undefined;
    const facing = digging?.kind === "clear" ? facingFor(digging.tx - machine.x, digging.ty - machine.y) : machine.facing;
    drawMachine(ctx, machine.kind, p, facing, this.time, {
      working: working || !!manual,
      digPhase,
      digTarget,
      cargo,
      gems: machine.gems,
      selected: this.selected?.type === "machine" && this.selected.id === machine.id,
      scale: 1.3,
      driver: driven
        ? (x, y) => drawFairy(ctx, x, y - 6, this.time, 1)
        : driver
          ? (x, y, size) => drawCreature(ctx, this.wearing(driver.kind), x, y, size, this.time, { hop: 0, facing: 1, happy: true, shades: driver.spy })
          : null,
    });
    if (driver && this.world.rockCarrier === driver.id) drawBoulder(ctx, { x: p.x, y: p.y - 29 });
    if (!this.camera.labels) return;
    if (machine.auto && !driver && this.scene === "map") {
      this.label(ctx, "needs a driver", p.x, p.y - 40, 9);
    } else if (machine.kind === "truck" && machine.gems.length && this.scene === "map") {
      this.label(ctx, plural(machine.gems.length, "gem"), p.x, p.y - 43, 9);
    } else if (cargo > 0 && machine.kind !== "truck" && this.scene === "map") {
      this.label(ctx, machine.kind === "logger" ? `${cargo} wood` : `carrying ${plural(cargo, "piece")}`, p.x, p.y - 40, 9);
    }
  }

  drawWalker(ctx: CanvasRenderingContext2D, walker: Walker): void {
    const resident = this.residents.find((item) => item.id === walker.id);
    if (!resident) return;
    const p = this.screenOf(walker.x, walker.y);
    const dig = walker.digging ? Math.abs(Math.sin(this.time * 8)) * 0.4 : 0;
    const facing: 1 | -1 = walker.facing === "se" || walker.facing === "ne" ? 1 : -1;
    const picked = this.selected?.type === "friend" && this.selected.id === resident.id;
    if (picked) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ellipse(ctx, p.x, p.y + 1, 11, 5);
      ctx.stroke();
    }
    drawCreature(ctx, this.wearing(resident.kind), p.x, p.y + 2, 7.5, this.time, {
      hop: resident.hop > 0 ? resident.hop : dig,
      facing,
      happy: resident.happyFor > 0,
      shades: resident.spy,
    });
    if (walker.site && !walker.path.length) {
      const wiring = (walker.site.build ?? 0) >= 0.65;
      ctx.fillStyle = wiring ? "#a2fafa" : "#ffcd67";
      for (let i = 0; i < 3; i++) {
        const phase = (this.time * 2 + i / 3) % 1;
        circle(ctx, p.x + 7 + phase * (i - 1) * 8, p.y - 3 - 10 * phase, 2 * (1 - phase));
        ctx.fill();
      }
      if (this.camera.labels) this.label(ctx, wiring ? "Wiring" : "Building", p.x, p.y - 34, 9);
    }
    if (this.world.rockCarrier === resident.id) {
      drawBoulder(ctx, { x: p.x, y: p.y - 23 + Math.sin(this.time * 4) * 2 });
    } else if (this.camera.labels && resident.level > 1) this.drawLevel(ctx, p.x + 9, p.y - 22, resident.level, true);
  }

  drawLevel(ctx: CanvasRenderingContext2D, x: number, y: number, level: number, small = false): void {
    const r = small ? 6 : 7.5;
    ctx.save();
    ctx.fillStyle = level >= MAX_PAID_LEVEL ? "#ffb3e0" : "#fff3a0";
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

  // Top left: who or what is under the cursor, like a tactics unit window.
  drawUnitWindow(ctx: CanvasRenderingContext2D): void {
    const box = UNIT_BOX;
    const machine = this.drivenMachine() ?? this.selectedMachine() ?? machineAt(this.world, this.cursor.x, this.cursor.y) ?? null;
    const friend = machine ? null : (this.selectedFriend() ?? this.friendOnTile(this.cursor.x, this.cursor.y));
    if (machine) {
      const design = findDesign(machine.kind);
      this.panel(ctx, box, design.vehicle ? "Construction vehicle" : "Farm machine");
      ctx.save();
      roundRect(ctx, box.x + 10, box.y + 26, 72, 70, 10);
      ctx.fillStyle = "#e7f6df";
      ctx.fill();
      ctx.clip();
      drawMachine(ctx, machine.kind, { x: box.x + 46, y: box.y + 74 }, "se", this.time, {
        working: false,
        cargo: machine.kind === "logger" ? machine.logs : DESIGNS.reduce((sum, item) => sum + machine.cargo[item.kind], 0),
        selected: false,
        scale: 1.3,
        driver: null,
      });
      ctx.restore();
      const fit = box.w - 100;
      this.text(ctx, design.name, box.x + 92, box.y + 40, 14, 800, undefined, "left", fit);
      const driver = this.driverOf(machine);
      const who = this.driving === machine.id ? "Driver: you!" : driver ? `Driver: ${driver.kind.name} ★${driver.level}` : machine.auto ? "Driver: nobody yet" : "Driver: waiting for you";
      this.text(ctx, who, box.x + 92, box.y + 58, 11, 600, undefined, "left", fit);
      this.text(ctx, this.machineStatus(machine), box.x + 92, box.y + 74, 10, 600, "#8a6fb0", "left", fit);
      this.text(ctx, machine.auto ? "Auto on · D drive · A auto" : "Auto off · D drive · A auto", box.x + 92, box.y + 92, 10, 700, "#7a5aa8", "left", fit);
      return;
    }
    if (friend) {
      this.panel(ctx, box, REGION_NAMES[friend.kind.home]);
      ctx.save();
      roundRect(ctx, box.x + 10, box.y + 26, 72, 70, 10);
      ctx.fillStyle = friend.kind.dwarf ? "#ece8f6" : "#ffeef7";
      ctx.fill();
      ctx.clip();
      drawCreature(ctx, this.wearing(friend.kind), box.x + 46, box.y + 86, 15, this.time, { hop: 0, facing: 1, happy: true, shades: friend.spy });
      ctx.restore();
      const fit = box.w - 120;
      this.text(ctx, friend.kind.name, box.x + 92, box.y + 40, 14, 800, undefined, "left", fit);
      this.drawLevel(ctx, box.x + 240, box.y + 36, friend.level);
      this.text(ctx, ABILITY_NAMES[friend.kind.home], box.x + 92, box.y + 58, 11, 700, undefined, "left", fit);
      const driven = this.world.machines.find(machine => this.driverOf(machine)?.id === friend.id);
      const job = driven ? `Driving ${findDesign(driven.kind).name}`
        : friend.kind.home === "muddy" ? "Digs up blueprints and plans"
        : friend.kind.home === "mountain" ? "Mines, prints and wires belts" : "Drives a machine on Auto";
      this.text(ctx, job, box.x + 92, box.y + 74, 10, 600, "#8a6fb0", "left", box.w - 100);
      this.text(ctx, friend.kind.dwarf ? "Cast pewter figure" : "Glossy resin figure", box.x + 92, box.y + 92, 10, 600, "#8a6fb0", "left", box.w - 100);
      return;
    }
    this.panel(ctx, box, "Fairy Garden Automation");
    this.text(ctx, "Pick a machine to send it out.", box.x + 12, box.y + 42, 11);
    this.text(ctx, "Click fields and dig spots to work", box.x + 12, box.y + 60, 11);
    this.text(ctx, "them by hand. Tab picks a machine.", box.x + 12, box.y + 76, 11);
    this.text(ctx, `${this.world.machines.length} machines · ${this.residents.length} friends`, box.x + 12, box.y + 95, 10, 700, "#8a6fb0");
  }

  friendOnTile(x: number, y: number): Resident | null {
    const walker = this.world.walkers.find((item) => Math.round(item.x) === x && Math.round(item.y) === y);
    return walker ? (this.residents.find((resident) => resident.id === walker.id) ?? null) : null;
  }

  // Bottom left: the tile under the cursor.
  drawTerrainWindow(ctx: CanvasRenderingContext2D): void {
    const box = TERRAIN_BOX;
    const { x, y } = this.cursor;
    const base = baseTile(x, y);
    const terrain = terrainAt(this.world, x, y);
    const region = regionAt(x, y);
    const town = region === "village" ? "Fairy village" : REGION_NAMES[region];
    this.panel(ctx, box, `${town} · tile ${x + 1},${y + 1}`);
    let title = base.building ? BUILDING_NAMES[base.building] : TERRAIN_NAMES[terrain];
    let detail = "";
    let extra = "";
    const plot = plotAt(this.world, x, y);
    const spot = spotAt(this.world, x, y);
    if (plot) {
      title = plot.soil === undefined ? "Gem field" : gemColor(plot.soil).name + " soil";
      if (plot.stage === "wild") detail = "Wild: needs tilling";
      else if (plot.stage === "tilled") detail = "Tilled: ready to plant";
      else if (plot.stage === "growing") detail = `Growing: ${Math.floor(plot.grow * 100)}%${plot.fed ? ", fed" : ""}`;
      else detail = `Ripe · ${plot.fed ? 2 : 1} ${gemColor(cropColor(plot)).name} gem${plot.fed ? "s" : ""}`;
      extra = plot.fed || plot.stage !== "growing" ? "Click to work it by hand" : "Feed it with a Sprinkle Spreader";
    } else if (spot) {
      title = "Dig spot";
      detail = `${plural(spot.size, "blueprint piece")} in the mud`;
      extra = spot.dug > 0 ? `Dug ${Math.floor(spot.dug * 100)}%` : "Click three times to dig it up";
    } else if (base.building === "workshop") {
      const printing = this.world.printing;
      detail = printing ? `Printing a ${findDesign(printing.kind).name}` : "The 3D printer is idle";
      extra = "Pewter dwarfs run it";
    } else if (base.building === "shed") {
      detail = `${plural(this.shedTotal(), "piece")} waiting for the cart`;
      extra = "Pieces go up the Meadows road";
    } else if (base.building === "mine") {
      detail = "Click to dig in the mine";
      extra = "Balloons, metal and Crabby Red Belly";
    } else if (base.building === "garage") {
      detail = "Idle machines park here";
    } else if (base.building === "pit") {
      detail = "Gems from the fields land here";
    } else if (base.building === "shop") {
      detail = "Recruit and level up friends";
    } else if (terrain === "road") {
      const route = ROUTES.find((item) => ROUTE_TILES[item].some((pos) => pos.x === x && pos.y === y));
      detail = route ? ROAD_NAMES[this.world.roads[route]] ?? "" : "";
      extra = "Machines go faster on roads";
    } else if (terrain === "boulder" || terrain === "bramble") {
      detail = "Blocks the way";
      extra = terrain === "boulder" ? "A Unicorn Foal can lift it" : "Clear with a dozer";
    } else if (terrain === "rock" || terrain === "peak") {
      detail = `Height ${base.height}: too steep to drive`;
      extra = "Friends can climb it";
    } else if (terrain === "tree") {
      const growth = treeAt(this.world, x, y) ?? 1;
      detail = growth === 1 ? "Mature · 1 wood by hand" : `Sapling · ${Math.floor(growth * 100)}% grown`;
      extra = "Forestry · 3 wood by truck";
    } else if (terrain === "water") {
      detail = "Nobody can go here";
    } else {
      detail = "Open ground";
      extra = "Machines can drive here";
    }
    const picked = this.selectedMachine();
    if (picked && this.driving === null) {
      const job = jobFor(this.world, picked, x, y, this.trayRoom());
      extra = job ? `Send the ${findDesign(picked.kind).name}: ${JOB_NAMES[job]}` : extra;
    }
    // A little tile picture.
    const p = { x: box.x + 44, y: box.y + 66 };
    drawTileBlock(ctx, p, Math.min(1, this.heightAt(x, y)), terrainColor(terrain === "road" ? "grass" : terrain, 0, 0), { left: false, right: false });
    if (plot) drawGem(ctx, cropColor(plot), p.x, p.y - 8, 11, this.time);
    if (spot) drawDigSpot(ctx, p, spot.size, spot.dug, this.time, false);
    if (terrain === "boulder") drawBoulder(ctx, p);
    if (terrain === "bramble") drawBramble(ctx, p, this.time);
    if (terrain === "tree") drawTree(ctx, p, this.time, 1, treeAt(this.world, x, y) ?? 1);
    const fit = box.w - 92;
    this.text(ctx, title, box.x + 84, box.y + 42, 13, 800, undefined, "left", fit);
    this.text(ctx, detail, box.x + 84, box.y + 62, 11, 600, undefined, "left", fit);
    this.text(ctx, extra, box.x + 84, box.y + 82, 10, 600, "#8a6fb0", "left", fit);
  }

  // The column of windows on the right: the gem pool, the printer, the blueprints.
  drawColumn(ctx: CanvasRenderingContext2D): void {
    const x = COLUMN_X;
    const w = W - COLUMN_X - 6;
    // Gem pool.
    this.panel(ctx, { x: x - 4, y: 6, w: w + 8, h: 214 }, "Gem pool");
    const waiting = this.totalGemsToPlace();
    const rate = this.save.chuteRank ? `${Math.round(1 / chuteSetting(this.save.chuteRank).interval)}/s` : "chute on";
    this.text(ctx, this.save.autoDrop ? `${rate}${waiting > 0 ? ` · ${waiting} waiting` : ""}` : "chute off: click to drop", x + w - 4, 24, 9, 700, "#8a6fb0", "right");
    const pw = PIT_W * PIT_SCALE;
    const ph = PIT_H * PIT_SCALE;
    roundRect(ctx, PIT_AT.x, PIT_AT.y, pw, ph, 14);
    const water = ctx.createLinearGradient(0, PIT_AT.y, 0, PIT_AT.y + ph);
    water.addColorStop(0, "#e9f8ff");
    water.addColorStop(1, "#bfe6ff");
    ctx.fillStyle = water;
    ctx.fill();
    ctx.save();
    roundRect(ctx, PIT_AT.x, PIT_AT.y - 30, pw, ph + 30, 14);
    ctx.clip();
    for (const gem of this.pit.gems) {
      const pop = gem.age < 0.25 ? 0.6 + (gem.age / 0.25) * 0.4 : 1;
      drawGem(ctx, gem.level, PIT_AT.x + gem.x * PIT_SCALE, PIT_AT.y + gem.y * PIT_SCALE, gem.r * pop * PIT_SCALE, this.time);
    }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = "#796997";
    ctx.fillRect(PIT_AT.x + 6, PIT_AT.y + 2, pw - 12, 4);
    ctx.fillStyle = "#c8b7ea";
    ctx.fillRect(PIT_AT.x + 6, PIT_AT.y + 3, pw - 12, 1.5);
    ctx.translate(this.chuteX(), PIT_AT.y + 14);
    ctx.scale(1.25, 1.25);
    drawChute(ctx, 0, 0, this.save.chuteRank, this.time, this.shot, this.firstGemLevel(), this.save.autoDrop);
    ctx.restore();
    GEM_LADDER.forEach((_, level) => {
      const lx = x + 12 + level * 28;
      drawGem(ctx, level, lx, 204, 6, this.time);
      if (level < TOP_GEM) this.text(ctx, "›", lx + 14, 207, 10, 700, "#8a6aa8", "center");
    });

    // The 3D printer.
    const printBox = { x: x - 4, y: 228, w: w + 8, h: 98 };
    this.panel(ctx, printBox, "3D printer");
    const crew = this.crew();
    const printing = this.world.printing;
    if (printing) {
      const design = findDesign(printing.kind);
      drawMachine(ctx, printing.kind, { x: x + 30, y: 300 }, "se", this.time, { working: true, cargo: 0, selected: false, scale: 0.9, driver: null });
      this.text(ctx, design.name, x + 64, 268, 12, 800, undefined, "left", w - 70);
      this.bar2(ctx, x + 64, 278, w - 72, printing.t, design.color);
      const seconds = printSeconds(printing.kind, workshopLevels(this.world, crew.dwarfs), this.boosts());
      const left = Number.isFinite(seconds) ? `${Math.ceil(seconds * (1 - printing.t))}s left` : crew.dwarfs ? "waiting for builders" : "needs a dwarf";
      this.text(ctx, left, x + 64, 302, 10, 600, "#8a6fb0");
    } else {
      this.text(ctx, crew.dwarfs > 0 ? "Idle. Print a blueprint on the" : "Nobody runs the printer yet.", x + 8, 268, 11);
      this.text(ctx, crew.dwarfs > 0 ? "Workshop tab beside the map." : "Recruit a pewter dwarf.", x + 8, 284, 11);
    }
    this.text(ctx, `Metal bits ${this.save.metal}  ·  dwarf crew ★${crew.dwarfs}`, x + 8, 318, 10, 700, "#7a5aa8");

    // Blueprints.
    const listBox = { x: x - 4, y: 334, w: w + 8, h: 260 };
    this.panel(ctx, listBox, "Blueprints");
    const waitingPieces = this.shedTotal() + this.cartLoad() + this.carriedTotal();
    this.text(ctx, waitingPieces > 0 ? `${waitingPieces} on the way` : "", x + w - 4, 352, 9, 700, "#8a6fb0", "right");
    DESIGNS.forEach((design, index) => {
      const rowY = 370 + index * 29;
      const atPrinter = Math.min(design.pieces, this.world.pieces[design.kind === "logger" ? "tiller" : design.kind]);
      const found = designFound(this.world, design.kind);
      ctx.fillStyle = found ? design.color : "rgba(91, 59, 120, 0.2)";
      roundRect(ctx, x + 6, rowY - 10, 10, 26, 4);
      ctx.fill();
      this.text(ctx, design.name, x + 22, rowY + 1, 11, 800, found ? "#5b3b78" : "#9a88ad", "left", w - 80);
      const owned = ownedCount(this.world, design.kind);
      const status = found ? (owned > 0 ? `${owned}/${maxCopies(design.kind, this.world)} built` : "ready!") : `${atPrinter}/${design.pieces} pieces`;
      this.text(ctx, status, x + w - 4, rowY + 1, 9, 700, "#8a6fb0", "right");
      for (let i = 0; i < design.pieces; i += 1) {
        ctx.fillStyle = i < atPrinter ? "#4c8de0" : "rgba(76, 141, 224, 0.2)";
        roundRect(ctx, x + 22 + i * 14, rowY + 6, 11, 8, 2);
        ctx.fill();
      }
    });
  }

  // ---------- windows over the map ----------

  // The shop: three stalls with the friend each town is offering, and your gems.
  drawShop(ctx: CanvasRenderingContext2D): void {
    const back = ctx.createLinearGradient(0, 0, 0, SH);
    back.addColorStop(0, "#fff0f8");
    back.addColorStop(1, "#efe4ff");
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, SW, SH);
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
    this.label(ctx, "Fairy Shop", SW / 2, 84, 16);

    for (const spot of BALLOON_SPOTS) {
      const cx = STALLS[spot];
      const kind = findCreatureKind(this.offers[spot]);
      const colors: Record<BalloonSpot, string> = { emerald: "#8fe3b0", muddy: "#e6d1a0", mountain: "#c9c1e6" };
      roundRect(ctx, cx - 52, 112, 104, 166, 18);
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
      const full = this.townFriends(spot).length >= townCapacity(this.save, this.world, spot);
      const price = recruitPrice(1, this.residents.length);
      roundRect(ctx, cx - 46, 258, 92, 18, 9);
      ctx.fillStyle = full || this.sparkle() < price ? "#fffafa" : "#ffdf68";
      ctx.fill();
      this.text(ctx, full ? "Town full" : `Buy ★1 · ${price} ✨`, cx, 267, 10, 800, "#593878", "center", 88);
    }

    // Your gems and what they are worth.
    roundRect(ctx, 14, 282, SW - 28, 128, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.fill();
    this.label(ctx, `Your gems: ${this.sparkle()} sparkle`, SW / 2, 304, 12);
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
    ctx.fillText("You pay with your smallest gems first and get change back.", SW / 2, 401);

    this.label(ctx, `Wish stars ${this.pit.wishStars} · Metal bits ${this.save.metal}`, SW / 2, 440, 12);
    const tabText: Record<ShopTab, string> = {
      friends: "Click a friend to recruit. All stalls refresh!",
      stars: "Wish stars make each town's ability stronger.",
      roads: "Pewter dwarfs pave the roads with metal bits.",
    };
    this.label(ctx, tabText[this.shopTab], SW / 2, 470, 10);
    BALLOON_SPOTS.forEach((spot, index) => {
      const y = 500 + index * 26;
      const rank = clampRank(this.save.ranks[spot]);
      const special = this.save.specials.includes(spot) ? ` · ${SPECIALS[spot].name}` : "";
      this.label(ctx, `${ABILITY_NAMES[spot]} rank ${rank}${special}`, SW / 2, y, 10);
    });
    this.label(ctx, "Higher levels in Friends · Esc to close", SW / 2, 586, 9);
  }

  drawDig(ctx: CanvasRenderingContext2D): void {
    const dig = this.dig;
    if (!dig) return;
    const sky = ctx.createLinearGradient(0, 0, 0, DIG_TOP);
    sky.addColorStop(0, "#a9d8ff");
    sky.addColorStop(1, "#e6dcff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, SW, DIG_TOP);
    ctx.fillStyle = "#a79dc8";
    ctx.beginPath();
    ctx.moveTo(0, DIG_TOP);
    ctx.lineTo(60, 40);
    ctx.lineTo(120, DIG_TOP);
    ctx.lineTo(200, 30);
    ctx.lineTo(290, DIG_TOP);
    ctx.lineTo(340, 50);
    ctx.lineTo(SW, DIG_TOP);
    ctx.closePath();
    ctx.fill();

    const layers = ["#e2a96b", "#cf8f58", "#b77a4c", "#9c6a4a", "#86607a", "#6f5a8a"];
    ctx.fillStyle = "#5a4466";
    ctx.fillRect(0, DIG_TOP + DIG_ROWS * CELL - 1, SW, SH);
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
        if (cell === ROCK) {
          drawBoulder(ctx, { x: x + CELL / 2, y: y + CELL * 0.72 });
        } else if (cell === ORE) {
          // Metal nuggets, for the 3D printer and the roads.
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
    const pumper = dig.fairy ?? dig.player;
    const [px, py] = center(pumper.x, pumper.y);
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
        const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[pumper.facing];
        [endX, endY] = preview
          ? center(preview.x, preview.y)
          : center(pumper.x + (step[0] ?? 0) * (reach ?? 1), pumper.y + (step[1] ?? 0) * (reach ?? 1));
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
    if (power > 1 && !dig.fairy) {
      // A pewter dwarf helper from your mountain friends pumps along with you.
      const back = dig.player.facing === "left" ? 1 : dig.player.facing === "right" ? -1 : 0;
      const up = dig.player.facing === "down" ? -1 : dig.player.facing === "up" ? 1 : 0;
      const pumping = dig.hoseFlash > 0 ? Math.sin(this.time * 30) * 1.5 : 0;
      // Stand a little behind and to one side, so both dwarfs show in a narrow tunnel.
      const sideX = up !== 0 ? -CELL * 0.38 : 0;
      const sideY = back !== 0 ? -CELL * 0.3 : 0;
      drawDwarf(ctx, px + back * CELL * 0.3 + sideX, py + up * CELL * 0.3 + sideY + pumping, CELL * 0.68, dig.player.facing, this.time, false);
    }
    // Let the two friends pass each other in narrow tunnels.
    const [x, y] = center(dig.player.x, dig.player.y);
    const share = dig.fairy && Math.hypot(px - x, py - y) < CELL * 0.7 ? CELL * 0.2 : 0;
    const mx = x + share;
    ctx.save();
    if (dig.invulnerable > 0 && Math.floor(this.time * 10) % 2 === 0) ctx.globalAlpha = 0.4;
    if (dig.miner) {
      drawCreature(ctx, this.wearing(dig.miner), mx, y + CELL * 0.42, CELL * 0.30, this.time, {
        hop: 0, facing: dig.player.facing === "left" ? -1 : 1, happy: true,
      });
      if (dig.carryingRock) {
        ctx.save();
        ctx.translate(mx, y - CELL * 0.60 + Math.sin(this.time * 5) * 1.5);
        ctx.scale(0.78, 0.78);
        ctx.shadowColor = "#ffc3ff";
        ctx.shadowBlur = 10;
        drawBoulder(ctx, { x: 0, y: 0 });
        ctx.restore();
      }
    } else {
      drawDwarf(ctx, mx, y, CELL, dig.player.facing, this.time, false, !dig.fairy);
    }
    if (dig.fairy) {
      ctx.save();
      ctx.translate(px - share, py + 2);
      ctx.scale(0.74, 0.74);
      drawFairy(ctx, 0, 0, this.time, dig.fairy.facing === "left" ? -1 : 1);
      ctx.restore();
      this.drawMineFacing(ctx, px - share, py, dig.fairy.facing, "#78fff1");
    }
    if (dig.fairy || dig.miner) this.drawMineFacing(ctx, mx, y, dig.player.facing, "#ffda61");
    ctx.restore();

    // Top bar: depth, hearts and balloons from this trip.
    this.label(ctx, `Depth ${dig.depth}`, 46, 24, 12);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < dig.hearts ? "#ff6f9c" : "rgba(255,255,255,0.6)";
      heart(ctx, 100 + i * 20, 16, 8);
      ctx.fill();
    }
    this.label(ctx, `Dirt ${dig.dirt}`, 182, 24, 10);
    const tripBalloons = dig.balloons.slice(-8);
    tripBalloons.forEach((item, index) => {
      drawLatexBalloon(ctx, item.kind, balloonColor(item), 226 + index * 16, 26 + (index % 2) * 6, 6, 1, this.time, 6);
    });
    const parts = this.save.balloonParts;
    const progress = parts >= PARTS_PER_BALLOON ? `${parts} parts saved` : `${parts}/${PARTS_PER_BALLOON} parts`;
    this.label(ctx, `🎈 ${this.save.emptyBalloons} empty · ${progress} · metal ${this.save.metal}`, 186, 50, 10);
    const left = dig.monsters.filter((monster) => monster.state === "walk" || monster.state === "pumped").length;
    const helpers = power > 1 ? ` · helper pumps ×${power.toFixed(2).replace(/\.?0+$/, "")}` : "";
    const bossHere = dig.monsters.some((monster) => monster.boss && (monster.state === "walk" || monster.state === "pumped"));
    const what = bossHere ? `Boss + ${plural(left - 1, "critter")}` : plural(left, "critter");
    this.label(ctx, left > 0 ? `${what} to go${helpers}` : "All caught!", SW / 2, 72, 11);

    if (dig.phase !== "play") {
      ctx.save();
      ctx.fillStyle = "rgba(60, 40, 80, 0.45)";
      ctx.fillRect(0, DIG_TOP, SW, SH - DIG_TOP);
      ctx.restore();
      const title = dig.phase === "cleared" ? `Depth ${dig.depth} cleared!` : "Time for a rest";
      const detail =
        dig.phase === "cleared"
          ? `${plural(dig.balloons.length, "balloon")} floated up · ${dig.sparkles} sparkles · ${dig.ore} metal bits`
          : `You caught ${plural(dig.balloons.length, "critter")} this time`;
      this.label(ctx, title, SW / 2, 300, 18);
      this.label(ctx, detail, SW / 2, 340, 12);
    }
  }

  drawMineFacing(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate({ up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir]);
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(10, -5);
    ctx.lineTo(10, 5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#3b2b4f";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  drawTie(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#f6ecff";
    ctx.fillRect(0, 0, SW, SH);
    this.label(ctx, "Click a place to tie a balloon", SW / 2, 26, 13);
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
      roundRect(ctx, 14, panel.y, SW - 28, panel.h, 24);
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
      this.label(ctx, "Basket is empty", SW / 2, 528, 11);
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
    const cellW = (SW - 20) / columns;
    const col = Math.floor((x - 10) / cellW);
    const row = Math.floor((y - 52) / 100);
    if (col < 0 || col >= columns || row < 0 || y < 52) return undefined;
    return CREATURE_KINDS[row * columns + col];
  }

  drawBook(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#fff6e9";
    ctx.fillRect(0, 0, SW, SH);
    this.label(ctx, `Friend book · ${this.save.found.length} of ${CREATURE_KINDS.length} found`, SW / 2, 28, 13);

    const columns = 3;
    const cellW = (SW - 20) / columns;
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
        const worn = this.save.wearing[kind.id] ?? {};
        const parts = [...new Set(Object.values(worn))];
        ctx.fillText(parts.length > 1 ? "Custom outfit" : parts[0] ? findSkin(parts[0]).name : ABILITY_NAMES[kind.home], cx, cy + 14, 80);
        const best = this.residents.filter((resident) => resident.kind.id === kind.id).reduce((top, resident) => Math.max(top, resident.level), 0);
        if (best > 0) this.drawLevel(ctx, cx + cellW / 2 - 16, cy + 16, best, true);
      } else {
        const hint = kind.unlockGem > this.save.bestGem ? `Make a ${gemColor(kind.unlockGem).name} gem` : "Recruit in the shop";
        ctx.fillText(hint, cx, cy + 14);
      }
    });
    this.label(ctx, `Gem merges ${this.save.gemMerges} · Friend merges ${this.save.friendMerges} · Wish stars ${this.pit.wishStars}`, SW / 2, SH - 34, 10);
    this.label(ctx, `Deepest dig ${this.save.deepest} · Metal bits ${this.save.metal} · Click a friend for skins`, SW / 2, SH - 12, 10);
  }
}

// Kept for the tile picker's sake: one tile is this many pixels tall.
export const MAP_TILE_HEIGHT = TILE_H;
