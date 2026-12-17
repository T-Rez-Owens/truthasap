import { cargoTiles, cargoName, changeBuilding, canSetDown, dragonBuildings, type Cargo, type DragonGarden } from "./dragonling";
import { openDragonMenu } from "./dragon-dialog";
import { gardenSite, gardenSuggestions, handTools, prepareGarden, type GardenTool } from "./garden-tools";
import { ArrivalClock, finishVisit, greet, moveInPlan, nextGuest, picnicStage, type MoveInPlan } from "./neighbours";
import { autoText, moveInCard } from "./move-in";
import { openSupper } from "./supper";
import { openAdvice } from "./advice-dialog";
import type { Destination as AdviceDestination } from "./friend-advice";
import { forestCards, openForestVisit } from "./forest-visit";
import { openPoolQuest } from "./pool-quest";
import { openSkiff } from "../skiff";
import "./journey.css";
import { Fieldwork } from "./fieldwork";
import { DwarfBuilder } from "./dwarf";
import { drawRelief } from "./sandbox-marks";
import { drawTracks } from "./track-art";
import { GardenFlight } from "./flight";
import { drawFlyingFairy, drawLandmark } from "./landmark-art";
import { destinations, EXTRA_PLACES, PLACES, PLACE_NAMES, type MapTab, type Place, type Visit } from "./places";
import { drawPlanet } from "./planet";
import { PORTS, EMBER, LAST_ISLAND, hopPortal, spaceUnlocked } from "./atlas";
import { machineDepth, growthError, restoreMudHaul, mudCost, PEACH_GOAL, peachRate, recordPeaches, shore, launchMud, tapMud } from "./meadow";
import { drawBasket, drawPlans } from "./delivery-art";
import { collectPrint, spyClue, spyHint } from "./spy";
import { drawSpyTrail, spyHit } from "./spy-art";
import { openLayoutGuide } from "./expansion-ui";
import { drawDarkOcean, drawCrossings } from "./crossings-art";
import { connectGardens, stepProjects } from "./passages";
import { drawRide, RIDE_SECONDS } from "./ride";
import { renderIslandGuide } from "./island-guide";
import { ISLES, STATIONS, buildableZone, landing, regionIndex, townPoint } from "./geography";
import { sendDirt } from "./mine-soil";
import { planArea } from "./blueprints";
import { fillTerrain, restoreExpansion } from "./expansion";
import { drawCottage, drawMudArc, drawMudRoll, drawMudBasket, drawSummit } from "./meadow-art";
import { renderMeadow } from "./meadow-ui";
import { mapViewport } from "./viewport";
import { dockIcon } from "./dock-art";
import "./immersive.css";
import { CREATURE_KINDS, findCreatureKind, isForestFriend, type CreatureKind } from "./creatures";
import {
  CRACKED_DIRT,
  DIG_COLS,
  DIG_ROWS,
  HELIUM,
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
import { claimSiege, MAX_HEAT, openHeat, siegeKit, siegePrize } from "./siege";
import { createDefense, heatStats, drawDefense, keyDefense, stepDefense, tapDefense, type DefenseState } from "./defense";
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
  drawTileDetail,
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
import {
  BOAT_METAL,
  BOAT_SECTIONS,
  BOAT_SPARKLES,
  FRIEND_NAME,
  FRIEND_TIPS,
  MAX_VISITS,
  METAL_MILESTONE,
  PLAN_COST,
  PLAN_KINDS,
  PLAN_NAMES,
  PLAN_SIZE,
  addBlueprint,
  balloonMissing,
  blueprintAt,
  boatPartsLeft,
  buildingAt,
  depotTile,
  canPlan,
  canPressBalloon,
  canReach,
  canStartBoat,
  carryRoom,
  footprint,
  hasSlip,
  machineBuiltLand,
  metalRate,
  needs,
  planBox,
  portalHop,
  pressBalloon,
  recordMetal,
  removeBlueprint,
  saveSlice,
  settleFriend,
  spotPart,
  startBoat,
  stepSlice,
  talkToFriend,
  tidyPlans,
  tinkerLevel,
  type PlanKind,
  type SliceEvent,
  type SliceState,
} from "./slice";
import { drawBoat, drawHeliumBubble, drawPeka, drawRobot, drawSlip } from "./slice-draw";
import {
  PAL_IDS,
  PAL_MAX,
  PAL_VISIT_SECONDS,
  PALS,
  ROKU_GEM_HOME,
  hideMonkeys,
  monkeyReward,
  monkeysHiding,
  nextStep,
  palArrived,
  palLevel,
  portalCarriesMetal,
  portalLoads,
  portalReady,
  rokuClearBonus,
  rokuOre,
  rokuPace,
  sesseoHearts,
  sesseoHints,
  sesseoSpotSparkle,
  stepPals,
  visitPal,
  welcomeSooner,
  type GuideFacts,
  type MachineFacts,
  type PalId,
  type Step,
} from "./story-friends";
import { drawPal } from "./story-friends-draw";
import { GardenLibrary } from "./profiles";
import { mountLauncher } from "./launcher";
import { openAtlas, type AtlasPanel, type AtlasView } from "./atlas-ui";
import { routeGem } from "./circuits";
import { drawGround } from "./globe-tiles";
import { GLOBE_TILES, drawGlobe, globePoint, globePick, globePath } from "./globe";
import { grassYield } from "./world";
import { GRASS } from "./cargo";
import {openDerby} from "./derby-ui";
import { SEATS_PER_BLANKET, picnicCapacity, blanketAt, picnicGuest, stepPicnic } from "./picnic";
import { drawPicnics } from "./picnic-art";
import { renderPasture } from "./pasture-ui";
import { openQuarries } from "./quarry-ui";
import { stepQuarries } from "./quarry";
import { minerStatus } from "./provision";
import { ship } from "./shipping";
import { soilUnlocked } from "./soil";
import { CLOTHES, costumePrizes, equipClothingItem, findClothingItem, isWearing, clothingPrice, unlockClothingItem, wearOutfit, type Outfit } from "./clothes";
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
import { roadAt, roadPath, buildRoad, canUpgradeRoad, removeRoad } from "./roads";
import { inLane, roadReach } from "./road-traffic";
import { mountTraffic } from "./road-ui";
import { restorePaving } from "./paving";
import { looseGems, carryByHand } from "./haul";
import { drawGemStack, drawChute } from "./freight-draw";
import {
  BOSSES,
  bossAtDepth,
  nextBossDepth,
  nextCrabbyDepth,
  CRABBY,
  LENT_BALLOONS,
  MAX_EMPTY_BALLOONS,
  balloonBoost,
  balloonColor,
  balloonStars,
  canMergeTriple,
  bossPumps,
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
  TOWN_SQUARES,
  walkerCanEnter,
  canShapeLand,
  canPlantTree,
  plantTree,
  cutTree,
  treeAt,
  isExcavator,
  driverHome,
  neighbors,
  WORK_SECONDS,
  shapeLand,
  facingTile,
  heightAt,
  moveRock as moveGardenRock,
  type LandTool,
  BUILDINGS,
  BUILDING_NAMES, buildingSite, serviceSite, structureAt,
  MIN_TILE,
  DESIGNS,
  MAX_ROAD,
  ROAD_NAMES,
  ROUTES,
  ROUTE_NAMES,
  ROUTE_TILES,
  indexOfTile,
  MAX_TILE,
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
  machineCanEnter,
  maxCopies,
  nextRoadCost,
  orderMachine,
  ownedCount,
  piecesFound,
  plotAt,
  printCost,
  printSeconds,
  reachable,
  biomeAt,
  regionAt,
  searchPath,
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

// The crate on the first boat home from Pine Key.
const STARTER_METAL = 6;
const STARTER_DIRT = 10;

type Scene = "map" | "shop" | "dig" | "balloons" | "book" | "game" | "peka" | "boat" | "pal";
type ShopTab = "friends" | "stars" | "roads";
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
const INSPECT_BOX = { x: 2, y: 2, w: 258, h: 106 };
const DIG_TOP = 96;
const CELL = SW / DIG_COLS;
const MAX_BASKET = 40;
const STIR_WAIT = 20;
const TIE_PANELS: Record<BalloonSpot, { y: number; h: number }> = {
  mountain: { y: 46, h: 140 },
  emerald: { y: 196, h: 140 },
  muddy: { y: 346, h: 140 },
};
// Where each town ties its balloons on the map.
const LAND_TOOLS: Record<LandTool, string> = {
  extend: "Add land", field: "Growing plot", dirt: "Raw dirt", mud: "Mud", raise: "Raise", lower: "Lower",
};
const TOWN_LABELS: Record<BalloonSpot, Pos> = {
  mountain: { x: 2, y: 1 },
  emerald: { x: 11, y: 0 },
  muddy: { x: 1, y: 12 },
};

const TERRAIN_NAMES: Record<Terrain, string> = {
  dirt: "Raw dirt",
  grass: "Emerald grass",
  mud: "Mud",
  water: "Puddle pond",
  rock: "Rocky ground",
  peak: "Mountain peak",
  road: "Road",
  field: "Growing plot",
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
    "Welcome to Garden Isle! Clear a mine floor and follow the blue footprints for your first machine designs. Click a field in Emerald Valley to work it by hand while you wait.",
  shop: "Spend gems in the shop. Each gem is worth sparkle: Pink 1, Peach 3, Lemon 9 and so on. You pay with your smallest gems first and get change back.",
  dig: "You're piloting the mine robot! Dig with the arrows. Face a critter and tap Pump until it floats away. Each balloon is pressed from 1 helium, 1 metal and 1 sparkle, so dig those up too. In Two players, the fairy pumps and the pilot digs.",
  sparkleBalloon: "A sparkle! Sparkles go into balloons with helium and metal, and Peka uses them to build the boat.",
  helium: "A helium pocket! Helium floats near the top of the mine. The robot presses it into balloons with 1 metal and 1 sparkle.",
  landBuilt: "New land! The blueprint filled up and turned real. Lay out more on the Build plans panel by the mine.",
  peka: "This is Peka. Talking with her is optional, but every visit grows her Tinkerer skill and she always shares a tip that works.",
  boat: "The boat slip. The blueprint is on the left. What Peka builds is on the right, and she uses some silly things, so spot them!",
  balloons:
    "Click a town to tie a balloon there. Every 3 balloons in a town raise the starting level of new neighbors by one, up to level 3.",
  merge:
    "Merge two friends of the same kind on the Friends tab. The stronger one gains a level, even past ★5.",
  stars:
    "You earned a wish star! You get one for every 10 gem merges, each new gem color and three Rainbow gems. Spend them in the Shop on town abilities, or on clothes in the Friend book.",
  found:
    "A whole blueprint! Open the Workshop tab beside the map, or click the workshop on Dwarf Metal Mountain, and press Print. The pewter dwarfs need metal bits to print with.",
  machine:
    "Your first machine! Click it to pick it. Blue tiles show where it can drive and gold tiles show where it can work. Click a gold tile to send it, press D to drive it, or leave it on Auto with a friend at the wheel.",
  drive: "You're driving! The arrow keys move one tile along the curved grid. Space uses the machine's tool. Esc gets out.",
  driver: "Each Auto machine needs one driver. Make room for Muddy Meadows friends for excavators and Emerald Valley friends for other machines.",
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

// The same picture under a slightly different address, so an animation that
// plays once starts again. A data address takes a harmless extra setting; a file
// address takes a query.
export function replayUrl(url: string, play: number): string {
  if (play <= 1 || !url) return url;
  if (url.startsWith("data:")) return url.replace(/^data:([^;,]*)/, `data:$1;play=${play}`);
  const hash = url.indexOf("#");
  const base = hash >= 0 ? url.slice(0, hash) : url;
  const rest = hash >= 0 ? url.slice(hash) : "";
  return `${base}${base.includes("?") ? "&" : "?"}play=${play}${rest}`;
}

// What the page that holds the game can hand it.
export type FairyGardenOptions = {
  // Where Eli's animation of how Crabby Red Belly got his color lives.
  crabbyOrigin?: string;
};

export function mountFairyGarden(host: HTMLElement, options: FairyGardenOptions = {}): FairyGardenHandle {
  const library = new GardenLibrary();
  let stop = () => {};
  function menu() {
    stop();
    stop = mountLauncher(host, library, data => {
      stop();
      const app = new FairyGardenApp(host, library, data, menu, options);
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
  fieldwork?: Fieldwork;
  quarryOpen = false;
  closeDerby?: () => void;
  dragonTool: Cargo | "choose" | null = null;
  dragonDrops = new Map<number, Pos>();
  dragonFlame: {at:Pos; start:number} | null = null;
  gardenTool: GardenTool | null = null;
  gardenSpot: Pos | null = null;
  freightDetail = false;
  flight = new GardenFlight();
  ride?: { index: number; elapsed: number; returning: boolean };
  flyKeys = new Set<Facing>();
  flyBar = el("nav", "fgst-flight");
  flyList = el("button", "fgst-glass");
  interact = el("button", "fgst-glass fgst-interact");
  hoverPlace: Place | null = null;
  places = destinations(false, false);
  resetKeys = () => {
    this.mineInput.reset();
    this.flyKeys.clear();
    this.driveDir = null;
  };
  planet = false;
  zoomFrame?: { image: HTMLCanvasElement; start: number };
  islands: ReturnType<typeof drawPlanet> = [];
  mudRolls = new Map<number, number>();
  refreshMeadow?: () => void;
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
  toolbar = el("div", "fgst-tools");
  toolRows = el("div", "fgst-tool-rows");
  inspectButton = this.button("Inspect", () => this.toggleInspector(), "fgst-glass fgst-inspect");
  inspector = el("section", "fgst-inspector");
  terrainView = el("canvas", "fgst-terrain-view");
  unitView = el("canvas", "fgst-unit-view");
  dock = el("nav", "fgst-dock");
  quick = el("div", "fgst-quick");
  options = el("div", "fgst-options");
  poolView = el("canvas", "fgst-pool-view");
  drawer: "panel" | "pool" | "menu" | null = null;
  focusMode = false;
  get inspect(): boolean { return !this.inspector.hidden; }
  viewport = mapViewport(1000, 600, false, false);
  fullButton = el("button", "fgst-glass");
  focusButton = el("button", "fgst-glass");
  fullChange = () => {
    this.fullButton.textContent = document.fullscreenElement === this.root ? "Exit fullscreen" : "Fullscreen";
    this.resize();
  };

  landTool: LandTool | null = null;
  // Sealed Trees: blueprints, Peka and the boat. The blueprint in hand, and
  // the box being dragged out with it.
  slice: SliceState;
  plan: PlanKind | null = null;
  planDrag: { id: number; from: Pos; to: Pos } | null = null;
  pekaLine = "";
  pekaTip = "";
  // The story friend whose window is open, and what they just said.
  palId: PalId = "roku";
  palLine = "";
  palTip = "";
  // Friends who have arrived and been announced this session.
  palNoticed = new Set<PalId>();
  // Parts Sesseo has pointed at on the boat section being checked.
  boatHints: { section: number; rings: string[] } = { section: -1, rings: [] };
  // The always-visible next step on the map.
  nextEl = el("div", "fgst-next");
  private moveInTool = false;
  crabbyOrigin: string;
  // The cut scene or Credits window, while one is open. The game waits behind it.
  overlay: HTMLDivElement | null = null;
  originPlays = 0;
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
  shopTab: ShopTab = "friends";
  mapTab: MapTab = "workshop";
  bookPick: string | null = null;
  hudTimer = 0;
  private arrivals = new ArrivalClock();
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

  constructor(host: HTMLElement, private library: GardenLibrary, data: SaveData, private menu: () => void, options: FairyGardenOptions = {}) {
    this.host = host;
    this.save = data;
    this.crabbyOrigin = options.crabbyOrigin ?? "";
    this.world = loadWorld(this.save.world);
    connectGardens(this.save.atlas, this.world);
    this.slice = this.save.slice;

    this.root = el("div", "fgst");
    this.hud = el("div", "fgst-hud");
    const stage = el("div", "fgst-stage");
    this.canvas = el("canvas", "fgst-canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Fly with WASD or arrows. E interacts. Tap a building to fly there and enter.");
    this.canvas.tabIndex = 0;
    this.toastEl = el("div", "fgst-toast");
    this.toastEl.setAttribute("role", "status");
    this.toastEl.setAttribute("aria-live", "polite");
    this.toastEl.textContent = "Welcome to Fairy Garden Sealed Trees!";
    this.bar = el("div", "fgst-bar");
    stage.append(this.canvas, this.toolbar);
    this.saveEl = el("details", "fgst-saves");
    this.saveStatus = el("span", "fgst-saves__status");
    this.saveBox = el("textarea", "fgst-saves__box");
    this.fileInput = el("input", "fgst-saves__file");
    const version = el("p", "fgst-version", VERSION_LABEL);
    this.root.append(this.hud, this.nextEl, this.toastEl, stage, this.bar, this.dock, this.flyBar, this.quick, version);
    this.setupShell();
    document.addEventListener("fullscreenchange", this.fullChange);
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
    window.addEventListener("blur", this.resetKeys);
    window.addEventListener("resize", this.onResize);
    // Save when the page is hidden or closed, like closing a tab or switching apps.
    this.onLeave = () => this.persist();
    window.addEventListener("pagehide", this.onLeave);
    document.addEventListener("visibilitychange", this.onVisibility);
    const toCanvas = (event: MouseEvent): { x: number; y: number } | null => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      if (this.scene === "map") {
        const { x, y, scale } = this.viewport;
        return { x: (event.clientX - rect.left - x) / scale, y: (event.clientY - rect.top - y) / scale };
      }
      return {
        x: ((event.clientX - rect.left) / rect.width) * W,
        y: ((event.clientY - rect.top) / rect.height) * H,
      };
    };
    // A tap acts only on release. Dragging across a crop never harvests it.
    let press: { id: number; start: ScreenPoint; last: ScreenPoint; dragged: boolean; spin: boolean; secondary: boolean } | null = null;
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (!event.isPrimary || press) return;
      this.wakeAudio();
      const point = toCanvas(event);
      if (!point) return;
      if (this.scene !== "map") {
        this.handleTap(point.x, point.y, event.button === 2);
        return;
      }
      if (this.plan && event.button === 0 && !event.shiftKey && this.driving === null && !this.planet && !this.fieldwork) {
        // With a blueprint in hand, a press lays it down and a drag stretches it out.
        const tile = this.tileAt(point.x, point.y);
        if (tile) {
          this.planDrag = { id: event.pointerId, from: tile, to: tile };
          this.cursor = tile;
          this.canvas.setPointerCapture(event.pointerId);
          return;
        }
      }
      this.canvas.setPointerCapture(event.pointerId);
      press = { id: event.pointerId, start: point, last: point, dragged: false,
        spin: event.shiftKey || event.button === 2, secondary: event.button === 2 };
    });
    this.canvas.addEventListener("pointerup", (event) => {
      const planned = this.planDrag;
      if (planned && planned.id === event.pointerId) {
        this.planDrag = null;
        if (this.plan && this.scene === "map") this.placePlan(this.plan, planned.from, planned.to);
        return;
      }
      if (press?.id !== event.pointerId) return;
      const tap = press;
      press = null;
      if (this.scene !== "map") return;
      if (!tap.dragged && (!tap.spin || tap.secondary)) this.handleTap(tap.start.x, tap.start.y, tap.secondary);
      if (tap.spin && tap.dragged && this.mapTab === "terraform") this.renderBar();
    });
    this.canvas.addEventListener("lostpointercapture", (event) => {
      if (press?.id === event.pointerId) press = null;
      if (this.planDrag?.id === event.pointerId) this.planDrag = null;
    });
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    this.canvas.addEventListener("pointermove", (event) => {
      if (this.scene !== "map" || !event.isPrimary) return;
      const point = toCanvas(event);
      if (!point) return;
      if (this.planDrag?.id === event.pointerId) {
        const tile = this.tileAt(point.x, point.y);
        if (tile) this.planDrag.to = this.cursor = tile;
        return;
      }
      if (press?.id === event.pointerId) {
        if (Math.hypot(point.x - press.start.x, point.y - press.start.y) > 6) press.dragged = true;
        if (press.dragged) {
          this.watchingTruck = null;
          if (this.fieldwork) {
            this.fieldwork.drag(point.x - press.last.x);
            press.last = point;
            return;
          }
          if (press.spin || this.planet) this.camera.spin((point.x - press.last.x) * Math.PI / 280);
          else this.camera.pan(point.x - press.last.x, point.y - press.last.y);
          this.musicFocus = this.tileAt(390, 300);
          press.last = point;
        }
        return;
      }
      if (this.fieldwork) return this.fieldwork.point(point, false);
      if (this.planet || this.driving !== null) return;
      this.hoverPlace = this.buildTool || this.forestTool ? null : this.placeAt(point.x, point.y);
      const tile = this.forestTool ? this.forestTileAt(point.x, point.y) : this.tileAt(point.x, point.y);
      if (tile) this.cursor = tile;
    });
    this.canvas.addEventListener("pointerleave", () => { this.hoverPlace = null; });
    this.canvas.addEventListener("wheel", (event) => {
      if (this.scene !== "map" || this.fieldwork || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const point = toCanvas(event);
      if (!point) return;
      event.preventDefault();
      this.zoom(-Math.sign(event.deltaY) * 0.25, point);
      this.renderToolbar();
    }, { passive: false });

    this.buildSavePanel();

    this.resize();
    this.setScene("map");
    if (!this.save.journey.welcomed) this.storyGuide();
    if (this.awayNote) {
      this.toast(this.awayNote, 7);
      this.awayNote = "";
    }
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
  }

  destroy(): void {
    this.destroyed = true;
    this.closeDerby?.();
    this.atlasPanel?.close();
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.resetKeys);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("fullscreenchange", this.fullChange);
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
    this.planet = false;
    this.flight = new GardenFlight();
    this.flyKeys.clear();
    this.mudRolls.clear();
    this.dock.replaceChildren();
    this.shopTab = "friends";
    this.mapTab = "workshop";
    this.drawer = null;
    this.upgradePanel = null;
    this.shot = null;
    this.camera.home();
    this.pit.gems = [];
    this.pit.wishStars = this.save.wishStars;
    this.pit.splash = 0;
    for (const gem of this.save.pit) {
      addGem(this.pit, gem.level, gem.x, gem.y).age = 2;
    }
    this.world = loadWorld(this.save.world);
    connectGardens(this.save.atlas, this.world);
    if (this.animalEra) this.mapTab = "mud";
    if (this.world.activeIsland >= 0) this.arrive(this.world.activeIsland, false);
    else if (this.world.land.size) {
      this.camera.fit(GLOBE_TILES.filter(t => regionIndex(t.x, t.y) === -1 && terrainAt(this.world, t.x, t.y) !== "water").map(t => t.point));
    }
    this.residents = this.save.residents.map((saved) => this.makeResident(saved.id, saved.kind, saved.level, saved.spy === true));
    this.syncWalkers();
    restoreExpansion(this.save.expansion, this.world);
    restorePaving(this.world);
    restoreMudHaul(this.world);
    stepProjects(this.save.atlas, this.world, 0);
    // Sealed Trees: blueprints whose ground changed are put away, and Peka
    // walks home if land moved under her.
    this.slice = this.save.slice;
    this.save.balloonParts = 0;
    tidyPlans(this.slice, this.world);
    settleFriend(this.slice, this.world);
    this.plan = null;
    this.planDrag = null;
    this.pekaLine = "";
    this.pekaTip = "";
    this.palLine = "";
    this.palTip = "";
    this.palNoticed.clear();
    this.boatHints = { section: -1, rings: [] };
    const away = this.save.savedAt > 0 ? (Date.now() - this.save.savedAt) / 1000 : 0;
    this.awayNote = "";
    if (away >= 30) {
      let gained = 0, land = 0, arrivals = 0;
      const result = catchUpWorld(this.world, this.crew(), this.boosts(), away, this.trayRoom(), Math.random, (gems, dt) => {
        for (const level of gems) this.receive(level);
        this.imports(dt);
        const trip = ship(this.save, this.world, this.pit, dt);
        gained += gems.length + trip.delivered;
        land += trip.built;
        arrivals += trip.arrivals;
        return this.trayRoom();
      });
      this.syncWalkers();
      this.save.metal += result.metal;
      this.addHelium(result.helium);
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
    this.dig = null;
    this.flyingGems = [];
    this.bookPick = null;
    this.selected = null;
    this.driving = null;
  }

  makeResident(id: number, kindId: string, level = 1, spy = false): Resident {
    return { id, kind: findCreatureKind(kindId), level, hop: 0, happyFor: 0, spy };
  }

  setupShell(): void {
    this.flyBar.setAttribute("aria-label", "Fairy flight");
    this.flyList = this.button("Fly to…", () => this.destinationMenu(!!this.dock.hidden), "fgst-glass");
    this.interact = this.button("", () => this.interactHere(), "fgst-glass fgst-interact");
    this.flyBar.append(this.button("Story", () => this.storyGuide(), "fgst-glass story"), this.flyList, this.interact, this.button("Derby", () => this.enterDerby(), "fgst-glass"), this.button("Terraform", () => this.flyTo("terraform"), "fgst-glass"));
    this.dock.setAttribute("aria-label", "Choose a destination");
    this.poolView.width = 424;
    this.poolView.height = 1200;
    this.poolView.setAttribute("aria-label", "Gem pool, printer and blueprints. Tap the water to drop a gem.");
    this.poolView.onclick = e => {
      const rect = this.poolView.getBoundingClientRect();
      this.tapColumn(COLUMN_X - 4 + 212 * (e.clientX - rect.left) / rect.width,
        H * (e.clientY - rect.top) / rect.height);
    };
    const open = (type: "menu" | "pool", title: string) => {
      const b = this.button(title, () => {
        if (type === "pool" && !this.planet && this.drawer !== "pool") return this.flyTo("pool");
        this.showDrawer(this.drawer === type ? null : type);
      }, "fgst-glass");
      b.prepend(dockIcon(type));
      b.dataset.open = type;
      return b;
    };
    // Keep Inspect and its close button mounted outside the scrolling camera controls.
    this.inspectButton.title = "Toggle tile inspector (I)";
    this.inspectButton.setAttribute("aria-keyshortcuts", "I");
    this.inspectButton.setAttribute("aria-pressed", "false");
    const shortcut = el("kbd", "", "I");
    shortcut.setAttribute("aria-hidden", "true");
    this.inspectButton.append(shortcut);
    this.inspector.hidden = true;
    this.inspector.setAttribute("aria-label", "Tile inspector");
    const close = this.button("×", () => this.toggleInspector(), "fgst-inspect-close");
    close.title = "Close tile inspector (Esc)";
    close.setAttribute("aria-label", "Close tile inspector");
    close.setAttribute("aria-keyshortcuts", "Escape");
    for (const view of [this.terrainView, this.unitView]) {
      view.width = (INSPECT_BOX.w + 4) * 2;
      view.height = (INSPECT_BOX.h + 4) * 2;
    }
    this.inspector.append(this.terrainView, this.unitView, close);
    this.toolbar.append(this.inspectButton, this.inspector, this.toolRows);
    this.focusButton = this.button("Hide UI", () => this.toggleFocus(), "fgst-glass fgst-focus");
    this.focusButton.title = "Toggle controls (H)";
    this.fullButton = this.button("Fullscreen", async () => {
      try {
        if (document.fullscreenElement === this.root) await document.exitFullscreen();
        else await this.root.requestFullscreen();
      } catch {
        this.toast("Browser fullscreen is unavailable. Press H to hide controls.");
      }
    }, "fgst-glass fgst-full");
    this.fullButton.hidden = !document.fullscreenEnabled;
    // A mouse wheel also reaches actions beyond the edge of compact screens.
    for (const strip of [this.dock, this.toolbar, this.hud]) {
      strip.addEventListener("wheel", event => {
        if (event.ctrlKey || event.metaKey || !event.deltaY || !(event.target instanceof Element)) return;
        const row = event.target.closest<HTMLElement>(".fgst-row, .fgst-stats, .fgst-dock");
        if (!row || row.scrollWidth <= row.clientWidth) return;
        row.scrollLeft += event.deltaY;
        event.preventDefault();
      }, { passive: false });
    }
    this.quick.append(open("pool", "Gem pool"), open("menu", "Menu"), this.fullButton, this.focusButton);
  }

  mapBounds() {
    return this.scene === "map" ? this.viewport : { left: 0, top: 0, right: COLUMN_X - 4, bottom: H };
  }

  resize(): void {
    const map = this.scene === "map";
    const w = map ? window.innerWidth : W;
    const h = map ? window.innerHeight : H;
    this.viewport = mapViewport(w, h, !!this.drawer, this.focusMode || !!this.fieldwork);
    this.dpr = map ? Math.min(2, window.devicePixelRatio || 1, 2880 / Math.max(w, h))
      : Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
    const width = Math.round(w * this.dpr), height = Math.round(h * this.dpr);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  toggleInspector(): void {
    this.inspector.hidden = this.inspect;
    this.inspectButton.setAttribute("aria-pressed", String(this.inspect));
    if (this.drawer === "menu") this.showDrawer(null);
    if (!this.inspect) this.inspectButton.focus({ preventScroll: true });
  }

  toggleFocus(): void {
    this.focusMode = !this.focusMode;
    this.showDrawer(null);
  }

  showDrawer(drawer: typeof this.drawer): void {
    if (drawer) this.focusMode = false;
    this.destinationMenu(false);
    this.flyKeys.clear();
    if (drawer) this.flight.stop();
    this.drawer = drawer;
    this.gardenTool = null;
    if (this.dragonTool) {
      this.toastEl.classList.remove("fgst-toast--show");
      this.toastTimer = 0;
    }
    this.dragonTool = null;
    this.moveInTool = false;
    this.freightDetail = false;
    this.upgradePanel = null;
    if (drawer !== "panel") {
      this.forestTool = this.buildTool = this.roadStart = null;
    }
    this.renderBar();
    this.canvas.focus({ preventScroll: true });
  }

  machineJob(design: ReturnType<typeof findDesign>): string {
    if (this.world.meadow) {
      if (design.kind === "digger") return "scoops up mud, metal and construction plans in Muddy Meadows";
      if (design.kind === "unicorn") return "digs for mud and supplies and pushes boulders and brambles away";
      if (design.kind === "truck") return "hauls grass to the pantry on Auto";
    }
    return design.job;
  }

  abilityName(home: BalloonSpot): string {
    if (!this.animalEra) return ABILITY_NAMES[home];
    return { muddy: "Mud rollers", emerald: "Gardeners", mountain: "Miners" }[home];
  }

  ability(home: BalloonSpot): string {
    if (!this.world.meadow) return ABILITY_TEXT[home];
    if (home === "muddy") return "roll in mud to grow fields and raise the mountain";
    if (home === "emerald") return "raise grass for meals and picnics";
    return this.animalEra ? "mine metal and help pump in the mine" : ABILITY_TEXT[home];
  }

  special(home: BalloonSpot) {
    return this.world.meadow && home === "muddy"
      ? { name: "Lucky digs", text: "roll for mud 25% faster" } : SPECIALS[home];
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
    const activeDwarf = this.residents.find(r => r.id === this.fieldwork?.dwarfId);
    const friends = this.leveled();
    return { drivers: driverLevels(friends), excavators: driverLevels(friends, "muddy"), dwarfs: levelsFrom(friends, "mountain") - (activeDwarf?.level ?? 0) };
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
      .filter((resident) => !driving.has(resident.id) && resident.id !== this.fieldwork?.dwarfId)
      .map((resident) => ({ id: resident.id, home: resident.kind.home, kind: resident.kind.id, level: resident.level }));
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
    // The mine round is transient. A restored snapshot returns its unplaced
    // soil, without spending or duplicating the live player's inventory.
    if (this.scene === "dig" && this.dig && this.save.world.meadow) this.save.world.meadow.dirt += this.dig.dirt;
    this.save.slice = saveSlice(this.slice);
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
    const tip = key === "map" && this.world.meadow
      ? "Fly to Emerald Valley for food and picnics. Dig for dirt at Metal Mountain so dwarfs can mine and pigs can roll mud!"
      : TIPS[key];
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
    this.toastEl.classList.add("fgst-toast--show");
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
    const region = biomeAt(this.world, Math.round(pos.x), Math.round(pos.y));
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
    const summary = el("summary", "fgst-saves__summary", "Save & share world");
    const note = el(
      "p",
      "fgst-saves__note",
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

    const row1 = el("div", "fgst-row");
    row1.append(
      this.button("Save now", () => {
        this.toast(this.persist() ? "Saved in this browser." : this.library.warning);
      }, "fgst-button fgst-button--small"),
      this.button("Save to file", () => this.downloadSave(), "fgst-button fgst-button--small"),
      this.button("Load from file", () => this.fileInput.click(), "fgst-button fgst-button--small"),
    );
    const row2 = el("div", "fgst-row");
    row2.append(
      this.button("Show save code", () => this.showSaveCode(), "fgst-button fgst-button--small"),
      this.button("Copy code", () => this.copySaveCode(), "fgst-button fgst-button--small"),
      this.button("Load pasted code", () => this.loadFromText(this.saveBox.value, "the pasted code"), "fgst-button fgst-button--small"),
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

  get animalEra(): boolean {
    return !!this.world.meadow && !this.world.meadow.blue;
  }

  viewPlanet(open: boolean): void {
    this.flight.stop();
    this.flyKeys.clear();
    if (open && this.driving !== null) this.stopDriving(false);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !this.drawer) {
      const image = document.createElement("canvas");
      image.width = this.canvas.width;
      image.height = this.canvas.height;
      image.getContext("2d")!.drawImage(this.canvas, 0, 0);
      this.zoomFrame = { image, start: this.time };
    }
    this.toastEl.classList.remove("fgst-toast--show");
    this.toastTimer = 0;
    this.planet = open;
    this.hoverPlace = null;
    this.watchingTruck = null;
    this.musicFocus = null;
    this.islands = [];
    this.dock.replaceChildren();
    this.showDrawer(null);
  }

  zoom(step: number, point?: ScreenPoint): void {
    if (this.planet) {
      if (step > 0) this.viewPlanet(false);
      return;
    }
    if (step < 0 && this.camera.zoom <= MIN_ZOOM && this.driving === null) return this.viewPlanet(true);
    this.camera.setZoom(this.camera.zoom + step, point);
    this.musicFocus = this.tileAt(390, 300);
  }

  visitIsland(index: number): void {
    if (index === -1 || this.save.atlas.routes[index]?.trips || this.save.atlas.routes[index]?.suitReady) this.travelIsland(index);
    else this.showAtlas("islands", index);
  }

  travelIsland(index: number): void {
    if (this.ride || this.fieldwork) return;
    if (this.driving !== null) this.stopDriving(false);
    if (this.planet) this.viewPlanet(false);
    this.destinationMenu(false);
    this.showDrawer(null);
    this.select(null);
    this.flight.stop();
    this.watchingTruck = null;
    if (index >= 0) {
      const route = this.save.atlas.routes[index]!;
      if (route.suitReady) return this.flyTo("pool");
      if (route.build) {
        const stop = STATIONS[index]!;
        this.camera.centerOn(globePoint(stop.x, stop.y), 1.8);
        this.toast("Watch the dwarf build your " + PORTS[index]!.vehicle.toLowerCase() + ".");
        return;
      }
      if (!route.trips) return this.showAtlas("islands", index);
    }
    if (index === this.world.activeIsland || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return this.arrive(index);
    }
    this.ride = { index: index < 0 ? this.world.activeIsland : index, elapsed: 0, returning: index < 0 };
    this.root.dataset.riding = "true";
    this.canvas.setAttribute("aria-label", "Riding the " + PORTS[this.ride.index]!.vehicle + ". Tap or press Escape to skip.");
    this.playEffect("select");
  }

  finishRide(): void {
    if (!this.ride) return;
    const { index, returning } = this.ride;
    this.ride = undefined;
    delete this.root.dataset.riding;
    this.canvas.setAttribute("aria-label", "Fly with WASD or arrows. E interacts. Tap a building to fly there and enter.");
    this.arrive(returning ? -1 : index);
  }

  arrive(index: number, welcome = true): void {
    const p = ISLES[index] ?? { x: 7, y: 8 };
    this.world.activeIsland = index;
    this.flight = new GardenFlight();
    this.flight.pos = { ...p };
    this.hoverPlace = null;
    this.musicFocus = this.cursor = { ...p };
    this.dock.replaceChildren();
    this.camera.home();
    if (index >= 0) this.camera.centerOn(globePoint(p.x, p.y), 1.85);
    if (!welcome) return;
    this.dirty = true;
    this.burstAt(p, "sparkle", "#b8eeff", 12);
    this.starChime();
    if (index >= 0) this.guide();
    else {
      this.mapTab = "farm";
      this.showDrawer(null);
      this.toast("Welcome back to Garden Isle!");
    }
    this.persist();
  }

  guide(): void {
    this.mapTab = "island";
    this.showDrawer("panel");
  }

  local(p: Pos): Pos {
    return townPoint(this.world.activeIsland, p);
  }

  centerGarden(): void {
    const p = ISLES[this.world.activeIsland];
    if (p) this.camera.centerOn(globePoint(p.x, p.y), 1.85);
    else this.camera.home();
  }

  showAtlas(view: AtlasView, island?: number): void {
    this.driveDir = null;
    this.flyKeys.clear();
    this.flight.stop();
    this.atlasPanel = openAtlas(this.root, this.save, this.world, view, () => this.trayRoom(),
      () => { this.dirty = true; this.playEffect("ready"); },
      destination => {
        this.atlasPanel = undefined;
        if (this.destroyed) return;
        this.persist();
        this.renderHud();
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
        if (destination !== undefined) this.travelIsland(destination);
      }, island);
  }

  // ---------- scenes and buttons ----------

  setScene(scene: Scene): void {
    this.flight.stop();
    this.flyKeys.clear();
    if (this.scene === "dig" && scene !== "dig") this.bankDirt();
    this.gardenTool = null;
    this.dragonTool = null;
    this.scene = scene;
    if (scene === "peka") this.pekaLine = this.pekaTip = "";
    this.root.dataset.scene = scene;
    if (scene !== "map") {
      if (this.planet) {
        this.planet = false;
        this.dock.replaceChildren();
      }
      this.focusMode = false;
      this.drawer = null;
    }
    this.resize();
    this.forestTool = null;
    if (scene !== "map") this.planDrag = null;
    if (scene !== "game") this.game = null;
    this.mineInput.reset();
    this.driveDir = null;
    if (scene !== "map") this.stopDriving(false);
    if (scene === "map" && this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
    if (scene === "map" || scene === "shop" || scene === "dig" || scene === "balloons" || scene === "boat" || scene === "peka") {
      this.showTipOnce(scene);
    }
    if (scene === "peka" && this.slice.friend.met) this.askFriend("peka");
  }

  button(label: string, onClick: () => void, className = "fgst-button"): HTMLButtonElement {
    const node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", () => {
      this.wakeAudio();
      onClick();
    });
    return node;
  }

  renderHud(): void {
    const scrolled = this.hud.querySelector(".fgst-stats")?.scrollLeft ?? 0;
    this.hud.replaceChildren();
    const stats = el("div", "fgst-stats");
    const stat = (label: string, value: string, note?: string): HTMLSpanElement => {
      const node = el("span", "fgst-stat");
      node.append(el("span", "fgst-stat__label", label), el("strong", "", value));
      if (note) node.append(el("span", "fgst-stat__note", note));
      return node;
    };
    const toNext = mergesToNextStar(this.save.gemMerges);
    const found = DESIGNS.filter((design) => designFound(this.world, design.kind)).length;
    const meadow = this.world.meadow;
    const j = this.save.journey;
    const pop = this.residents.length;
    this.flyBar.querySelector(".story")?.classList.toggle("new-friend", this.residents.some(({kind}) =>
      isForestFriend(kind.id) && j.memories[kind.id] === undefined));
    stats.append(stat("Friends", pop + "/" + picnicCapacity(this.world)), stat("Grass", String(this.world.picnic.food)));
    if (meadow) {
      if (this.animalEra) stats.append(stat("Grass/min", (meadow.peachReady ? "✓ " : "") + peachRate(meadow) + "/" + PEACH_GOAL));
      stats.append(stat("Pit dirt", String(meadow.dirt)), stat("Mud", String(meadow.mud)), stat("Depth", String(meadow.depth)));
    }
    stats.append(
      stat("Wish stars", String(this.pit.wishStars), `next in ${plural(toNext, "merge")}`),
      stat("Sparkle", String(this.sparkle())),
      stat("Metal bits", String(this.save.metal)),
    );
    if (!this.animalEra) stats.append(
      stat("Wood", String(this.world.wood)),
      stat("Plans", String(this.world.plans)),
      stat("Blueprints", `${found}/${DESIGNS.length}`),
      stat("Machines", String(this.world.machines.length)),
      stat("Merges", String(this.save.gemMerges + this.save.friendMerges)),
    );
    const sound = this.button(this.save.sound ? "Sound on" : "Sound off", () => this.toggleSound(), "fgst-button fgst-button--small");
    sound.setAttribute("aria-pressed", String(this.save.sound));
    const buttons = el("div", "fgst-row");
    buttons.append(sound, this.button("Sound mixer", () => this.showMixer(), "fgst-button fgst-button--small"));
    const world = this.library.worlds.find(w => w.id === this.library.selectedWorld)!;
    const switcher = this.button("Switch", this.menu, "fgst-button fgst-button--small");
    switcher.setAttribute("aria-label", "Switch character or world");
    const profile = el("div", "fgst-profile");
    profile.append(el("strong", "", this.player.name), el("span", "", world.name), switcher);
    this.hud.append(profile);
    if (this.library.warning) this.hud.append(el("small", "fgst-save-warning", this.library.warning));
    this.hud.append(stats);
    stats.scrollLeft = scrolled;
    this.renderNext();
    this.noticePals();
    this.options.replaceChildren(buttons);
  }

  renderBar(): void {
    if (this.scene !== "map" || this.mapTab !== "build" || this.drawer !== "panel") {
      this.buildTool = null;
      this.roadStart = null;
    }
    if (this.scene !== "map" || this.mapTab !== "farm") this.watchingTruck = null;
    if (this.scene !== "map" || this.mapTab !== this.upgradePanel) this.upgradePanel = null;
    this.refreshUpgrades = undefined;
    this.refreshBuild = undefined;
    this.refreshSong = undefined;
    this.refreshFarm = undefined;
    this.refreshMeadow = undefined;
    const previous = this.bar.querySelector<HTMLElement>(".fgst-shop");
    if (this.bar.dataset.drawer !== this.drawer) this.bar.scrollTop = 0;
    this.bar.dataset.drawer = this.drawer ?? "";
    if (previous && this.bar.dataset.panel) this.scrollPositions.set(this.bar.dataset.panel, previous.scrollTop);
    this.bar.replaceChildren();
    this.bar.dataset.scene = this.scene;
    this.root.dataset.focus = String(this.focusMode);
    this.root.dataset.planet = String(this.planet);
    this.flyBar.hidden = this.planet || this.scene !== "map" || this.driving !== null;
    if (this.planet || this.scene !== "map" || !this.dock.childElementCount) this.destinationMenu(false);
    this.focusButton.textContent = this.focusMode ? "Show UI" : "Hide UI";
    this.root.dataset.drawer = this.drawer ?? "";
    this.bar.hidden = this.scene === "map" && !this.drawer;
    this.resize();
    for (const b of this.quick.querySelectorAll<HTMLButtonElement>("[data-open]")) {
      b.setAttribute("aria-pressed", String(b.dataset.open === this.drawer));
    }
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
      case "peka":
        this.renderPekaBar();
        break;
      case "pal":
        this.renderPalBar();
        break;
      case "boat":
        this.renderBoatBar();
        break;
    }
    const list = this.bar.querySelector<HTMLElement>(".fgst-shop");
    if (list) list.scrollTop = this.scrollPositions.get(this.bar.dataset.panel) ?? 0;
  }

  collectGems(tile?: Pos): void {
    const before = this.world.picnic.food;
    const gems = carryByHand(this.world, this.trayRoom(), tile);
    const food = this.world.picnic.food - before;
    if (food) this.toast("+" + food + " grass in the pantry.");
    if (!gems.length && !food) return this.toast("Free up space in the gem tray first.");
    if (tile) this.handleWorldEvents([{ kind: "harvest", x: tile.x, y: tile.y, gems, food }]);
    else {
      for (const level of gems) this.receive(level);
      this.playEffect("harvest");
    }
    this.dirty = true;
    this.renderBar();
  }

  renderGemTray(): HTMLDivElement {
    const chips = el("div", "fgst-chips");
    chips.setAttribute("aria-label", "Gem tray: mined gems waiting for the chute");
    const chute = this.button(
      this.save.autoDrop ? "Gem chute: on" : "Gem chute: off",
      () => this.toggleChute(),
      `fgst-chip fgst-chip--chute${this.save.autoDrop ? " fgst-chip--selected" : ""}`,
    );
    chute.setAttribute("aria-pressed", String(this.save.autoDrop));
    chute.title = "The gem chute is the funnel over the gem pool. Turn it on and it pours new gems in for you.";
    chips.append(chute);
    if (this.animalEra && !this.save.autoDrop) chips.append(el("span", "fgst-hint", "Pick a gem, then tap the pool. Match three to merge."));
    const loose = looseGems(this.world);
    if (loose && !this.world.machines.some(m => m.kind === "truck" && m.auto && this.driverOf(m))) {
      chips.append(this.button(`Collect piles (${loose})`, () => this.collectGems(), "fgst-button fgst-button--small fgst-button--buy"));
    }
    if (this.animalEra) {
      const stored = this.world.meadow!.basket.reduce((n, c) => n + c, 0);
      if (stored) chips.append(el("span", "fgst-hint", stored + " in the harvest basket"));
    } else if (this.save.chuteRank === MAX_CHUTE) {
      const select = el("select", "fgst-button fgst-button--small");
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
        this.drawer = "panel";
        this.scrollPositions.set("forestry", 0);
        this.renderBar();
      }, "fgst-button fgst-button--small fgst-button--splash"));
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
      }, `fgst-chip${selected ? " fgst-chip--selected" : ""}`);
      const dot = el("span", "fgst-dot");
      dot.style.background =
        level >= TOP_GEM
          ? `conic-gradient(${RAINBOW_STOPS.join(", ")}, ${RAINBOW_STOPS[0] ?? "#fff"})`
          : `radial-gradient(circle at 35% 30%, ${color.light}, ${color.fill} 60%, ${shade(color.fill, -0.3)})`;
      chip.append(dot, el("span", "", `${color.name} ×${count}`));
      chip.setAttribute("aria-pressed", String(selected));
      chips.append(chip);
    });
    if (!any) chips.append(el("span", "fgst-hint", "New gems will appear here."));
    return chips;
  }

  renderToolbar(): void {
    this.root.dataset.placing = String(!!this.gardenTool || !!this.dragonTool);
    this.toolbar.hidden = this.scene !== "map";
    this.inspectButton.hidden = this.planet;
    if (this.toolbar.hidden) return;
    // A periodic panel refresh must not close the place picker mid-selection.
    if (document.activeElement instanceof HTMLSelectElement && this.toolbar.contains(document.activeElement)) return;
    const toolScroll = this.toolRows.firstElementChild?.scrollLeft ?? 0;
    const camera = this.camera;
    const tool = (label: string, action: () => void, active?: boolean) => {
      const button = this.button(label, () => {
        action();
        this.renderToolbar();
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--small" + (active ? " fgst-tab--on" : ""));
      if (active !== undefined) button.setAttribute("aria-pressed", String(active));
      return button;
    };
    const minus = tool("−", () => this.zoom(-0.25));
    const plus = tool("+", () => this.zoom(0.25));
    minus.disabled = camera.zoom <= MIN_ZOOM && this.driving !== null;
    plus.disabled = camera.zoom >= MAX_ZOOM;
    minus.setAttribute("aria-label", "Zoom out");
    plus.setAttribute("aria-label", "Zoom in");
    const rotate = (direction: number) => {
      const button = tool(direction < 0 ? "↶" : "↷", () => camera.turn(direction));
      const label = direction < 0 ? "Rotate left" : "Rotate right";
      button.setAttribute("aria-label", label);
      button.title = label + (direction < 0 ? " [" : " ]") + " · Shift-drag or right-drag to spin freely";
      return button;
    };
    if (this.dragonTool) {
      const row = el("div", "fgst-row");
      const cargo = this.dragonTool;
      if (cargo === "choose") row.append(tool("Buildings", () => this.dragonMenu()));
      else row.append(tool("Set here", () => { if (this.gardenSpot) this.finishDragon(cargo, this.gardenSpot); }),
        tool("Next spot", () => this.suggestDrop()));
      row.append(tool("Cancel", () => this.showDrawer(null)));
      this.toolRows.replaceChildren(row);
      return;
    }
    if (this.gardenTool) {
      const row = el("div", "fgst-row");
      row.append(tool(handTools[this.gardenTool].action, () => this.finishGardenLand(this.gardenSpot)),
        tool("Next spot", () => this.suggestGardenLand()), tool("Cancel", () => this.showDrawer(null)));
      this.toolRows.replaceChildren(row);
      return;
    }
    if (this.planet) {
      const row = el("div", "fgst-row");
      row.append(tool("‹ " + (PORTS[this.world.activeIsland]?.name ?? "Garden Isle"), () => this.viewPlanet(false)), rotate(-1), rotate(1),
        el("strong", "fgst-zoom", "Drag to spin · Pick an island"));
      this.toolRows.replaceChildren(row);
      return;
    }
    const places: [string, Building][] = [
      ["Metal Mountain", "mine"], ["Muddy Meadows", "shed"],
      ["Emerald Valley", "garage"], ["Gem pool portal", "pit"],
    ];
    const jump = el("select", "fgst-button fgst-button--small fgst-jump");
    jump.setAttribute("aria-label", "Jump to place");
    jump.append(new Option("Jump to…"));
    for (const [name] of places) jump.append(new Option(name));
    jump.onchange = () => {
      const place = places[jump.selectedIndex - 1];
      if (!place) return;
      this.watchingTruck = null;
      this.musicFocus = serviceSite(this.world, place[1], this.world.activeIsland);
      this.cursor = { ...this.musicFocus };
      camera.centerOn(this.screenOf(this.cursor.x, this.cursor.y), 2.75);
      this.canvas.focus({ preventScroll: true });
      this.renderToolbar();
    };
    const row = el("div", "fgst-row");
    row.append(minus, el("strong", "fgst-zoom", Math.round(camera.zoom * 100) + "%"), plus, rotate(-1), rotate(1), jump,
      tool("Whole island", () => {
        this.watchingTruck = null;
        this.musicFocus = null;
        const at = this.local({ x: 8, y: 8 });
        camera.centerOn(globePoint(at.x, at.y), MIN_ZOOM);
      }),
      tool("Whole planet", () => this.viewPlanet(true)),
      tool("Grass plots", () => {
        this.watchingTruck = null;
        const at = this.world.activeIsland < 0 ? { x: 11, y: 2 } : this.local({ x: 10, y: 6 });
        this.musicFocus = at;
        camera.centerOn(this.screenOf(at.x, at.y), 3.5);
      }),
      tool("Home", () => {
        this.watchingTruck = null;
        this.musicFocus = null;
        this.centerGarden();
      }),
      tool(camera.labels ? "Hide labels" : "Show labels", () => { camera.labels = !camera.labels; }, !camera.labels));
    this.toolRows.replaceChildren(row);
    row.scrollLeft = toolScroll;
    const machine = this.drivenMachine();
    if (!machine) return;
    const land = el("div", "fgst-row");
    if (isExcavator(machine.kind)) land.append(tool("Sandbox", () => this.enterFieldwork({ machine })));
    land.append(tool(this.world.traffic.manual ? "Road assist on" : "Road assist off", () => {
      this.world.traffic.manual = !this.world.traffic.manual;
      this.dirty = true;
      this.toast(this.world.traffic.manual ? "Follow the road or stay inside its colored reach." : "Free driving. Watch out for tilled ground!");
    }, this.world.traffic.manual));
    land.append(tool("Machine tool", () => this.chooseLandTool(null), this.landTool === null));
    for (const id of Object.keys(LAND_TOOLS) as LandTool[]) {
      land.append(tool(LAND_TOOLS[id], () => this.chooseLandTool(id), this.landTool === id));
    }
    land.append(tool("Stop driving", () => this.stopDriving(true)));
    this.toolRows.append(land, el("p", "fgst-shop__note", this.landTool
      ? "Click a gold tile next to you, or press Space to shape the tile ahead. Use arrows to drive."
      : machine.kind === "truck" ? "Drive onto a gem pile and press Space to load. Press Space beside the pool to unload."
      : "Drive with the arrow keys. Press Space to work, or choose a land tool."));
  }

  // Sealed Trees: new land only fills a land blueprint. Nothing grows on its own.
  canShape(machine: Machine, tool: LandTool, x: number, y: number): boolean {
    if (!canShapeLand(this.world, machine, tool, x, y)) return false;
    return tool !== "extend" || blueprintAt(this.slice, x, y)?.kind === "land";
  }

  // A trail from the machine to a spot beside a land blueprint it can fill.
  blueprintRoute(machine: Machine): Pos[] | null {
    const waiting = (x: number, y: number) => blueprintAt(this.slice, x, y)?.kind === "land";
    const route = searchPath({ x: Math.round(machine.x), y: Math.round(machine.y) }, (x, y) => machineCanEnter(this.world, x, y),
      (x, y) => neighbors(x, y).some(p => waiting(p.x, p.y)));
    return route?.path ?? null;
  }

  shapeTile(machine: Machine, x: number, y: number): void {
    if (!this.landTool || this.driving !== machine.id) return;
    if (this.landTool === "extend" && blueprintAt(this.slice, x, y)?.kind !== "land") {
      this.playEffect("noTool");
      return this.toast("Lay out a land blueprint there first (Build plans, by the mine). Then a machine or Peka's deliveries turn it into land.", 4);
    }
    const error = shapeLand(this.world, machine, this.landTool, x, y);
    if (error) return this.toast(error);
    this.dirty = true;
    this.rangeTimer = 0;
    if (this.landTool === "extend") {
      this.landAdded += 1;
      if (machineBuiltLand(this.slice, x, y)) {
        this.playEffect("ready");
        this.toast("The machine brought the dirt, and the blueprint is real land now! Drive onto it to keep building.");
        this.animateDig(machine, { x, y });
        if (this.mapTab === "terraform") this.renderBar();
        this.burstAt({ x, y }, "sparkle", "#ffdd6a", 9);
        return;
      }
    }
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
    }, "fgst-button fgst-button--small" + (playing ? " fgst-tab--on" : ""));
    node.disabled = !unlocked;
    node.setAttribute("aria-pressed", String(playing));
    return node;
  }

  renderJukebox(list: HTMLDivElement): void {
    const modes = el("div", "fgst-row");
    for (const mode of ["auto", "jukebox"] as const) {
      const active = this.save.musicMode === mode;
      const button = this.button(mode === "auto" ? "Auto" : "Jukebox", () => {
        this.setMusicMode(mode);
        this.renderBar();
      }, "fgst-button fgst-button--small" + (active ? " fgst-tab--on" : ""));
      button.setAttribute("aria-pressed", String(active));
      modes.append(button);
    }
    const auto = this.save.musicMode === "auto";
    if (auto) {
      const skip = this.button("Next song", () => this.ambient.skip(), "fgst-button fgst-button--small");
      skip.disabled = !this.save.sound;
      modes.append(skip);
    }
    list.append(modes, el("p", "fgst-guide__text", !this.save.sound ? "Turn Sound on to hear music."
      : auto ? "Auto shuffles all your friends’ songs, with fades and quiet breaks. Choose a song below to loop it."
      : "Jukebox loops one theme. Choose Auto to shuffle all unlocked songs."));
    const now = el("div", "fgst-now");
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
        const art = el("canvas", "fgst-portrait");
        art.width = art.height = 112;
        const ctx = art.getContext("2d");
        if (ctx) drawCreature(ctx, this.wearing(kind), 56, 90, 22, this.time, { hop: 0, facing: 1, happy: true });
        const text = el("div", "");
        text.append(el("strong", "", theme.title), el("p", "fgst-shop__note", `♫ ${kind.name} · ${auto ? "Auto" : "Looping"}`));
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
    const label = el("label", "fgst-chip", "Music volume");
    volume.setAttribute("aria-label", "Music volume");
    label.append(volume, value);
    list.append(label, el("p", "fgst-shop__note", "Discover a friend to unlock their tune here and in the Friend book."));
    for (const theme of THEMES) list.append(this.themeButton(theme.id));
  }

  openMud(): void {
    if (this.scene !== "map") this.setScene("map");
    this.stopDriving(false);
    this.mapTab = "mud";
    this.forestTool = null;
    this.flyTo("mud");
  }

  throwMud(target: "field" | "mountain" | "pit", at?: Pos): void {
    const m = this.world.meadow;
    if (!m) return;
    if (target === "field") {
      if (!at || !shore(this.world, at)) return this.toast("Choose shallow water along a reachable shore.");
      const plan = this.save.expansion;
      planArea(plan, this.world, [at], "field");
      if (!this.world.planned.has(indexOfTile(at.x, at.y))) return this.toast("That site is reserved.");
      plan.enabled = true;
      this.toast(this.animalEra ? "Field marked. A Muddy friend will carry two mud here." : "Field queued. Grind gems for field fill in Gem works.");
    } else {
      const reserved = this.save.expansion.job?.mud ? this.save.expansion.job.count : 0;
      const tile = launchMud(this.world, target, reserved);
      if (!tile) return this.toast(growthError(this.world, target, reserved) ?? "The crew needs a clear path to the site.");
      this.toast(target === "mountain" ? "A Muddy friend is carrying a load to Metal Mountain." : "Follow the carrier to the new pit edge.");
    }
    this.dirty = true;
    this.playEffect("till");
    this.refreshMeadow?.();
  }

  destinationMenu(open: boolean): void {
    this.dock.hidden = !open && !this.planet;
    this.flyList.setAttribute("aria-expanded", String(open));
    this.flyList.textContent = open ? "Close" : "Fly to…";
    this.root.dataset.destinations = String(open);
  }

  placePosition(place: Place): Pos | null {
    return place in BUILDINGS ? buildingSite(this.world, place as Building, this.world.activeIsland) : this.local(PLACES[place]);
  }

  nearby(): Place | null {
    const places: Place[] = [];
    const points: Pos[] = [];
    for (const name of PLACE_NAMES) {
      const tile = this.placePosition(name);
      if (tile) { places.push(name); points.push(tile); }
    }
    return places[this.flight.near(points, 1.3)] ?? null;
  }

  placeAt(x: number, y: number): Place | null {
    let best = 1;
    let picked: Place | null = null;
    for (const place of PLACE_NAMES) {
      const at = this.placePosition(place);
      if (!at) continue;
      const p = this.camera.toScreen(this.screenOf(at.x, at.y));
      const d = Math.hypot((p.x - x) / 13, (p.y - y - 8 * this.camera.zoom) / 17) / this.camera.zoom;
      if (d < best) {
        best = d;
        picked = place;
      }
    }
    return picked;
  }

  interactHere(): void {
    const place = this.nearby();
    if (place) return this.visitPlace(place);
    const port = this.flight.near(ISLES, 1.2);
    if (port >= 0) return this.guide();
    this.destinationMenu(true);
  }

  visitPlace(place: Place): void {
    const entry = this.places.find(d => d.place === place);
    if (entry) this.flyTo(entry.action);
  }

  flyTo(action: Visit, onArrival?: () => void): void {
    const entry = this.places.find(d => d.action === action);
    if (!entry) return;
    if (this.scene !== "map") this.setScene("map");
    if (this.planet) this.viewPlanet(false);
    this.focusMode = false;
    this.select(null);
    this.hoverPlace = null;
    this.showDrawer(null);
    // A cleared town building can still be reached from Fly to while it awaits rebuilding.
    const tile = this.placePosition(entry.place) ?? this.local(PLACES[entry.place]);
    this.flight.fly(tile, () => {
      this.musicFocus = this.cursor = { ...tile };
      this.burstAt(tile, "sparkle", "#fff69d", 9, 6);
      this.playEffect("select");
      if (onArrival) return onArrival();
      switch (action) {
        case "shop": case "book": case "balloons": case "peka": case "boat": return this.setScene(action);
        case "claw": case "defense": return this.startGame(action);
        case "planet": return this.viewPlanet(true);
        case "dig": return this.enterDig();
        case "quarries": return this.machineMining();
        case "atlas": return this.showAtlas("islands");
        case "works": return this.showAtlas("circuits");
        case "pool": return this.showDrawer("pool");
        case "dwarf": return this.startDwarf();
        default:
          this.mapTab = action;
          this.showDrawer("panel");
      }
    });
  }

  stepFlight(dt: number): void {
    if (this.fieldwork || this.planet || this.driving !== null) return;
    const keys = this.flyKeys;
    const direction = { x: Number(keys.has("se")) - Number(keys.has("nw")), y: Number(keys.has("sw")) - Number(keys.has("ne")) };
    const follow = this.flight.target || keys.size;
    const before = this.flight.pos;
    this.flight.step(dt, this.camera.bearing, direction);
    if (keys.size && !buildableZone(this.world, Math.round(this.flight.pos.x), Math.round(this.flight.pos.y))) {
      this.flight.stop();
      this.flight.pos = before;
    }
    if (this.planet || this.scene !== "map") return;
    const { x, y } = this.flight.pos;
    if (follow) {
      const tile = { x: Math.round(x), y: Math.round(y) };
      this.musicFocus = tile;
      if (keys.size) this.cursor = tile;
      const p = this.camera.toScreen(this.screenOf(x, y));
      this.camera.pan(Math.max(186, Math.min(594, p.x)) - p.x, Math.max(135, Math.min(485, p.y)) - p.y);
    }
    const place = this.nearby();
    const location = this.places.find(d => d.place === place);
    const isle = this.flight.near(ISLES, 1.2);
    const caption = this.flight.target ? "Flying…" : isle >= 0 ? "E · " + PORTS[isle]!.name : location ? "E · " + location.label : "WASD · Fly";
    if (this.interact.textContent !== caption) this.interact.textContent = caption;
    this.interact.disabled = !!this.flight.target;
    this.interact.dataset.ready = String(!!location || isle >= 0);
  }

  buildingLinks(list: HTMLElement): void {
    const here = this.places.find(d => d.action === this.mapTab);
    if (!here) return;
    const row = el("div", "fgst-row");
    for (const other of this.places) {
      if (other.place !== here.place || other === here || (this.animalEra && other.action === "terraform")) continue;
      row.append(this.button(other.label, () => this.flyTo(other.action), "fgst-button fgst-button--small"));
    }
    if (row.childElementCount) list.append(row);
  }

  renderMapBar(): void {
    // Keep the action dock mounted during workshop and resource refreshes.
    if (!this.dock.childElementCount) {
      const action = (key: string, label: string, open: () => void, icon = key) => {
        const b = this.button("", open, "fgst-dock-item");
        b.append(dockIcon(icon), el("span", "", label));
        b.dataset.action = key;
        b.title = label;
        this.dock.append(b);
      };
      if (this.planet) {
        action("home", "Garden Isle", () => this.travelIsland(-1));
        for (const [index, port] of PORTS.slice(0, EMBER).entries()) {
          action("island" + index, port.name, () => this.visitIsland(index));
        }
        action("space", "Space", () => this.showAtlas("space"), "planet");
      } else {
        this.places = destinations(this.animalEra, !!this.world.meadow, hasSlip(this.slice));
        if (this.world.activeIsland >= 0) {
          action("island", PORTS[this.world.activeIsland]!.name + " guide", () => this.guide(), "friends");
          action("home", "Return to Garden Isle", () => this.travelIsland(-1), "planet");
        }
        for (const entry of this.places) {
          action(entry.action, entry.label, () => this.flyTo(entry.action), entry.icon);
        }
      }
    }
    if (this.planet) {
      const space = this.dock.querySelector<HTMLButtonElement>('[data-action="space"]')!;
      const ready = spaceUnlocked(this.save.atlas);
      space.title = ready ? "Launch rockets" : "Harvest Sparkle Land and finish five round trips";
      space.querySelector("span")!.textContent = ready ? "Space" : "Space · Locked";
    }
    for (const b of this.dock.querySelectorAll<HTMLButtonElement>("button")) {
      b.setAttribute("aria-pressed", String(this.drawer === "panel" && this.mapTab === b.dataset.action));
    }
    if (!this.drawer) return;
    const name = this.drawer === "panel" ? this.dock.querySelector<HTMLElement>(`[data-action="${this.mapTab}"]`)?.title
      : this.drawer === "pool" ? "Gem pool" : "Garden menu";
    const heading = el("div", "fgst-drawer-head");
    const close = this.button("×", () => this.showDrawer(null), "fgst-button fgst-button--small");
    close.setAttribute("aria-label", "Close panel");
    heading.append(el("strong", "", name), close);
    this.bar.append(heading);
    if (this.drawer === "pool") {
      if (!this.animalEra) this.bar.append(this.button("Gem works", () => this.flyTo("works")));
      const portal = this.save.atlas.routes[LAST_ISLAND]!;
      if (portal.suitReady || portal.trips) {
        this.bar.append(this.button("Bunny suit · Hop into Sparkle Land", () => {
          if (portal.trips) return this.travelIsland(LAST_ISLAND);
          if (!hopPortal(this.save.atlas)) return;
          this.dirty = true;
          this.showDrawer(null);
          this.burstAt(serviceSite(this.world, "pit"), "sparkle", "#ffc5fe", 15);
          this.starChime();
          this.toast("The gem portal is opening. Your first hop will take you to Sparkle Land.");
        }, "fgst-button fgst-button--primary"));
      }
      this.bar.append(this.renderGemTray(), this.button(this.stirWait > 0 ? `Stir the pool (${Math.ceil(this.stirWait)}s)` : "Stir the pool",
        () => this.stirPool(), "fgst-button fgst-button--small"), this.poolView);
      return;
    }
    if (this.drawer === "menu") {
      this.bar.append(this.options, this.saveEl, el("small", "", VERSION_LABEL),
        this.button("Credits", () => this.openCredits()),
        this.button("Choose character or world", this.menu),
        this.button(this.inspect ? "Hide tile inspector" : "Show tile inspector", () => this.toggleInspector()),
        el("p", "fgst-guide__text", "Press I to toggle the tile inspector or Esc to close it. Drag to pan. Right-drag or Shift-drag to spin. Use the [ ] keys to turn, 0 for Home, L for labels and H for a clear view."),
        el("p", "fgst-guide__text", "Fly with WASD or arrows · E enters a building · Enter acts · Tab picks machines · D drives · A toggles Auto · Esc goes back · C toggles the chute."));
      if (this.save.basket.length > 0) this.bar.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
      return;
    }
    const list = el("div", "fgst-shop");
    if (this.mapTab === "island" && this.world.activeIsland >= 0) {
      this.refreshMeadow = renderIslandGuide(list, this.world, this.save, this.world.activeIsland, {
        picnic: () => this.startBlanket(),
        layout: () => { this.showAtlas("land"); openLayoutGuide(this.root); },
        build: () => this.flyTo("build"), farm: () => this.flyTo("farm"),
        workshop: () => this.flyTo("workshop"), travel: () => this.showAtlas("islands", this.world.activeIsland),
        home: () => this.travelIsland(-1), close: () => this.showDrawer(null),
      });
      this.bar.append(list);
      return;
    }
    if (!this.upgradePanel) this.buildingLinks(list);
    if (this.upgradePanel) {
      this.refreshUpgrades = renderUpgrades(list, this.world, this.save, this.upgradePanel,
        () => this.closeUpgrades(), key => this.buyFarmUpgrade(key));
    }
    else if (this.mapTab === "mud") {
      list.append(this.button("Plots & picnic blankets", () => this.flyTo("terraform"), "fgst-button fgst-button--small fgst-works-open"));
      this.refreshMeadow = renderMeadow(list, this.world, this.save, {
        residents: () => this.residents.length,
        population: home => this.townFriends(home).length,
        recruitPig: () => this.storyGuide(),
        recruitGardener: () => this.storyGuide(),
        mine: () => this.flyTo("dig"),
        planet: () => this.flyTo("planet"),
        splash: target => this.throwMud(target),
        changed: () => { this.dirty = true; },
      });
    }
    else if (this.mapTab === "terraform") this.renderTerraform(list);
    else if (this.mapTab === "plans") this.renderPlan(list);
    else if (this.mapTab === "forestry") this.renderForestry(list);
    else if (this.mapTab === "games") this.renderAreaGames(list);
    else if (this.mapTab === "build") this.renderBuild(list);
    else if (this.mapTab === "farm" && !this.freightDetail) {
      this.refreshMeadow = renderPasture(list, this.world, this.save, {
        residents: () => this.residents.length,
        dwarfs: () => workshopLevels(this.world, this.crew().dwarfs) * this.boosts().mountain,
        room: () => this.trayRoom(),
        change: () => { this.dirty = true; this.renderHud(); },
        blanket: () => this.startBlanket(),
        recruit: () => this.storyGuide(),
        fields: () => this.startGardenLand("field"),
        focus: stage => {
          const group = [...this.world.plots.values()].filter(plot => plot.stage === stage &&
            regionIndex(plot.x, plot.y) === this.world.activeIsland);
          const index = group.findIndex(p => p.x === this.cursor.x && p.y === this.cursor.y);
          const next = group[(index + 1) % group.length];
          if (next) this.locate(next);
        },
        upgrades: () => { this.upgradePanel = "farm"; this.renderBar(); },
        soil: () => this.showAtlas("soil"), build: () => this.flyTo("build"),
        freight: () => { this.freightDetail = true; this.renderBar(); },
        mine: () => this.flyTo("dig"), quarries: () => this.machineMining(),
      });
    }
    else if (this.mapTab === "farm") {
      list.append(this.button("‹ Emerald Valley", () => { this.freightDetail = false; this.renderBar(); }));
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

    this.bar.append(list);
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

  dragonGarden(): DragonGarden {
    return {world:this.world, slice:this.slice, expansion:this.save.expansion,
      dragon:this.residents.some(r => r.kind.id === "dragonling")};
  }

  dragonMenu(picked?: Cargo): void {
    if (!this.dragonGarden().dragon || this.root.querySelector("dialog[open]")) return;
    if (this.scene !== "map") this.setScene("map");
    if (this.planet) this.viewPlanet(false);
    this.focusMode = false;
    this.plan = this.planDrag = null;
    this.resetKeys();
    this.stopDriving(true);
    this.select(null);
    this.showDrawer(null);
    const guest = this.wearing(findCreatureKind("dragonling"));
    openDragonMenu(this.root, guest, this.dragonGarden(), {
      select: () => {
        this.dragonTool = "choose";
        this.renderToolbar();
        this.toast("Tap a glowing building for Dragonling to pick up or burn.", 9);
      },
      lift: cargo => {
        this.dragonTool = cargo;
        this.gardenSpot = null;
        this.dragonDrops.clear();
        const garden = this.dragonGarden();
        const center = cargo.site ?? this.local({x:8,y:8});
        const distance = (p: Pos) => Math.hypot(p.x - center.x,p.y - center.y);
        const options = GLOBE_TILES.filter(p => canSetDown(garden,cargo,p)).sort((a,b) => distance(a)-distance(b));
        for (const {x,y} of options) this.dragonDrops.set(indexOfTile(x,y),{x,y});
        this.suggestDrop();
      },
      burn: cargo => this.finishDragon(cargo, null),
    }, picked);
  }

  suggestDrop(): void {
    const cargo = this.dragonTool;
    if (!cargo || cargo === "choose") return;
    const options = [...this.dragonDrops.values()];
    const i = options.findIndex(p => p.x === this.gardenSpot?.x && p.y === this.gardenSpot.y);
    const spot = options[(i+1) % options.length];
    if (!spot) {
      this.showDrawer(null);
      return this.toast("No safe " + (cargo.kind === "slip" ? "2×2 " : "") + "spot yet. Clear flat ground away from paths or extend the shore.", 7);
    }
    this.gardenSpot = {x:spot.x, y:spot.y};
    this.locate(spot);
    this.toast("Carrying " + cargoName(cargo) + ". Garden paused. Tap green ground or choose Set here for the star.", 9);
  }

  tapDragon(x: number, y: number): void {
    const tool = this.dragonTool;
    const tile = this.tileAt(x, y);
    if (!tool) return;
    if (tool === "choose") {
      const place = this.placeAt(x,y);
      const item = dragonBuildings(this.dragonGarden()).find(b => b.site && tile &&
        cargoTiles(b,b.site).some(p => p.x === tile.x && p.y === tile.y)) ??
        dragonBuildings(this.dragonGarden()).find(b => b.site && b.kind === place);
      if (!item) return this.toast("Pick a glowing town building or boat slip. Choose Buildings for the list.");
      return this.dragonMenu(item);
    }
    if (!tile) return this.toast("Pick a highlighted spot on this island.");
    this.finishDragon(tool,tile);
  }

  finishDragon(cargo: Cargo, to: Pos | null): void {
    const issue = changeBuilding(this.dragonGarden(),cargo,to);
    if (issue) return this.toast(issue, 6);
    const at = to ?? cargo.site!;
    this.dirty = true;
    this.showDrawer(null);
    this.hoverPlace = null;
    this.dock.replaceChildren();
    this.locate(at);
    this.renderBar();
    this.persist();
    this.renderHud();
    if (to) {
      this.burstAt(at,"sparkle","#ffcd60",16);
      this.playEffect("ready");
      this.toast(cargoName(cargo) + (cargo.site ? " moved!" : " rebuilt!") + " Tap it to visit.");
    } else {
      this.dragonFlame = { at, start:this.time };
      this.burstAt(at,"sparkle","#ff7a3c",16);
      this.playEffect("till");
      this.toast(cargoName(cargo) + " cleared. " + (cargo.kind === "slip"
        ? "Build another in Build plans." : "Use Fly to for services or ask Dragonling to rebuild."),7);
    }
  }

  drawDragon(ctx: CanvasRenderingContext2D): void {
    const carrying = this.dragonTool && this.dragonTool !== "choose" ? this.dragonTool : null;
    const fire = this.dragonFlame;
    if (fire && this.time - fire.start >= 1.1) this.dragonFlame = null;
    const at = carrying ? this.gardenSpot : this.dragonFlame?.at;
    if (!at) return;
    const p = this.camera.orient(this.screenOf(at.x, at.y));
    const dragon = this.wearing(findCreatureKind("dragonling"));
    ctx.save();
    ctx.translate(p.x,p.y);
    if (carrying) {
      star(ctx,0,0,10 + Math.sin(this.time * 4));
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#643568";
      ctx.stroke();
      ctx.fillStyle = "#ffdf41";
      ctx.fill();
      ctx.translate(0, -12 + Math.sin(this.time * 4) * 1.4);
      ctx.scale(.56,.56);
      ctx.strokeStyle = "#653768";
      ctx.lineWidth = 2;
      for (const side of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6,-55);
        ctx.lineTo(side * 22,-8);
        ctx.stroke();
      }
      if (carrying.kind === "slip") drawSlip(ctx,{x:0,y:0},this.time,this.slice.boat.section,this.slice.boat.phase === "done",false);
      else this.drawBuilding(ctx,carrying.kind,{x:0,y:0});
      drawCreature(ctx,dragon,0,-53,15,this.time,{facing:1,happy:true,hop:0});
    } else if (fire) {
      const t = (this.time - fire.start)/1.1;
      ctx.globalAlpha = Math.min(1,(1-t)*4);
      drawCreature(ctx,dragon,-23,-17-t*10,10,this.time,{facing:1,happy:false,hop:0});
      for (let i=0; i<18; i++) {
        const u = (i/18 + t*2)%1;
        ctx.fillStyle = i%2 ? "#ff672e" : "#ffdc59";
        circle(ctx,-15+u*18+Math.sin(i*4)*u*5, -27+u*26-12*t, (1+u*2.5)*(1-t*.6));
        ctx.fill();
      }
    }
    ctx.restore();
  }

  startBlanket(): void {
    this.startGardenLand("blanket");
  }

  startGardenLand(tool: GardenTool, forVisitor = false): void {
    if (this.scene !== "map") this.setScene("map");
    if (this.planet) this.viewPlanet(false);
    this.focusMode = false;
    this.plan = this.planDrag = null;
    this.flight.stop();
    this.select(null);
    this.showDrawer(null);
    this.gardenTool = tool;
    this.moveInTool = forVisitor;
    this.gardenSpot = null;
    this.suggestGardenLand();
  }

  suggestGardenLand(): void {
    const tool = this.gardenTool;
    if (!tool) return;
    const options = gardenSuggestions(this.world, this.slice, tool, GLOBE_TILES, this.local({ x: 8, y: 2 }));
    const last = options.findIndex(p => p.x === this.gardenSpot?.x && p.y === this.gardenSpot.y);
    const next = options[(last + 1) % options.length];
    if (!next) {
      if (this.moveInTool && tool === "blanket" && GLOBE_TILES.some(p => gardenSite(this.world, this.slice, "dirt", p))) {
        this.startGardenLand("dirt", true);
        return this.toast("First clip the gold star for bare dirt. Then lay the blanket there.", 9);
      }
      if (this.moveInTool && tool !== "shore") {
        this.startGardenLand("shore", true);
        return this.toast("No open ground. Plan a shore tile for Peka or try again when a spot clears.", 9);
      }
      this.mapTab = "terraform";
      this.showDrawer("panel");
      return this.toast(tool === "shore" ? "No clear shore within walking distance of the mine. Try Build plans."
        : tool === "blanket" ? "No open dirt here. Clear grass first or extend the shore."
        : "No suitable ground here. Extend the shore or try another island.", 6);
    }
    this.gardenSpot = { x: next.x, y: next.y };
    this.locate(this.gardenSpot);
    if (tool === "shore" && this.slice.friend.met) {
      const short = Math.max(0, PLAN_COST.land.dirt - this.slice.dirt);
      this.toast("Mark the gold star for Peka. " + (short ? "Dig " + short + " more dirt in the mine for this tile." : "You have enough dirt for this tile."), 10);
    } else this.toast(handTools[tool].hint, 10);
  }

  finishGardenLand(tile: Pos | null): void {
    const tool = this.gardenTool;
    if (!tool || !tile) return this.toast("Pick a highlighted tile or try Next spot.");
    const issue = prepareGarden(this.world, this.slice, tool, tile);
    if (issue) {
      if (this.moveInTool && tile === this.gardenSpot) this.suggestGardenLand();
      return this.toast(issue);
    }
    this.dirty = true;
    this.burstAt(tile, "confetti", "#ffafe6", 12);
    this.playEffect("ready");
    if (this.moveInTool && tool !== "shore") {
      this.showDrawer(null);
      this.persist();
      this.renderHud();
      if (tool === "dirt") {
        this.startGardenLand("blanket", true);
        if (gardenSite(this.world, this.slice, "blanket", tile)) {
          this.gardenSpot = tile;
          this.locate(tile);
        }
        return;
      }
      const plan = this.movePlan();
      const name = plan.visitor?.name ?? "a friend";
      const more = plan.action === "welcome" ? "There’s room for " + name + "!" : plan.action === "field"
        ? "Now dig a plot for " + name + "." : plan.action === "blanket" ? "Lay another blanket." : "Open a spot in town.";
      this.toast((tool === "blanket" ? "Six new seats! " : "One more plot! ") + more, 6);
      return;
    }
    this.mapTab = tool === "shore" ? "plans" : tool === "dirt" ? "terraform" : "farm";
    this.showDrawer("panel");
    this.renderHud();
    this.toast(tool === "shore" ? (this.slice.friend.met ? "Peka needs two dirt from the robot mine to finish this shore." : "Talk to Peka by the mine door, then dig two dirt for the shore.")
      : tool === "blanket" ? "Six new seats! Add a grass plot for each new friend."
      : tool === "dirt" ? "Two food in the pantry! Now choose Place blanket on the cleared dirt."
      : "Grass is growing! Tap the plot when ripe to stock the pantry.", 6);
    this.persist();
  }

  enterDerby(): void {
    if (this.closeDerby || this.quarryOpen || this.scene !== "map") return;
    this.resetKeys();
    this.flight.stop();
    this.jukebox.stop();
    this.ambient.stop();
    this.closeDerby = openDerby(this.root, {
      initial: this.save.derby, found: this.save.found, volume: this.save.musicVolume,
      autoplay: this.save.sound && this.save.musicVolume > 0,
      audio: () => {
        if (!this.audio && typeof AudioContext !== "undefined") {
          try { this.audio = new AudioContext(); } catch { return null; }
        }
        return this.audio;
      },
      save: state => { this.save.derby = state; return this.persist(); },
      close: () => {
        this.closeDerby = undefined;
        if (this.destroyed) return;
        this.persist();
        this.renderHud();
        this.renderBar();
        this.canvas.focus({preventScroll:true});
      }
    });
  }

  machineMining(): void {
    if (this.quarryOpen) return;
    this.flyKeys.clear();
    this.flight.stop();
    this.quarryOpen = true;
    openQuarries(this.root, this.save.quarries, this.world.meadow?.depth ?? this.save.deepest, () => {
      this.quarryOpen = false;
      this.persist();
      this.renderHud();
      this.renderBar();
      this.canvas.focus({ preventScroll: true });
    });
  }

  // Sealed Trees: helium from machine mining, the dwarfs and the gem pool goes
  // to the robot mine's stock, where the robot presses it into balloons.
  addHelium(amount: number): void {
    if (!amount) return;
    this.slice.helium += amount;
    this.dirty = true;
  }

  imports(dt: number): void {
    const load = stepQuarries(this.save.quarries, dt);
    const meadow = this.world.meadow;
    if (meadow) meadow.dirt += load.dirt;
    this.save.metal += load.metal;
    this.addHelium(load.helium);
    for (const level of load.gems) {
      if (!meadow || this.trayRoom() > 0) this.receive(level);
      else meadow.basket[level]!++;
    }
    if (load.metal || load.helium || load.dirt || load.gems.length) this.dirty = true;
  }

  layoutGuideButton(): HTMLButtonElement {
    return this.button("Machine layout guide", () => {
      this.showAtlas("land");
      openLayoutGuide(this.root);
    }, "fgst-button fgst-button--small fgst-works-open");
  }

  renderBuild(list: HTMLDivElement): void {
    list.append(this.layoutGuideButton());
    list.append(el("p", "fgst-shop__note", "Build as dwarf to walk your roads in first person. A train returning from Copper Cay unlocks rail."));
    const row = el("div", "fgst-row");
    const tools = { gem: "Grass belt", freight: "Freight belt", road: "Road", remove: "Remove" } as const;
    for (const id of Object.keys(tools) as (keyof typeof tools)[]) {
      const active = this.buildTool === id;
      const button = this.button(tools[id], () => {
        this.stopDriving(true);
        this.select(null);
        this.roadStart = null;
        this.buildTool = active ? null : id;
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--small" + (active ? " fgst-tab--on" : ""));
      button.setAttribute("aria-pressed", String(active));
      row.append(button);
    }
    const help = el("p", "fgst-guide__text");
    const cost = el("strong", "fgst-guide__title");
    const status = el("div", "fgst-mine-guide");
    const sites = el("div", "fgst-sites");
    list.append(row, this.button("Splitters & circuits", () => this.showAtlas("circuits"), "fgst-button fgst-button--small fgst-works-open"),
      help, cost, status, sites, el("p", "fgst-shop__note",
      "Muddy Meadows excavators dig up construction plans. Each replaces one metal bit automatically. Esc cancels placement."));
    const settings = el("div", "fgst-road-controls");
    if (this.buildTool === "road") row.after(settings);
    const traffic = this.buildTool === "road" ? mountTraffic(settings, this.world, this.save.circuits, () => {
      this.rangeTimer = 0;
      this.dirty = true;
      this.refreshBuild?.();
    }) : undefined;
    settings.append(this.button("Plan farm & roads", () => this.showAtlas("land"), "fgst-button fgst-button--small"));
    const rows = new Map<typeof this.world.belts[number], HTMLButtonElement>();
    this.refreshBuild = () => {
      traffic?.();
      const w = this.world;
      const tool = this.buildTool;
      let units = 0;
      if (tool === "road") {
        const route = roadPath(w, this.roadStart ?? this.cursor, this.cursor);
        units = (route?.filter(t => !roadAt(w, t.x, t.y) || canUpgradeRoad(w, t.x, t.y, w.traffic.color)).length ?? 0) * ROAD_COST;
        help.textContent = this.roadStart
          ? "Click the last tile to pave the highlighted route. Click the start again for one tile."
          : "Click dirt, mud or a weaker player road. Click again to finish. Use Plan farm & roads to queue work for later.";
      } else if (tool === "remove") {
        help.textContent = "Click a road you placed or the arm at a belt’s start. Loaded belts finish deliveries first. No refund.";
      } else if (tool) {
        units = BELT_COST;
        help.textContent = tool === "gem"
          ? w.upgrades.seeders
            ? "Click near crops. The arm plants, feeds and harvests within two tiles. Gold shows its reach."
            : "Click near crops. The arm cuts grass within two tiles and sends it to the pantry. Gold shows its reach."
          : "Click beside the shed, a dig site or a logging route. The arm unloads wood and blueprint pieces within two tiles.";
      } else help.textContent = "Choose a belt to place an inserter. A dwarf builds the route and wires the arm. Roads speed up trips.";
      if (tool) help.textContent += ` Tile (${this.cursor.x + 1}, ${this.cursor.y + 1})`;
      cost.textContent = units ? `Build for ${quote(w, units).label}` : `${BELT_COST} per belt · ${ROAD_COST} per new road tile`;
      const speed = 1.5 + 0.25 * Math.max(w.roads.meadows, w.roads.valley);
      status.textContent = `${w.plans} plans · ${this.save.metal} metal · ${w.paths.size - w.tracks.size} road tiles at ×${speed} · ${w.tracks.size} rail tiles at ×3.5 · ${w.belts.length} belts at ${beltSpeed(w)} tiles/s`;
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
          }, "fgst-button fgst-button--small");
          rows.set(b, node);
          sites.append(node);
        }
        const dwarf = builder(w, b);
        const name = this.residents.find(r => r.id === dwarf?.id)?.kind.name;
        node.textContent = `${b.kind === "gem" ? "Gem" : "Freight"} (${b.x + 1}, ${b.y + 1}) · ${name ? name + " · " : ""}${buildStatus(w, b)}`;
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
      if (!route) return this.toast("No open path. Try dirt or mud away from workers and obstacles.");
      if (!this.roadStart) {
        this.roadStart = { x, y };
        this.refreshBuild?.();
        return this.toast("Click the end of your road. Click here again for a single tile.");
      }
      const tiles = route.filter(t => !roadAt(w, t.x, t.y) || canUpgradeRoad(w, t.x, t.y, w.traffic.color));
      cost = tiles.length * ROAD_COST;
      if (!cost) return this.toast("That road already exists.");
      if (cost > w.plans + this.save.metal) return this.toast("Choose a shorter road or gather more metal or plans.");
      for (const t of tiles) buildRoad(w, t.x, t.y, w.traffic.color);
      this.roadStart = null;
      note = `Paved ${plural(tiles.length, "tile")}. Pick the next start or press Esc.`;
    } else {
      if (!this.crew().dwarfs) return this.toast("Make room for a dwarf to wire a belt.");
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
    const note = (line: string) => list.append(el("p", "fgst-guide__text", line));
    list.append(el("strong", "fgst-guide__title", `Gem chute · ${current.name} · ${this.world.wood} wood`));
    const upgrades = el("div", "fgst-chute-stages");
    CHUTES.forEach((stage, rank) => {
      const item = el("div", "fgst-chute-stage");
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
        "fgst-button fgst-button--small " + (ready ? "fgst-button--buy" : "fgst-button--waiting")));
    } else note("Maxed · 12 gems per second. Choose a merge target beside the chute to hold smaller gems for triples.");

    const truck = this.world.machines.find(m => m.kind === "logger");
    const actions = el("div", "fgst-row");
    const tool = (id: ForestTool, label: string) => {
      const active = this.forestTool === id;
      const button = this.button(label, () => {
        this.select(null);
        this.forestTool = active ? null : id;
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--small " + (active ? "fgst-tab--on" : "fgst-forestry"));
      button.setAttribute("aria-pressed", String(active));
      actions.append(button);
    };
    tool("plant", "Plant trees");
    tool("cut", "Cut by hand");
    if (truck) tool("truck", "Send truck");
    list.append(actions);
    const hints = {
      plant: "Tap open dirt or mud to plant a free sapling. It takes 30 seconds to grow.",
      cut: "Click any mature tree for 1 wood, including the original trees. The ground stays open.",
      truck: "Click a mature tree. The truck will cut it and bring 3 wood to the workshop.",
    };
    note(this.forestTool ? hints[this.forestTool] + " Esc ends the tool." : "Plant on dirt or mud. Cut any mature tree for 1 wood by hand or 3 with a truck.");
    if (truck) {
      note(`Pinecone Logging Truck · ${this.machineStatus(truck)}${truck.logs ? ` · ${truck.logs} wood on board` : ""}. Auto harvests trees you plant. Use Send truck for scenery trees.`);
      list.append(this.button(truck.auto ? "Turn truck Auto off" : "Turn truck Auto on", () => {
        this.forestTool = null;
        this.toggleAuto(truck);
      }, "fgst-button fgst-button--small"));
    } else if (this.world.printing?.kind === "logger") {
      note(`Printing Pinecone Logging Truck · ${Math.floor(this.world.printing.t * 100)}%`);
    } else if (designFound(this.world, "logger")) {
      list.append(this.button(`Print logging truck · ${printCost(this.world, "logger")} metal`,
        () => this.printMachine("logger"), "fgst-button fgst-button--small fgst-button--splash"));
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
    if (!this.drivenMachine()) {
      if (this.dragonGarden().dragon) {
        list.append(this.button("Dragonling · Buildings", () => this.dragonMenu(), "fgst-button fgst-button--splash"));
      } else {
        const gem = findCreatureKind("dragonling").unlockGem;
        const invite = this.save.bestGem < gem ? "Make a " + gemColor(gem).name + " gem, then make room in Story." : "Make room in Story.";
        list.append(el("p", "fgst-guide__text", "Dragonling can move or burn buildings after moving in. " + invite));
      }
      const plots = this.world.plots.size;
      const seats = this.world.picnic.blankets.length * SEATS_PER_BLANKET;
      const actions = el("div", "fgst-row");
      for (const tool of ["blanket", "field", "dirt", "shore"] as const) {
        actions.append(this.button(handTools[tool].label, () => this.startGardenLand(tool),
          "fgst-button fgst-button--small" + ((tool === "field" && seats > plots) || (tool === "blanket" && seats <= plots) ? " fgst-button--splash" : "")));
      }
      list.append(el("strong", "fgst-guide__title", "Grow your garden by hand"),
        el("p", "fgst-guide__text", `${this.residents.length} friends · ${plots} plots · ${seats} seats. Each friend needs one plot and one seat.`),
        actions,
        el("p", "fgst-guide__text", "Clear grass for two food. Lay a blanket on dirt for six seats. Plant plots on grass or dirt."),
        el("p", "fgst-guide__text", "Need more land? Mark the shore, meet Peka and dig two dirt in the robot mine."),
        this.button(this.slice.friend.met ? "Dig for dirt" : "Meet Peka", () => this.flyTo(this.slice.friend.met ? "dig" : "peka")),
        this.button("Build plans", () => this.flyTo("plans")));
      if (this.animalEra) return;
    }
    const title = (step: number, label: string) => list.append(el("p", "fgst-guide__title", `${step} / 3 · ${label}`));
    const note = (line: string) => list.append(el("p", "fgst-guide__text", line));
    const machine = this.drivenMachine();
    if (!machine) {
      list.append(this.button("Auto expansion · Gem works", () => this.showAtlas("land"), "fgst-button fgst-button--small fgst-works-open"));
      title(1, "Pick a machine");
      const printing = this.world.printing;
      if (!this.world.machines.length) {
        if (printing) {
          note(`Printing ${findDesign(printing.kind).name} · ${Math.floor(printing.t * 100)}%. Pick it here when it's ready.`);
          const progress = el("progress", "fgst-guide__progress");
          progress.value = printing.t;
          progress.setAttribute("aria-label", "Printing your first machine");
          list.append(progress);
          return;
        }
        const design = DESIGNS.find(d => designFound(this.world, d.kind));
        if (!design) {
          if (this.world.meadow) {
            note("Clear depth 1 and follow the blue footprints. Plan fields in Mud play.");
            list.append(this.button("Dig in the mine", () => this.flyTo("dig")), this.button("Mud play", () => this.openMud()));
            return;
          }
          const need = findDesign("tiller").pieces;
          note(`Tumble Tiller blueprint · ${this.world.pieces.tiller}/${need} at the printer. Clear a mine floor, then find Pip’s blue footprints.`);
          list.append(this.button("Show dig spots", () => {
            const spot = this.world.spots[0] ?? serviceSite(this.world, "shed");
            this.musicFocus = spot;
            this.camera.centerOn(this.screenOf(spot.x, spot.y), 2);
            this.renderToolbar();
          }, "fgst-button fgst-button--splash"));
          return;
        }
        const cost = printCost(this.world, design.kind);
        const check = canPrint(this.world, design.kind, this.save.metal, this.crew().dwarfs);
        note(check === "noDwarfs" ? "Make room for a dwarf to run the printer."
          : check === "metal" ? `You have ${this.save.metal} metal. Dig in the mine for ${cost - this.save.metal} more.`
          : "You need one machine. Print it here, then choose it to take the wheel.");
        const print = this.button(`Print ${design.name} · ${cost} metal`, () => this.printMachine(design.kind), "fgst-button fgst-button--buy");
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
        }, "fgst-button fgst-button--small fgst-guide__pick");
        pick.style.borderLeftColor = design.color;
        list.append(pick);
      }
      return;
    }

    const row = el("div", "fgst-row");
    const tool = this.landTool;
    const at = { x: Math.round(machine.x), y: Math.round(machine.y) };
    const targets = tool ? neighbors(at.x, at.y).filter(p => this.canShape(machine, tool, p.x, p.y)) : [];
    this.shorePath = tool === "extend" ? this.blueprintRoute(machine) : null;
    const next = this.shorePath?.[0];
    if (this.landAdded) {
      list.append(el("strong", "fgst-guide__win", `✓ ${plural(this.landAdded, "tile")} added · Drive onto new land to expand again or choose Growing plot to plant here.`));
    }
    if (tool === "extend" && !this.slice.blueprints.some(plan => plan.kind === "land")) {
      title(2, "Lay out a land blueprint");
      note("New land only goes where a land blueprint waits for it. Lay one out on open water from Build plans, then come back and drive to it.");
      row.append(this.button("Build plans", () => this.flyTo("plans"), "fgst-button fgst-button--splash"));
    } else if (tool === "extend" && !targets.length && next) {
      const facing = facingFor(next.x - at.x, next.y - at.y);
      const hint = { se: "Right →", sw: "Down ↓", nw: "Left ←", ne: "Up ↑" }[this.camera.screenFacing(facing)];
      title(2, "Drive to a land blueprint");
      note(`Follow the blue trail to a land blueprint on the water. Press the ${hint} arrow key or use the blue button.`);
      const drive = this.button(`Drive one step · ${hint}`, () => {
        driveStep(this.world, machine, facing);
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--splash");
      drive.disabled = machine.path.length > 0;
      row.append(drive);
    } else if (tool && targets.length) {
      title(3, tool === "extend" ? "Add land" : LAND_TOOLS[tool]);
      note(tool === "extend" ? "Click a gold land blueprint to fill it with raw dirt. You can also use the button below." : "Click a gold tile beside your machine to shape it.");
      for (const target of targets) {
        const dir = facingFor(target.x - at.x, target.y - at.y);
        const arrow = { se: "→", sw: "↓", nw: "←", ne: "↑" }[this.camera.screenFacing(dir)];
        row.append(this.button(`${LAND_TOOLS[tool]} ${arrow}`, () => {
          this.shapeTile(machine, target.x, target.y);
          this.canvas.focus({ preventScroll: true });
        }, "fgst-button fgst-button--buy"));
      }
    } else {
      title(2, "Find a tile");
      note(machine.path.length ? "Stop for a moment to use your tool." : tool === "extend"
        ? "No land blueprint this machine can reach. Lay one out beside the shore, clear obstacles or pick a different machine."
        : "Drive next to an open tile. Choose Add land below the map to expand the shore.");
    }
    row.append(this.button("Change machine", () => this.stopDriving(false), "fgst-button fgst-button--small"));
    list.append(row);
    note(`${findDesign(machine.kind).name} #${machine.id} · Esc to stop · A to resume Auto`);
  }

  addUpgradeLink(list: HTMLDivElement, from: "farm" | "workshop"): void {
    this.refreshUpgrades = renderUpgradeLink(list, this.world, this.save, () => {
      this.upgradePanel = from;
      this.renderBar();
      this.bar.querySelector<HTMLButtonElement>(".fgst-upgrades-head button")?.focus({ preventScroll: true });
    });
  }

  closeUpgrades(): void {
    this.upgradePanel = null;
    this.renderBar();
    this.bar.querySelector<HTMLButtonElement>(".fgst-upgrade-link")?.focus({ preventScroll: true });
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
    list.append(this.button("Petrified Wood Derby", () => this.enterDerby()));
    list.append(this.layoutGuideButton(), el("p", "fgst-guide__text", spyHint(this.world, this.save.deepest)));
    if (spyClue(this.world, this.save.deepest)) list.append(this.button("Find blue footprints", () => this.findFootprint(), "fgst-button fgst-button--small"));
    if (this.world.meadow) {
      const m = this.world.meadow;
      list.append(el("p", "fgst-guide__text", `Mine access · depth ${m.depth}. Bring dirt back to Mud Valley. Clear floors to reveal spy trails.`),
        this.button("Enter mine", () => this.flyTo("dig")), this.button("Pile mud on Metal Mountain", () => this.openMud()));
      if (this.animalEra) {
        list.append(this.button("Bring Blue soil from Pine Key to print", () => this.visitIsland(0)));
        for (const design of DESIGNS) {
          const status = designFound(this.world, design.kind) ? "✓ Collected" : this.save.deepest >= machineDepth(design.kind) ? "Follow Pip’s footprints" : "Depth " + machineDepth(design.kind);
          list.append(el("p", "fgst-guide__text", `${design.name} · ${status}`));
        }
        return;
      }
    }
    this.addUpgradeLink(list, "workshop");
    const crew = this.crew();
    const available = workshopLevels(this.world, crew.dwarfs);
    if (available < crew.dwarfs) list.append(el("p", "fgst-shop__note",
      "Dwarves are building belts. Each returns to mining and printing after wiring an arm."));
    const note = (text: string): void => {
      list.append(el("p", "fgst-shop__note", text));
    };
    const printing = this.world.printing;
    if (printing) {
      const design = findDesign(printing.kind);
      note(`Printing a ${design.name}: ${Math.floor(printing.t * 100)}% done.`);
    } else if (crew.dwarfs <= 0) {
      note("Nobody is running the 3D printer. Make room for a dwarf in Story.");
    } else {
      note(available ? `The 3D printer is ready. You have ${plural(this.save.metal, "metal bit")}. ${minerStatus(this.world, available * this.boosts().mountain, this.trayRoom())}`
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
      const atPrinter = Math.min(design.pieces, this.world.pieces[design.kind === "logger" ? "tiller" : design.kind]);
      const row = el("div", "fgst-row fgst-design");
      const vehicle = design.vehicle ? " (construction vehicle)" : "";
      row.append(el("span", "fgst-design__name", `${design.name}${vehicle}`));
      if (!designFound(this.world, design.kind)) {
        const depth = machineDepth(design.kind);
        const hint = this.save.deepest >= depth ? "Track Pip" : "Clear mine depth " + depth;
        row.append(el("span", "fgst-hint", hint + " · " + atPrinter + "/" + design.pieces + " prints"));
        list.append(row);
        continue;
      }
      const owned = ownedCount(this.world, design.kind);
      const check = canPrint(this.world, design.kind, this.save.metal, crew.dwarfs);
      const cost = printCost(this.world, design.kind);
      if (check === "max") {
        row.append(el("span", "fgst-hint", `✓ ${owned}/${maxCopies(design.kind, this.world)} built`));
      } else {
        const seconds = Math.round(printSeconds(design.kind, available, this.boosts()));
        const label = `Print · ${cost} metal${Number.isFinite(seconds) ? ` · ${seconds}s` : ""}`;
        const ready = check === "ok";
        const node = this.button(label, () => this.printMachine(design.kind), `fgst-button fgst-button--small${ready ? " fgst-button--buy" : " fgst-button--waiting"}`);
        node.setAttribute("aria-label", `Print a ${design.name} for ${cost} metal bits`);
        row.append(node);
        if (owned > 0) row.append(el("span", "fgst-hint", `${owned}/${maxCopies(design.kind, this.world)} built`));
      }
      list.append(row);
      list.append(el("p", "fgst-shop__note fgst-design__job", `It ${this.machineJob(design)}.`));
    }
  }

  renderMachines(list: HTMLDivElement): void {
    if (this.world.machines.length === 0) {
      list.append(el("p", "fgst-shop__note", this.world.meadow ? "Follow blue footprints to collect designs, then print them in the Workshop." : "No machines yet. Track down Pip’s footprints for blueprints."));
      return;
    }
    for (const home of ["emerald", "muddy"] as const) {
      const drivers = this.driverQueue(home).length;
      const jobs = this.world.machines.filter(machine => machine.auto && driverHome(machine.kind) === home).length;
      const work = home === "muddy" ? "excavators" : "other machines";
      const waiting = jobs > drivers ? ` · Need ${jobs - drivers} more friends` : "";
      list.append(el("p", "fgst-shop__note", `${REGION_NAMES[home]} · ${Math.min(jobs, drivers)}/${jobs} ${work} staffed${waiting}`));
    }
    list.append(el("p", "fgst-shop__note", `${this.roomSummary()}. Click a machine, then a gold tile to send it.`));
    for (const machine of this.world.machines) {
      const design = findDesign(machine.kind);
      const row = el("div", "fgst-row fgst-design");
      const picked = this.selected?.type === "machine" && this.selected.id === machine.id;
      const number = machine.kind === "truck" && ownedCount(this.world, "truck") > 1 ? ` #${machine.id}` : "";
      row.append(el("span", "fgst-design__name", `${design.name}${number} · ${this.machineStatus(machine)}`));
      row.append(
        this.button(picked ? "Picked" : "Pick", () => this.selectMachine(machine), `fgst-button fgst-button--small${picked ? " fgst-tab--on" : ""}`),
        this.button(this.driving === machine.id ? "Stop driving" : isExcavator(machine.kind) ? "Drive · Sandbox" : "Drive", () => (this.driving === machine.id ? this.stopDriving(true) : this.startDriving(machine)), "fgst-button fgst-button--small"),
        this.button(machine.auto ? "Auto: on" : "Auto: off", () => this.toggleAuto(machine), `fgst-button fgst-button--small${machine.auto ? " fgst-tab--on" : ""}`),
      );
      list.append(row);
    }
  }

  mergeOptions(friends: Resident[]): HTMLDivElement {
    const row = el("div", "fgst-row");
    const shown = new Set<string>();
    const sorted = [...friends].sort((a, b) => a.level - b.level);
    for (const low of sorted) {
      if (shown.has(low.kind.id)) continue;
      const high = [...sorted].reverse().find(other => this.canMerge(low, other));
      if (!high) continue;
      shown.add(low.kind.id);
      row.append(this.button(`Merge ${high.kind.name} ★${low.level} + ★${high.level} → ★${mergedLevel(low.level, high.level)}`,
        () => this.mergeFriends(low, high), "fgst-button fgst-button--small fgst-button--buy"));
    }
    return row;
  }

  nextNeighbor() {
    return nextGuest(this.save, this.world, this.residents.map(r => r.kind));
  }

  movePlan() {
    return moveInPlan(this.save, this.world, this.residents.map(r => r.kind));
  }

  visitorCard(plan: MoveInPlan, dialog?: HTMLDialogElement) {
    const canExpand = this.moreRoom();
    return moveInCard(plan, {
      journal: !!dialog, seconds: Math.ceil(this.save.journey.wait), away: this.world.activeIsland >= 0,
      canExpand, onAction: () => {
        dialog?.close();
        dialog?.remove();
        this.wakeAudio();
        if (this.scene !== "map") this.setScene("map");
        if (this.world.activeIsland >= 0) return this.travelIsland(-1);
        this.showDrawer(null);
        const current = this.movePlan();
        if (plan.count !== current.count || plan.action !== current.action || plan.visitor !== current.visitor) {
          this.renderHud();
          return;
        }
        if (plan.action === "town") return this.flyTo(canExpand ? "games" : "friends");
        if (plan.action !== "welcome") return this.startGardenLand(plan.action, true);
        if (!plan.visitor) return;
        const guest = this.arrivals.invite(this.save.journey, plan.visitor, current);
        if (!guest) return;
        const friend = this.welcome(guest);
        if (picnicStage(this.save.journey) === "supper") this.supper();
        else if (isForestFriend(guest.id)) this.sayHello(friend, true);
        this.persist();
      },
    });
  }

  supper(): void {
    this.resetKeys();
    this.flight.stop();
    const j = this.save.journey;
    openSupper(this.root, j, kind => this.wearing(kind), () => {
      this.persist();
      this.renderHud();
    });
  }

  findFootprint(): void {
    const clue = spyClue(this.world, this.save.deepest);
    if (!clue) return;
    this.select(null);
    this.showDrawer(null);
    this.flight.stop();
    this.cursor = { x: clue.x, y: clue.y };
    this.camera.centerOn(this.screenOf(clue.x, clue.y), 2.6);
    this.toast(spyHint(this.world, this.save.deepest));
  }

  followTip(target: AdviceDestination, island?: number): void {
    if (this.scene !== "map") this.setScene("map");
    this.showDrawer(null);
    if (target === "journal") return this.storyGuide();
    if (target === "field" || target === "blanket" || target === "shore") return this.startGardenLand(target, target !== "shore");
    if (target === "footprint") return this.findFootprint();
    if (target === "island-route") return this.showAtlas("islands", island);
    if (target === "upgrades") {
      this.mapTab = "workshop";
      this.showDrawer("panel");
      this.upgradePanel = "workshop";
      this.renderBar();
      return;
    }
    this.flyTo(target);
  }

  askFriend(speaker: Resident | PalId | "peka"): void {
    if (this.root.querySelector("dialog[open]")) return;
    this.resetKeys();
    this.flight.stop();
    this.dirty = true;
    const j = this.save.journey;
    const id = typeof speaker === "string" ? speaker : speaker.kind.id;
    if (typeof speaker === "string") greet(j,id);
    this.hudTimer = 0;
    const name = typeof speaker !== "string" ? speaker.kind.name : speaker === "peka" ? FRIEND_NAME : PALS[speaker].name;
    let chapter: {label: string; play: () => void} | undefined;
    if (typeof speaker !== "string") {
      if (isForestFriend(id)) chapter = {
        label: j.memories[id] === undefined ? "Try the story" : "Replay story",
        play: () => this.sayHello(speaker, false, true),
      };
      if (id === "dragonling") chapter = {label: "Move or burn buildings", play: () => this.dragonMenu()};
      if (id === "tinker") chapter = {label: j.boat ? "Replay skiff" : "Build a skiff", play: () => this.buildSkiff()};
    } else {
      const pal = speaker === "peka" ? this.slice.friend : this.save.pals[speaker];
      if (pal.wait <= 0 && pal.visits < (speaker === "peka" ? MAX_VISITS : PAL_MAX) && speaker !== "monkeys") chapter = {
        label: "New chapter · ★" + (pal.visits + 1),
        play: () => speaker === "peka" ? this.talkPeka() : this.talkPal(speaker),
      };
    }
    const voices: Record<string,string> = {
      dragonling: "I carried a roof through a cloud once. It rained in the kitchen for a week! Need a building moved?",
      bunny: "I timed my run from the field to the shed. How fast do you think we could go?",
      piglet: "Look what stuck to my hoof. Is this enough mud to lift the mountain?",
      duckling: "I know which corner of the blanket stays dry. Want to sit with me?",
      leafy: j.memories.leafy === 1 ? "Dude, my toes are still cold from our creek run. Where are we headed next?"
        : "Dude, you can see the whole garden from my branch. Where are we headed?",
      odney: j.memories.odney === 2 ? "I put the plum on top today. Want a bite while we figure this out?"
        : "I saved you a corner of the blanket. What shall we figure out?",
      danger: "My door’s been eavesdropping. Want to know what it heard?",
      tinker: "Pass me the pencil. We can work it out on the back of this boat plan.",
      peka: "I brought my little notebook. Let’s check the numbers together.",
      roku: "My tail’s still warm. We’ve got time for a question.",
      sesseo: "Three heads, one thought. What can we help with?",
      monkeys: "We’ve been watching from the treetops. Ask us anything!",
    };
    openAdvice(this.root, {save:this.save, world:this.world, slice:this.slice, kinds:this.residents.map(r => r.kind), dwarfs:this.crew().dwarfs}, {
      id, name, chapter, hello: voices[id] ?? "Pull up a seat. What are you working on today?",
      portrait: ctx => {
        if (typeof speaker !== "string") drawCreature(ctx, this.wearing(speaker.kind), 90, 139, 40, this.time, {hop:0,facing:1,happy:true});
        else if (speaker === "peka") drawPeka(ctx, 90, 125, 36, this.time, 1);
        else drawPal(ctx, speaker, 90, 89, 38, this.time, 1);
      },
      go: (target, island) => this.followTip(target, island),
    });
  }

  sayHello(friend: Resident, justMoved = false, playStory = false): void {
    const seen = !!this.save.journey.visited[friend.kind.id];
    greet(this.save.journey, friend.kind.id);
    friend.happyFor = 3;
    friend.hop = .001;
    this.dirty = true;
    this.playEffect("pet");
    const id = friend.kind.id;
    if (!playStory && (seen || (isForestFriend(id) && this.save.journey.memories[id] !== undefined)
      || (id === "tinker" && this.save.journey.boat))) return this.askFriend(friend);
    if (isForestFriend(id)) {
      this.resetKeys();
      this.flight.stop();
      this.renderHud();
      openForestVisit(this.root, id, this.wearing(friend.kind), this.save.journey, choice => {
        const next = this.nextNeighbor();
        const done = finishVisit(this.save.journey, id, choice, next?.id, this.world.picnic, this.pit);
        this.persist();
        this.renderHud();
        const reunion = picnicStage(this.save.journey) === "plan" ? " Meet everyone at the picnic blanket." : "";
        if (!done) return "You can find your first memory in Story." + reunion;
        const reward = id === "danger" ? "You found a wish star." : id === "odney" ? "Three more picnic meals." : "Your letter is on its way.";
        return reward + reunion + (next && !this.save.journey.wait ? " " + next.name + " will move in when you return to the map." : "");
      }, justMoved);
      return;
    }
    if (id === "tinker") return this.buildSkiff();
    this.askFriend(friend);
  }

  buildSkiff(): void {
    this.resetKeys();
    openSkiff(this.root, { peka: true, drawPeka, onClose: name => {
      if (this.destroyed || !name) return;
      const first = !this.save.journey.boat;
      this.save.journey.boat = name;
      if (first) this.save.journey.wait = 0;
      this.persist();
      this.toast(name + " launched! Tinker’s telling everyone about your boat. See Build plans for Peka’s big boat.", 7);
      this.renderBar();
    } });
  }

  storyGuide(): void {
    if (this.root.querySelector("dialog[open]")) return;
    this.resetKeys();
    this.flight.stop();
    this.destinationMenu(false);
    const j = this.save.journey;
    const dialog = document.createElement("dialog");
    dialog.className = "fgst-journal";
    dialog.setAttribute("aria-label", "Garden story");
    dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
    const header = document.createElement("header");
    const art = document.createElement("canvas");
    art.width = 180; art.height = 192;
    drawPeka(art.getContext("2d")!, 90, 135, 36, .5, 1);
    const intro = el("div", "");
    const plan = this.movePlan();
    const guest = plan.action === "welcome" ? plan.visitor : undefined;
    intro.append(el("h2", "", "Peka’s garden journal"),
      el("p", "", guest?.id === "leafy" ? "“See that green leaf circling the gate? That’s Leafy. He’s ridden past three times. Let’s wave him in!”"
        : "“One grass plot to grow lunch, one seat to eat it. That’s all a new neighbor needs when there’s space in town.”"));
    header.append(art, intro);
    const latest = this.residents.find(r => r.kind.id === j.lastArrival)?.kind;
    const cards = forestCards(j, guest, this.residents.map(r => this.wearing(r.kind)), id => {
      const friend = this.residents.find(r => r.kind.id === id);
      if (!friend) return;
      dialog.close();
      dialog.remove();
      this.sayHello(friend);
    });
    const nav = document.createElement("nav");
    function action(label: string, fn: () => void) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => { dialog.close(); dialog.remove(); fn(); };
      nav.append(b);
    }
    action(this.slice.friend.met ? "Visit Peka" : "Meet Peka", () => this.setScene("peka"));
    action(j.pool ? "Replay the splash" : "Discover the pool", () => this.discoverPool());
    action("Dig a grass plot", () => this.startGardenLand("field", true));
    action("Lay a picnic blanket", () => this.startGardenLand("blanket", true));
    action("Clip grass for dirt", () => this.startGardenLand("dirt"));
    action("Plan new shore", () => this.startGardenLand("shore"));
    action("Tinker’s conveyor", () => this.machineMining());
    action(j.boat ? "Sail again · " + j.boat : "Build a skiff", () => this.buildSkiff());
    action("Talk to friends", () => this.flyTo("friends"));
    action(hasSlip(this.slice) ? "Peka’s boat slip" : "Boat slip plans", () => this.flyTo(hasSlip(this.slice) ? "boat" : "plans"));
    const next = this.adventureButton(dialog);
    const facts = this.guideFacts();
    const cast = el("ul", "pals");
    for (const id of PAL_IDS) {
      const info = PALS[id];
      const pal = this.save.pals[id];
      const here = palArrived(id, facts, this.save.pals);
      const item = el("li", here ? "" : "away");
      const status = pal.met ? `${info.skill} ★${palLevel(this.save.pals, id)} of ${PAL_MAX}`
        : here ? (id === "monkeys" ? "Here! Hiding somewhere on the island." : `Here! ${info.where}.`)
        : `Not here yet. ${info.arrives}`;
      item.append(el("strong", "", info.name), el("span", "", " · " + info.kind + ". " + status));
      if (here) {
        const visit = document.createElement("button");
        visit.textContent = pal.met ? "Visit" : id === "monkeys" ? "Seek" : "Meet";
        visit.onclick = () => { dialog.close(); dialog.remove(); this.doStep({ id, who: info.name, title: info.meet, why: info.cares, action: id }); };
        item.append(visit);
      }
      cast.append(item);
    }
    const away = this.world.activeIsland >= 0;
    const back = this.button(away ? "Return to Garden Isle" : "Explore the garden", () => {
      dialog.close();
      dialog.remove();
      if (away) this.travelIsland(-1);
      this.canvas.focus();
    }, "explore");
    dialog.append(header, this.visitorCard(plan, dialog), back);
    if (next) dialog.append(next);
    dialog.append(el("p", "latest", latest ? latest.name + " moved to " + REGION_NAMES[latest.home] + "!" : "Friends from the Sealed Forest"), cards);
    if (picnicStage(j) === "done") {
      action("Revisit the picnic", () => this.supper());
    }
    dialog.append(el("p", "rules", "Each first hello of the day saves 15 seconds. The countdown pauses while this journal is open."),
      el("h3", "", "Garden activities"), nav, el("h3", "", "Island adventures"),
      el("p", "rules", "Meet these friends by exploring. They don’t need extra seats."), cast);
    dialog.onclose = () => dialog.remove();
    this.root.append(dialog);
    dialog.showModal();
    j.welcomed = true;
    this.dirty = true;
  }

  renderFriends(list: HTMLDivElement): void {
    const note = (text: string): void => {
      list.append(el("p", "fgst-shop__note", text));
    };
    list.append(this.button("Story · Who’s moving in?", () => this.storyGuide()));
    for (const spot of BALLOON_SPOTS) {
      const friends = this.townFriends(spot);
      list.append(el("p", "fgst-shop__head", `${REGION_NAMES[spot]} · ${friends.length}/${townCapacity(this.save, this.world, spot)} · ${this.abilityName(spot)}`));
      note(`${REGION_NAMES[spot]} friends ${this.ability(spot)}.`);
      if (friends.length === 0) {
        note("Nobody lives here yet. Make room for a new neighbor in Story.");
        continue;
      }
      const groups = new Map<string, Resident[]>();
      for (const resident of friends) {
        const key = `${resident.kind.id}:${resident.level}`;
        groups.set(key, [...(groups.get(key) ?? []), resident]);
      }
      const row = el("div", "fgst-row");
      for (const group of groups.values()) {
        const first = group[0];
        if (!first) continue;
        row.append(this.button("Talk to " + first.kind.name, () => this.sayHello(first), "fgst-button fgst-button--small"));
        const shades = group.some((resident) => resident.spy) ? " 🕶" : "";
        row.append(el("span", "fgst-hint", `${first.kind.name} ★${first.level}${group.length > 1 ? ` ×${group.length}` : ""}${shades}`));
        if (first.kind.id === "dragonling") {
          row.append(this.button("Move or burn buildings", () => this.dragonMenu(), "fgst-button fgst-button--small fgst-button--buy"));
        }
        if (first.kind.id === "unicorn") {
          row.append(this.button(this.world.rockCarrier === null ? "Lift a rock" : "Put rock down", () => {
            this.stopDriving(false);
            this.select({ type: "friend", id: first.id });
            this.toast(this.world.rockCarrier === null ? "Click a boulder for your Unicorn Foal to lift." : "Click empty dirt to set the rock down.");
            this.canvas.focus({ preventScroll: true });
          }, "fgst-button fgst-button--small fgst-button--buy"));
        }
      }
      list.append(row, this.mergeOptions(friends));
    }
  }

  renderAreaGames(list: HTMLDivElement): void {
    list.append(this.button("Petrified Wood Derby · Mountain cup", () => this.enterDerby()));
    const room = townRoom(this.save);
    list.append(
      el("p", "fgst-guide__title", `${this.roomSummary()} · ${(room - BASE_ROOM) / WIN_ROOM}/3 games won`),
      el("p", "fgst-guide__text", `Each first win adds ${WIN_ROOM} permanent spots to every town. Open Story to see the next arrival.`),
    );
    const card = (area: BalloonSpot, name: string, goal: string, won: boolean, start: () => void) => {
      const button = this.button("", start, "fgst-button fgst-game-card fgst-game-card--" + area);
      button.append(el("small", "", `${REGION_NAMES[area]} · ${won ? "✓ Won" : "+" + WIN_ROOM + " spots"}`),
        el("strong", "", name), el("span", "", goal));
      list.append(button);
    };
    card("emerald", "Scorch Bug Siege", `Heat ${openHeat(this.save)} open · Defend the garden to unlock Sunroot and earn wood and plans.`, this.save.defenseWon, () => this.flyTo("defense"));
    card("muddy", "Costume Claw", "Time the excavator claw to win clothes.", this.save.clawWon, () => this.flyTo("claw"));
    card("mountain", "Mine", "Clear one floor. Bosses appear every three depths.", this.save.deepest >= 1, () => this.flyTo("dig"));
    if (this.world.meadow && this.save.deepest > 0) {
      list.append(this.button("Replay mine from depth 1", () => this.flyTo("dig", () => this.enterDig(1))));
    }
    for (const boss of BOSSES) {
      if (this.save.deepest < boss.depth && !(boss.id === CRABBY.id && this.save.crabbyCaught)) continue;
      list.append(this.button(`Rematch ${boss.name} · Depth ${boss.depth}`, () => this.flyTo("dig", () => this.enterDig(boss.depth)),
        "fgst-button fgst-button--small fgst-button--splash"));
    }
  }

  startGame(kind: AreaGame["kind"], heat = openHeat(this.save)): void {
    this.gameResult = "";
    this.game = kind === "defense"
      ? { kind, state: createDefense(this.save.bestGem, heat, siegeKit(this.world)) }
      : { kind, state: createClaw(costumePrizes(this.save.found, this.save.clothes)) };
    this.setScene("game");
    this.toast(kind === "defense" ? "Protect the garden from scorch bugs!" : "Catch a prize for your Friend book!");
    this.canvas.focus({ preventScroll: true });
    this.canvas.scrollIntoView({ block: "nearest" });
  }

  renderSiege(state: DefenseState): void {
    const { heat, kit, phase, scaling } = state;
    this.bar.dataset.siege = phase;
    const top = openHeat(this.save);
    const detail = (text: string) => el("p", "fgst-guide__text", text);
    const prize = siegePrize(heat);
    const title = el("div", "fgst-siege-level");
    const shift = (n: number) => {
      const b = this.button(n < 0 ? "−" : "+", () => {
        if (state.phase !== "ready") return;
        state.heat = heat + n;
        Object.assign(state.scaling, heatStats(state.heat));
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--small");
      b.setAttribute("aria-label", n < 0 ? "Lower Heat" : "Raise Heat");
      b.disabled = phase !== "ready" || heat + n < 1 || heat + n > top;
      return b;
    };
    title.append(shift(-1), el("strong", "", `Heat ${heat} / ${MAX_HEAT}`), shift(1));
    this.bar.append(title);
    this.bar.append(detail(`Best clear · ${this.save.siegeHeat || "None yet"}   /   Open through Heat ${top}`));
    if (phase === "ready" || phase === "play") {
      this.bar.append(
        detail(`Bugs · ${Math.round(100 * scaling.health)}% health · ${Math.round(100 * scaling.speed)}% speed. Each wave adds health. The queen takes all hearts.`),
        el("strong", "fgst-guide__win", `Win · ${prize.wood} wood + ${plural(prize.plans, "plan")}${this.save.defenseWon ? "" : " · +" + WIN_ROOM + " spots per town"}`),
        detail("Tap beds 1–7 to plant and evolve. Enter starts or pauses. Rain slows one trail for 3s. Press Q for upper or E for lower."),
        detail(`${gemColor(state.gem).name} · ${state.damage.toFixed(2)} damage per shot. Each distinct soil above Pink adds 4% (+${kit.colors * 4}%). Gems are free.`),
        detail(`Sunroot · +${kit.sunroot * 10}% fire rate. Belt seeders · ${kit.startingDew} starting dew. Permanent soil · ${kit.rainDelay}s rain recharge.`),
        detail("First deliveries open tougher raids. Clear a Heat to open the next. Beat Heat 1, 3 and 5 to unlock Sunroot ranks."),
      );
    } else {
      this.bar.append(el("strong", "fgst-guide__win", this.gameResult));
      if (phase === "won" && heat < top) {
        this.bar.append(this.button(`Fight Heat ${heat + 1}`, () => this.startGame("defense", heat + 1), "fgst-button fgst-button--splash"));
      }
      this.bar.append(this.button("Play again", () => this.startGame("defense", heat)));
    }
    if (phase !== "play") {
      const sunroot = upgradeOffer(this.world, "sunroot");
      this.bar.append(this.button(sunroot.next ? "Sunroot · Farm upgrades" : "Farm upgrades", () => {
        this.mapTab = "farm";
        this.upgradePanel = "farm";
        this.drawer = "panel";
        this.setScene("map");
        this.bar.querySelector<HTMLElement>('[data-upgrade="sunroot"]')?.scrollIntoView({ block: "nearest" });
      }, "fgst-button fgst-button--buy"));
    }
  }

  renderGameBar(): void {
    const game = this.game;
    if (!game) return;
    this.bar.append(el("p", "fgst-guide__title", game.kind === "defense" ? "Scorch Bug Siege" : "Costume Claw"));
    if (game.kind === "defense") this.renderSiege(game.state);
    else if (this.gameResult) {
      this.bar.append(el("strong", "fgst-guide__win", this.gameResult));
      const prize = game.kind === "claw" && game.state.phase === "won" && game.state.prize;
      if (prize) this.bar.append(this.button("See clothes in Friend book", () => {
        this.bookPick = prize.kindId;
        this.setScene("book");
      }, "fgst-button fgst-button--buy"));
      this.bar.append(this.button("Play again", () => this.startGame(game.kind), "fgst-button fgst-button--splash"));
    } else {
      this.bar.append(el("p", "fgst-guide__text", "Tap or press Space to start. Drop the claw when a prize lights up. Catch a new outfit for a friend or a wish star if you own every available outfit."));
      if (!this.save.clawWon) this.bar.append(el("strong", "fgst-guide__win", `First win · +${WIN_ROOM} spots in every town`));
    }
    this.bar.append(this.button("Back to the map", () => this.setScene("map")));
  }

  updateGame(game: AreaGame, dt: number): void {
    if (this.gameResult) return;
    if (game.kind === "defense") {
      stepDefense(game.state, dt);
      if (game.state.phase === "play" && this.bar.dataset.siege === "ready") this.renderBar();
    }
    else stepClaw(game.state, dt);
    if (game.state.phase !== "won" && game.state.phase !== "lost") return;
    if (game.state.phase === "won") {
      const before = townRoom(this.save);
      if (game.kind === "defense") {
        const { heat } = game.state;
        const previous = this.save.siegeHeat;
        claimSiege(this.save, this.world, game.state);
        const { wood, plans } = siegePrize(heat);
        const gate = upgradeOffer(this.world, "sunroot").requiredHeat;
        this.gameResult = `Heat ${heat} cleared! +${wood} wood · +${plural(plans, "plan")}.`;
        if (gate && previous < gate && heat >= gate) this.gameResult += " Sunroot unlocked!";

      } else {
        this.save.clawWon = true;
        const prize = game.state.prize;
        if (prize) {
          const result = unlockClothingItem(this.save.clothes, prize.kindId, prize.itemId, this.pit.wishStars, "claw");
          this.save.clothes = result.owned;
          this.gameResult = `${findClothingItem(prize.itemId).name} unlocked for ${findCreatureKind(prize.kindId).name}!`;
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
      this.gameResult = game.kind === "defense" ? `Wave ${game.state.wave + 1} breached. Try rain on fast bugs, or improve Sunroot and your gem soil.` : "The claw came up empty. Try timing the glow.";
    }
    this.toast(this.gameResult, 6);
    this.renderBar();
  }

  renderShopBar(): void {
    const tabs = el("div", "fgst-row fgst-tabs");
    const tab = (id: ShopTab, label: string): HTMLButtonElement => {
      const node = this.button(label, () => {
        this.shopTab = id;
        this.renderBar();
      }, `fgst-button fgst-button--small fgst-tab${this.shopTab === id ? " fgst-tab--on" : ""}`);
      node.setAttribute("aria-pressed", String(this.shopTab === id));
      return node;
    };
    tabs.append(
      tab("friends", "Upgrades"),
      tab("stars", "Wish stars"),
      this.button("Clothes", () => {
        this.bookPick = null;
        this.setScene("book");
      }, "fgst-button fgst-button--small fgst-tab"),
      ...(this.animalEra ? [] : [tab("roads", "Roads")]),
      this.button("Back to the map", () => this.setScene("map"), "fgst-button fgst-button--small fgst-button--primary"),
    );
    const list = el("div", "fgst-shop");
    const head = (text: string): void => {
      list.append(el("p", "fgst-shop__head", text));
    };
    const note = (text: string): void => {
      list.append(el("p", "fgst-shop__note", text));
    };
    const buy = (label: string, ready: boolean, onClick: () => void, aria?: string): HTMLButtonElement => {
      const node = this.button(label, onClick, `fgst-button fgst-button--small${ready ? " fgst-button--buy" : " fgst-button--waiting"}`);
      if (aria) node.setAttribute("aria-label", aria);
      return node;
    };
    const sparkle = this.sparkle();

    if (this.shopTab === "friends") {
      note("Friends move in for free. Open Story to see who’s coming and how to make room.");
      head("Level up a friend");
      const groups = new Map<string, { kind: CreatureKind; level: number; count: number }>();
      for (const resident of this.residents) {
        if (resident.level >= MAX_PAID_LEVEL) continue;
        const key = `${resident.kind.id}:${resident.level}`;
        const group = groups.get(key);
        if (group) group.count += 1;
        else groups.set(key, { kind: resident.kind, level: resident.level, count: 1 });
      }
      const row = el("div", "fgst-row");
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
      note(`You have ${plural(this.pit.wishStars, "wish star")}. Select Clothes to dress a friend.`);
      for (const spot of BALLOON_SPOTS) {
        const rank = clampRank(this.save.ranks[spot]);
        head(`${this.abilityName(spot)} · rank ${rank}/${MAX_RANK}: ${REGION_NAMES[spot]} friends ${this.ability(spot)}.`);
        const row = el("div", "fgst-row");
        const cost = nextRankCost(rank);
        if (cost === null) {
          row.append(el("span", "fgst-hint", "Top rank!"));
        } else {
          row.append(buy(`Rank ${rank + 1} (×${rankBoost(rank + 1)}) · ${cost} ⭐`, this.pit.wishStars >= cost, () => this.buyRank(spot)));
        }
        const special = this.special(spot);
        if (this.save.specials.includes(spot)) {
          row.append(el("span", "fgst-hint", `✓ ${special.name}: ${special.text}`));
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
        const row = el("div", "fgst-row");
        const cost = nextRoadCost(level);
        if (cost === null) {
          row.append(el("span", "fgst-hint", "Paved in gold. As fast as it gets!"));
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
      const box = el("div", "fgst-shop");
      box.append(el("p", "fgst-shop__head", "Three of a kind: merge or release?"));
      box.append(el("p", "fgst-shop__note", "Merge makes one stronger critter, and its balloon boosts a town more. Release sends them home, and more of them turn up in the mine."));
      for (const triple of triples) {
        const name = findMonsterKind(triple.kind).name;
        const line = el("div", "fgst-row");
        line.append(el("span", "fgst-hint", `3 × ★${triple.level} ${name}`));
        if (canMergeTriple(triple)) {
          line.append(this.button(`Merge into ★${triple.level + 1}`, () => this.mergeBalloons(triple), "fgst-button fgst-button--small fgst-button--buy"));
        }
        line.append(this.button("Release", () => this.releaseBalloons(triple), "fgst-button fgst-button--small"));
        box.append(line);
      }
      this.bar.append(box);
    }
    const row = el("div", "fgst-row");
    for (const spot of BALLOON_SPOTS) {
      row.append(this.button(`Tie to ${REGION_NAMES[spot]}`, () => this.tieBalloon(spot)));
    }
    row.append(this.button("Done", () => this.setScene("map"), "fgst-button fgst-button--primary"));
    this.bar.append(row);
  }

  renderBookBar(): void {
    const row = el("div", "fgst-row");
    const kind = this.bookPick ? findCreatureKind(this.bookPick) : null;
    if (kind && this.save.found.includes(kind.id)) {
      const owned = this.save.clothes[kind.id] ?? [];
      const worn = this.save.wearing[kind.id] ?? {};
      const preview = el("canvas", "fgst-portrait");
      preview.width = 240;
      preview.height = 224;
      const show = (outfit: Outfit) => {
        const ctx = preview.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, 240, 224);
        drawCreature(ctx, wearOutfit(kind, outfit), 120, 185, 47, this.time, { hop: 0, facing: 1, happy: true });
        const names = Object.values(outfit).map(id => findClothingItem(id).name);
        preview.setAttribute("aria-label", `${kind.name} · ${[...new Set(names)].join(", ") || "Classic"}`);
      };
      show(worn);
      const summary = el("div", "fgst-wardrobe");
      const info = el("div", "");
      info.append(el("strong", "", `${kind.name} · ${plural(this.pit.wishStars, "wish star")}`),
        el("p", "fgst-shop__note", "Hover to try on clothes. Unlock them with wish stars or win them in Costume Claw."),
        this.themeButton(kind.id));
      summary.append(preview, info);
      const box = el("div", "fgst-shop");
      for (const slot of ["color", "hat", "hand", "outfit"] as const) {
        const names = { color: "Colors", hat: "Headwear", hand: "Handheld", outfit: "Outfits" };
        box.append(el("p", "fgst-shop__head", names[slot]));
        const choices = el("div", "fgst-row");
        if (slot !== "outfit" && worn[slot]) {
          choices.append(this.button(`Remove ${names[slot].toLowerCase()}`, () => {
            delete worn[slot];
            this.dirty = true;
            this.renderBar();
          }, "fgst-button fgst-button--small"));
        }
        for (const piece of CLOTHES.filter(s => s.slot === slot)) {
          const price = clothingPrice(owned, piece.id);
          const active = isWearing(worn, piece.id);
          const caption = price ? `${piece.name} · ${price} ⭐` : `${active ? "Wearing" : "Wear"} ${piece.name}`;
          const style = active ? " fgst-tab--on" : !price ? "" : this.pit.wishStars >= price ? " fgst-button--buy" : " fgst-button--waiting";
          const node = this.button(caption, () => price ? this.buyClothingItem(kind.id, piece.id) : this.wearClothingItemFor(kind.id, piece.id),
            "fgst-button fgst-button--small" + style);
          if (!price) node.setAttribute("aria-pressed", String(active));
          const tryOn = () => show(equipClothingItem(worn, [...owned, piece.id], piece.id));
          node.addEventListener("mouseenter", tryOn);
          node.addEventListener("focus", tryOn);
          node.addEventListener("mouseleave", () => show(worn));
          node.addEventListener("blur", () => show(worn));
          choices.append(node);
        }
        box.append(choices);
      }
      box.append(el("p", "fgst-shop__note", "Holiday includes the Santa hat and candy cane. Collect both to complete it for free."));
      const back = el("div", "fgst-row");
      back.append(this.button("Back to the map", () => this.setScene("map"), "fgst-button fgst-button--primary"));
      this.bar.append(summary, box, back);
      return;
    }
    row.append(
      el("span", "fgst-hint", "Choose a friend to try on clothes or play their theme."),
      this.button("Back to the map", () => this.setScene("map"), "fgst-button fgst-button--primary"),
    );
    this.bar.append(row);
  }

  renderDigBar(): void {
    const dig = this.dig;
    if (!dig) return;
    this.bar.append(this.button("Machine mining · Plan a shift", () => this.machineMining(), "fgst-button fgst-button--small fgst-button--splash"));
    const here = bossAtDepth(dig.depth);
    const next = nextBossDepth(dig.depth);
    const crab = nextCrabbyDepth(dig.depth);
    const boss = bossAtDepth(next);
    const guide = el("div", "fgst-mine-guide");
    guide.append(el("strong", "", `Depth ${dig.depth}${here ? " · " + here.name : ""}`),
      el("span", "", `Next boss · ${boss?.name} at ${next} (${plural(next - dig.depth, "floor")} down)`));
    if (here?.id === CRABBY.id) guide.append(el("span", "", "Watch for cracks! Crabby breaks dirt in two hits. Pump to interrupt."));
    if (here?.id === "flutterquartz") guide.append(el("span", "", "She flies over single blocks. Build two blocks thick or pump when she lands."));
    if (next !== crab) guide.append(el("span", "", `Crabby returns at ${crab} · ${plural(crab - dig.depth, "floor")} down`));
    if (this.world.meadow) {
      const m = this.world.meadow;
      const rewards = DESIGNS.filter(d => machineDepth(d.kind) === dig.depth).map(d => d.name);
      guide.append(el("span", "", `Mine open to depth ${m.depth} · ${mudCost(m, "mountain")} mud for the next floor`));
      if (rewards.length) guide.append(el("strong", "", "Spy trail after clearing · " + rewards.join(" + ")));
      guide.append(el("span", "", "Dirt you don’t place goes to the mud pit when you leave or finish a floor."));
      if (dig.phase === "play") guide.append(this.button("Send dirt to pit", () => {
        const amount = dig.dirt;
        this.bankDirt();
        this.toast(amount ? amount + " dirt sent to the pit. Piglets can roll it into mud." : "Dig first, then send any unused dirt.");
        this.canvas.focus({ preventScroll: true });
      }, "fgst-button fgst-button--small"));
    }
    guide.append(el("span", "", `Robot balloon press · 1 helium + 1 metal + 1 sparkle per balloon · stock: ${this.slice.helium} helium, ${plural(this.save.metal, "metal bit")}, ${plural(this.slice.sparkles, "sparkle")}, ${this.slice.dirt} dirt`));
    this.bar.append(guide);
    this.bar.append(el("p", "fgst-guide__text", this.save.deepest >= 1
      ? `✓ Mine cleared · ${this.roomSummary()}`
      : `Clear one floor to add ${WIN_ROOM} spots in every town.`));
    if (dig.phase !== "play") {
      const row = el("div", "fgst-row");
      if (dig.phase === "cleared") {
        if (this.world.meadow && dig.depth >= this.world.meadow.depth) {
          row.append(this.button("Pile mud to dig deeper", () => this.openMud(), "fgst-button fgst-button--primary"));
        } else row.append(this.button("Dig deeper", () => this.nextDigLevel(), "fgst-button fgst-button--primary"));
      } else {
        row.append(this.button("Try again", () => this.enterDig(dig.depth), "fgst-button fgst-button--primary"));
      }
      if (this.save.basket.length > 0) {
        row.append(this.button(`Tie balloons (${this.save.basket.length})`, () => this.setScene("balloons")));
      }
      row.append(this.button("Back to the map", () => this.setScene("map")));
      this.bar.append(row);
      return;
    }
    const top = el("div", "fgst-row");
    for (const [duo, label] of [[false, "Solo"], [true, "Two players"]] as const) {
      const active = duo === Boolean(dig.fairy);
      const mode = this.button(label, () => {
        setDuo(dig, duo);
        this.mineInput.reset();
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      }, `fgst-button fgst-button--small${active ? " fgst-tab--on" : ""}`);
      mode.setAttribute("aria-pressed", String(active));
      top.append(mode);
    }
    const picker = el("select", "fgst-button fgst-button--small");
    picker.setAttribute("aria-label", "Robot pilot");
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
    const miner = el("label", "fgst-chip", dig.fairy ? "P2 pilot" : "Pilot");
    miner.append(picker);
    const keys = el("p", "fgst-shop__note", dig.fairy
      ? "P1 Fairy · WASD to fly through tunnels, Space to pump. P2 Miner · Arrows to dig, / to place dirt behind you. Hearts are shared."
      : "Arrows or WASD to dig, Space to pump, / to place dirt behind you. Find garden friends to play as them.");
    const controls = el("div", "fgst-row");
    const pump = this.button("Pump!", () => {
      this.canvas.focus({ preventScroll: true });
      this.doPump();
    }, "fgst-pump");
    const dirt = this.button("Place dirt /", () => this.doMineAction("dirt"), "fgst-button fgst-button--small");
    if (dig.fairy) {
      const fairySide = el("div", "fgst-dig-side");
      const minerSide = el("div", "fgst-dig-side");
      pump.className = "fgst-button fgst-button--splash fgst-button--small";
      pump.textContent = "P1 · Pump!";
      dirt.textContent = "P2 · Place dirt";
      fairySide.append(this.minePad(true), pump);
      minerSide.append(this.minePad(false), dirt);
      controls.append(fairySide, minerSide);
    } else {
      const side = el("div", "fgst-dig-side");
      side.append(pump, dirt);
      controls.append(this.minePad(false), side);
    }
    this.bar.append(top, miner, keys, controls);
    const actions = el("div", "fgst-row");
    if (dig.miner?.id === "unicorn") {
      keys.textContent += " Use the period key (.) beside a rock to lift it or put it down in a free tunnel.";
      const rock = this.button(dig.carryingRock ? "Put rock down" : "Lift rock", () => this.doMineAction("rock"),
        "fgst-button fgst-button--buy fgst-button--small");
      rock.dataset.mineRock = "";
      actions.append(rock);
    }
    const full = this.save.emptyBalloons >= MAX_EMPTY_BALLOONS;
    const press = this.button(full ? "Balloon rack full" : "Press a balloon", () => {
      this.pressOneBalloon();
      this.canvas.focus({ preventScroll: true });
    }, `fgst-button fgst-button--small${!full && canPressBalloon(this.slice, this.save.metal) ? "" : " fgst-button--waiting"}`);
    press.dataset.pressBalloon = "";
    actions.append(press, this.button("Leave the mine", () => this.setScene("map"), "fgst-button fgst-button--small"));
    this.bar.append(actions);
  }

  minePad(fairy: boolean): HTMLDivElement {
    const pad = el("div", "fgst-pad");
    const arrows: [Dir, string][] = [
      ["up", "▲"], ["left", "◀"], ["right", "▶"], ["down", "▼"],
    ];
    for (const [dir, symbol] of arrows) {
      const key = el("button", `fgst-pad__key fgst-pad__key--${dir}`, symbol);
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
    if (this.closeDerby) return;
    const key = event.key.toLowerCase();
    if (this.quarryOpen) return;
    if (this.ride) {
      if (down && !event.repeat && ["escape", " ", "enter"].includes(key)) {
        event.preventDefault();
        this.finishRide();
      }
      return;
    }
    const direction: Record<string, Facing> = { w: "ne", d: "se", s: "sw", a: "nw" };
    const facing = ARROWS[event.key] ?? direction[key];
    if (!down && facing) {
      this.flyKeys.delete(facing);
      if (this.driveDir === facing) this.driveDir = null;
    }
    if (!this.root.isConnected || this.mixer?.open || this.atlasPanel) return;
    if (this.overlay) {
      // The cut scene and Credits sit over the game: only Escape reaches them.
      if (down && event.key === "Escape") {
        event.preventDefault();
        this.closeOverlay();
      }
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (down && !event.repeat) this.wakeAudio();
    if (this.fieldwork) {
      if (key !== "tab") event.preventDefault();
      if (down) this.fieldwork.key(key, event.repeat);
      return;
    }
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

    if (this.scene === "map" && this.planet && !this.drawer) {
      if (down && !event.repeat) {
        if (["ArrowLeft", "[", "ArrowRight", "]"].includes(event.key)) {
          event.preventDefault();
          this.camera.turn(["ArrowLeft", "["].includes(event.key) ? -1 : 1);
        } else if (["Escape", "0", "+", "="].includes(event.key)) this.viewPlanet(false);
        else if (event.key.toLowerCase() === "h") this.toggleFocus();
      }
      return;
    }
    if (this.scene === "map" && facing && !(this.selectedMachine() && this.driving === null && (key === "d" || key === "a"))) {
      event.preventDefault();
      if (this.driving !== null) {
        if (down) this.driveDir = facing;
        else if (this.driveDir === facing) this.driveDir = null;
        return;
      }
      if (!down) return;
      if (this.buildTool || this.forestTool) this.moveCursor(this.camera.mapFacing(facing));
      else {
        this.hoverPlace = null;
        if (!this.dock.hidden) this.destinationMenu(false);
        if (this.drawer) this.showDrawer(null);
        this.flyKeys.add(facing);
      }
      return;
    }
    if (!down) return;
    if (this.scene === "map" && key === "h" && !event.repeat) return this.toggleFocus();
    if (this.scene === "map" && !this.focusMode && !this.planet &&
        (key === "i" || (key === "escape" && this.inspect && !this.drawer && this.dock.hidden))) {
      if (this.root.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (!event.repeat) this.toggleInspector();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (this.gardenTool || this.dragonTool) this.showDrawer(null);
      else if (this.scene !== "map") this.setScene("map");
      else if (this.plan) this.setPlan(null);
      else if (this.focusMode) this.toggleFocus();
      else if (this.flight.target) this.flight.stop();
      else if (!this.dock.hidden) this.destinationMenu(false);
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
      else if (this.drawer) this.showDrawer(null);
      else if (this.selected) this.select(null);
      return;
    }
    if (event.repeat) return;
    if (this.scene === "map") {
      if (key === "[" || key === "]") {
        event.preventDefault();
        this.camera.turn(key === "[" ? -1 : 1);
        return;
      }
      if (["+", "=", "-", "0", "l"].includes(key)) {
        event.preventDefault();
        if (key === "l") this.camera.labels = !this.camera.labels;
        else if (key === "0") {
          this.musicFocus = null;
          this.watchingTruck = null;
          this.centerGarden();
        }
        else this.zoom(key === "-" ? -0.25 : 0.25);
        this.renderToolbar();
        return;
      }
      if (this.dragonTool && ["e", "enter", " ", "tab"].includes(key)) {
        event.preventDefault();
        if (this.dragonTool === "choose") this.dragonMenu();
        else if (key === "tab") this.suggestDrop();
        else if (this.gardenSpot) this.finishDragon(this.dragonTool, this.gardenSpot);
        return;
      }
      if (key === "e" && this.driving === null) {
        event.preventDefault();
        this.interactHere();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (this.driving !== null) this.driverUseTool();
        else if (this.tracePrint(this.cursor.x, this.cursor.y)) return;
        else if (!this.buildTool && !this.forestTool && this.nearby() && !this.selectedMachine()) this.interactHere();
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
      p: () => this.scene === "shop" ? this.setScene("map") : this.flyTo("shop"),
      b: () => this.scene === "book" ? this.setScene("map") : this.flyTo("book"),
      t: () => this.scene === "balloons" ? this.setScene("map") : this.flyTo("balloons"),
      m: () => this.flyTo("dig"),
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
      x: Math.max(MIN_TILE, Math.min(MAX_TILE, this.cursor.x + (step[0] ?? 0))),
      y: Math.max(MIN_TILE, Math.min(MAX_TILE, this.cursor.y + (step[1] ?? 0))),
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
    for (const offset of [16, 26, 8]) {
      const candidate = this.tileAt(sx, sy + offset * this.camera.zoom);
      if (!candidate || treeAt(this.world, candidate.x, candidate.y) !== 1) continue;
      const tree = this.camera.toScreen(this.screenOf(candidate.x, candidate.y));
      if (Math.abs(sx - tree.x) <= 13 * this.camera.zoom && tree.y - sy <= 35 * this.camera.zoom) return candidate;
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
    let pick: Walker | undefined;
    let front = -Infinity;
    const z = this.camera.zoom;
    for (const walker of this.world.walkers) {
      const p = this.camera.toScreen(this.screenOf(walker.x, walker.y));
      if (p.y >= front && Math.hypot(sx - p.x, sy - p.y + 10 * z) < 10 * z) {
        front = p.y;
        pick = walker;
      }
    }
    return pick;
  }

  handleTap(x: number, y: number, secondary: boolean): void {
    if (this.ride) return this.finishRide();
    if (this.dragonTool) return secondary ? this.showDrawer(null) : this.tapDragon(x, y);
    if (this.gardenTool) {
      if (secondary) return this.showDrawer(null);
      return this.finishGardenLand(this.tileAt(x, y));
    }
    if (this.scene === "game" && this.game) {
      if (secondary || this.gameResult) return;
      this.canvas.focus({ preventScroll: true });
      if (this.game.kind === "defense") tapDefense(this.game.state, x, y);
      else tapClaw(this.game.state, x, y);
      return;
    }
    if (this.scene === "boat") {
      if (!secondary) this.tapBoat(x, y);
      return;
    }
    if (this.scene !== "map") {
      this.tapWindow(x - OX, y);
      return;
    }
    this.canvas.focus({ preventScroll: true });
    if (this.fieldwork) return this.fieldwork.point({ x, y }, true, secondary);
    if (this.planet) {
      const hit = this.islands.find(i => Math.hypot(i.x - x, i.y - y) <= i.r);
      if (secondary) this.viewPlanet(false);
      else if (hit) this.visitIsland(hit.index);
      return;
    }
    if (secondary) {
      this.flight.stop();
      this.destinationMenu(false);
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
    if (this.buildTool || this.forestTool) {
      const tile = this.buildTool ? this.tileAt(x, y) : this.forestTileAt(x, y);
      if (tile) {
        this.cursor = tile;
        this.actOnTile(tile.x, tile.y);
      }
      return;
    }
    this.destinationMenu(false);
    if (this.canTracePrint()) {
      const tile = this.tileAt(x, y);
      // Pip's first print shares the mine doorstep with Peka. A tap on the
      // painted paw, its badge or its tile must only pay the blueprint piece.
      const target = spyHit(this.world, this.save.deepest, this.camera, { x, y }, this.camera.labels && !this.focusMode) ?? tile;
      if (target && this.tracePrint(target.x, target.y)) return;
      const pal = this.palAt(x, y);
      if (pal) return this.tapPal(pal);
      if (this.pekaAt(x, y)) {
        this.flight.fly(this.slice.friend, () => {});
        return this.setScene("peka");
      }
      if (tile && blanketAt(this.world, tile.x, tile.y)) return this.flyTo("farm");
      if (tile && !buildableZone(this.world, tile.x, tile.y)) {
        const region = regionIndex(tile.x, tile.y);
        if (region >= 0) return this.showAtlas("islands", region);
        return this.toast("Dark ocean cannot be filled. Build a crossing in the World atlas.");
      }
      if (tile && regionIndex(tile.x, tile.y) !== this.world.activeIsland) return this.visitIsland(regionIndex(tile.x, tile.y));
      if (tile && landing(tile.x, tile.y) >= 0) return this.guide();
      const place = this.placeAt(x, y);
      if (place) return this.visitPlace(place);
    }
    const walker = this.walkerAt(x, y);
    if (walker && this.driving === null) {
      const resident = this.residents.find((item) => item.id === walker.id);
      if (resident) {
        this.flight.fly(walker, () => {});
        this.musicFocus = { x: walker.x, y: walker.y };
        this.petResident(resident, walker);
        if (walker.project !== undefined) {
          this.toast("Building the " + PORTS[walker.project]!.vehicle.toLowerCase() + " crossing.");
        } else if (this.world.meadow?.haul?.worker === walker.id) {
          this.toast(this.world.meadow.haul.target === "mountain" ? "Delivering mud to the mine." : "Expanding the mud pit.");
        } else if (walker.hauling && walker.home === "mountain") {
          this.toast(this.world.paving.job?.loaded ? "Carrying road materials to the blueprint." : "Collecting road materials at the workshop.");
        } else if (walker.hauling) {
          const load = this.save.expansion.job;
          this.toast(load?.mud ? "Delivering mud from the shed to a field." : load?.loaded ? `${resident.kind.name} is delivering ${load.count} ${fillTerrain(load.site.terrain)} fill. Tap a blueprint to see the plan.`
            : `${resident.kind.name} is heading to the grinder. Tap a blueprint to see the plan.`);
        } else if (this.world.meadow && walker.home === "muddy") {
          const events: WorldEvent[] = [];
          if (tapMud(this.world, walker.id, events)) {
            this.handleWorldEvents(events);
            this.playEffect("till");
            this.refreshMeadow?.();
          } else this.toast(this.world.meadow.dirt ? "Tap when your friend reaches the mud!" : "The pit is empty. Bring dirt back from the mine.");
        }
        this.sayHello(resident);
        this.select({ type: "friend", id: resident.id });
        if (resident.kind.id === "unicorn") this.toast(this.world.rockCarrier === null
          ? "Strong little foal! Click a boulder to pick it up." : "Click empty dirt to put the rock down.");
        return;
      }
    }
    const tile = this.tileAt(x, y);
    if (!tile) {
      this.select(null);
      return;
    }
    this.cursor = tile;
    if (this.driving === null && !this.selectedMachine() && !machineAt(this.world, tile.x, tile.y)) {
      if (this.world.planned.has(indexOfTile(tile.x, tile.y)) || this.world.paving.plan.some(p => p.x === tile.x && p.y === tile.y)) {
        return this.flyTo(this.animalEra ? "mud" : "works", () => this.showAtlas("land"));
      }
      this.flight.fly(tile, () => {});
      const waiting = blueprintAt(this.slice, tile.x, tile.y);
      if (waiting && !this.plan) {
        this.toast(this.blueprintText(waiting.id), 5);
        return;
      }
      if (terrainAt(this.world, tile.x, tile.y) === "water" && !this.plan &&
          !(this.drawer === "panel" && this.mapTab === "mud") ) return;
    }
    this.actOnTile(tile.x, tile.y);
  }

  canTracePrint(): boolean {
    return !this.plan && !this.gardenTool && !this.dragonTool && !this.buildTool && !this.forestTool && this.driving === null && !this.selectedMachine();
  }

  tracePrint(x: number, y: number): boolean {
    if (!this.canTracePrint()) return false;
    const print = collectPrint(this.world, this.save.deepest, x, y);
    if (!print) return false;
    this.dirty = true;
    this.playEffect(print.complete ? "blueprint" : "part");
    this.burstAt({ x, y }, "sparkle", "#64caff", 7);
    this.toast(print.message, 4);
    this.renderBar();
    this.renderHud();
    return true;
  }

  // What clicking a tile (or pressing Enter on it) does.
  actOnTile(x: number, y: number): void {
    this.musicFocus = { x, y };
    if (this.plan && this.driving === null) return this.placePlan(this.plan, { x, y }, { x, y });
    if (this.driving === null && !this.selectedMachine() && buildingAt(this.slice, x, y)) return this.setScene("boat");
    if (this.tracePrint(x, y)) return;
    if (!buildableZone(this.world, x, y)) return this.toast("Use the World atlas to cross the dark ocean.");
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
      this.toast(this.world.rockCarrier === null ? "Rock set down!" : "Your Unicorn Foal lifted it! Click empty dirt to put it down.");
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
        this.toast(this.world.traffic.manual ? "No route in road reach. Extend the road or switch off road assist." : `The ${findDesign(picked.kind).name} can't get there. Machines drive on dirt, mud, roads and fields.`);
      }
      return;
    }
    const building = structureAt(this.world, x, y);
    if (building) {
      this.visitPlace(building);
      return;
    }
    if (this.world.meadow && terrainAt(this.world, x, y) === "water") return this.throwMud("field", { x, y });
    const clipped = terrainAt(this.world, x, y) === "grass";
    const before = this.world.spots.length;
    const result = handWork(this.world, x, y, this.trayRoom(), this.boosts());
    this.handleWorldEvents(result.events);
    if (clipped && result.result === "harvest") this.toast("+2 food! Harvest a fed plot beside raw dirt to grow grass again.");
    // Busy hands: a plot you clip yourself gives one more grass than a
    // friend's clip, so playing actively reaches each goal sooner.
    if (!clipped && result.result === "harvest") {
      this.world.picnic.food += 1;
      if (this.world.meadow) recordPeaches(this.world.meadow, 1);
    }
    switch (result.result) {
      case "till":
        this.playEffect("till");
        this.burstAt({ x, y }, "sparkle", "#c98b5a", 6, 4);
        break;
      case "plant":
        this.playEffect("plant");
        this.burstAt({ x, y }, "sparkle", "#5fc77e", 6, 4);
        this.showTipOnceDelayed("plant", "Planted by hand! Crops grow by themselves. A Sprinkle Spreader feeds them so they grow twice as fast and give more grass.");
        break;
      case "growing":
        this.toast(`This grass is ${Math.floor((plotAt(this.world, x, y)?.grow ?? 0) * 100)}% grown.`);
        break;
      case "full":
        this.toast("The gem tray is full. Turn the gem chute on to pour gems into the pool, or spend some in the Shop.");
        break;
      case "dig":
        this.playEffect("dig");
        this.burstAt({ x, y }, "drop", "#9a7048", 4, 4);
        if (this.world.meadow) this.toast("Work the pit for mud and supplies. Follow blue footprints for designs.");
        else if (this.world.spots.length === before) this.toast("Keep digging here for construction supplies.");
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

  chuteX(): number {
    const width = PIT_W * PIT_SCALE;
    return PIT_AT.x + (this.shot ? Math.max(22, Math.min(width - 22, this.shot.x * PIT_SCALE)) : width / 2);
  }

  tapColumn(x: number, y: number): void {
    if (this.save.autoDrop && Math.abs(x - this.chuteX()) < 24 && Math.abs(y - PIT_AT.y - 12) < 18) {
      this.forestTool = null;
      this.mapTab = "forestry";
      this.drawer = "panel";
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
            const where = `${REGION_NAMES[kind.home]} after making room in Story`;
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
      if (!machine.auto || !this.driverOf(machine)) return `${load} aboard · assign a driver or collect in Emerald Valley`;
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
        blue: "Bring Blue soil back from Pine Key first.",
        notFound: `The ${design.name} blueprint isn't whole yet.`,
        busy: "The printer is busy. One machine at a time!",
        max: `You have all the ${design.name}s you can use.`,
        noDwarfs: "Nobody is running the printer. Make room for a dwarf in Story.",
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
    this.burstAt(serviceSite(this.world, "workshop"), "sparkle", design.color, 10, 24);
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
      this.toast(driver ? `${driver.kind.name} hopped in the ${name}. It works on its own now.` : `The ${name} is on Auto. Make room for a ${REGION_NAMES[driverHome(machine.kind)]} driver.`, 4);
      if (!driver) this.queueTip("driver");
    } else {
      this.toast(`The ${name} waits for you now. Click a tile to send it, or press D to drive it.`);
    }
    this.renderBar();
  }

  startDwarf(): void {
    if (this.animalEra) return this.toast("Bring Blue soil home to start construction.");
    const dwarf = this.world.walkers.find(w => w.home === "mountain" && !w.site && !w.hauling);
    if (!dwarf) return this.toast("You need a free dwarf. Make room for one or wait for the wiring crew.");
    this.enterFieldwork({ dwarf: new DwarfBuilder(this.world, this.flight.pos), id: dwarf.id });
  }

  enterFieldwork(driver: ConstructorParameters<typeof Fieldwork>[3]): void {
    this.showDrawer(null);
    this.resetKeys();
    this.fieldwork = new Fieldwork(this.root, this.world, this.save, driver, {
      change: sound => { this.dirty = true; this.playEffect(sound); },
      finish: at => {
        this.fieldwork = undefined;
        delete this.root.dataset.cockpit;
        this.stopDriving(false);
        this.flight.pos = { x: at.x, y: at.y };
        this.camera.centerOn(this.screenOf(at.x, at.y));
        this.select(null);
        this.syncWalkers();
        this.persist();
        this.renderHud();
        this.renderBar();
        this.canvas.focus({ preventScroll: true });
      },
    });
    this.syncWalkers();
    this.resize();
    this.canvas.focus({ preventScroll: true });
  }

  startDriving(machine: Machine): void {
    const guided = this.mapTab === "terraform" && this.drawer === "panel";
    this.landTool = guided ? "extend" : null;
    this.landAdded = 0;
    if (guided) this.camera.centerOn(this.screenOf(machine.x, machine.y), Math.max(1.75, this.camera.zoom));
    this.camera.reveal(this.screenOf(machine.x, machine.y));
    this.dirty = true;
    this.flight.stop();
    this.flyKeys.clear();
    this.driving = machine.id;
    this.select({ type: "machine", id: machine.id });
    machine.auto = false;
    machine.path = machine.path.slice(0, 1);
    machine.job = null;
    this.syncWalkers();
    this.playEffect("drive");
    if (!guided && isExcavator(machine.kind)) return this.enterFieldwork({ machine });
    if (guided) this.toast("Add land is ready. Drive to a land blueprint on the water and click it.");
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
    if (machine) this.flight.pos = { x: machine.x, y: machine.y };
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
      this.toast(`Nothing for the ${design.name} to do here. It ${this.machineJob(design)}.`);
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
    if (this.fieldwork) return;
    if (this.driveDir && machine.path.length === 0) {
      const facing = this.camera.mapFacing(this.driveDir);
      if (!driveStep(this.world, machine, facing)) {
        if (this.noticeCooldown <= 0) {
          this.playEffect("blocked");
          if (this.world.traffic.manual) this.toast("Road assist is on. Follow the road or switch it off to leave its reach.");
          this.noticeCooldown = this.world.traffic.manual ? 2 : .6;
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
        case "mud":
          if (event.walker !== undefined) this.mudRolls.set(event.walker, this.time);
          this.dirty = true;
          break;
        case "splash": {
          this.burstAt(tile, "drop", "#ae6846", 6, 6);
          this.refreshMeadow?.();
          this.dirty = true;
          if (this.scene === "dig" && this.dig?.phase === "cleared" && tile.x === serviceSite(this.world, "mine").x && tile.y === serviceSite(this.world, "mine").y) this.renderBar();
          break;
        }
        case "trample":
          this.dirty = true;
          this.burstAt(tile, "drop", "#8f583d", 7, 6);
          if (event.machine === this.driving && this.noticeCooldown <= 0) {
            this.toast("Wheel tracks! This tilled plot is wild again.");
            this.noticeCooldown = 3;
          }
          break;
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
          if (event.food) hud = true;
          this.burstAt(tile, "sparkle", event.food ? "#70ea91" : gemColor(event.gems?.[0] ?? 0).fill, 8, 12);
          if (this.scene === "map") this.playEffect("harvest");
          break;
        case "clear":
          this.burstAt(tile, "confetti", "#ffffff", 10, 8);
          this.playEffect("clear");
          if (this.noticeCooldown <= 0) {
            this.toast(regionAt(event.x, event.y) === "emerald" ? "Pushed away! There's room for a new growing plot there now." : "Pushed away!");
            this.noticeCooldown = 4;
          }
          break;
        case "dig":
          if (event.metal) {
            this.save.metal += event.metal;
            recordMetal(this.slice, event.metal);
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
            this.toast(`The ${design.name} blueprint is whole! It ${this.machineJob(design)}. Print it at the workshop.`, 6);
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
            this.showTipOnceDelayed("piles", "The Grass Gobbler leaves piles. Click a pile or Collect piles to fill the pantry. A Dumpling Truck can do this on Auto.");
          }
          bar = true;
          break;
        case "metal":
          for (const level of event.gems ?? []) this.receive(level);
          this.addHelium(event.helium ?? 0);
          this.burstAt(tile, "sparkle", "#a7edff", 6);
          this.save.metal += event.metal ?? 0;
          recordMetal(this.slice, event.metal ?? 0);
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
    this.imports(dt);
    stepPicnic(this.world, this.residents.map(r => ({ id: r.id, kind: r.kind.id, spy: r.spy })), dt);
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
      this.burstAt(serviceSite(this.world, "pit"), "drop", "#7cc8ff", 6);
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
        this.toast("No gems in the tray yet. Send grass and dirt to the dwarfs.");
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
      const { x, y } = this.camera.toScreen(this.screenOf(serviceSite(this.world, "pit").x, serviceSite(this.world, "pit").y));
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
          const friends = unlocked.length > 0 ? ` New neighbors can move in: ${listNames(unlocked)}.` : "";
          // Each new gem color also makes a wish star.
          this.pit.wishStars += 1;
          if (show) this.burst(x, y, "confetti", "#ffffff", 24);
          this.toast(`Your first ${gemColor(event.level).name} gem! It made a wish star too.${friends}`, 6);
          this.queueTip("stars");
        }
      }
      if (earned > 0) {
        this.pit.wishStars += earned;
        if (show) this.burst(x, y, "confetti", "#ffffff", 30);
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
    this.toast(`That costs ${price} sparkle and your gems add up to ${this.sparkle()}. ${short} more to go. Feed the dwarfs grass and dirt to mine more gems.`, 4);
  }

  welcome(kind: CreatureKind): Resident {
    const spot = kind.home;
    const level = recruitLevelCap(this.save.tied[spot].length);
    // The arrival clock has just restarted the wait for the next guest.
    // Sesseo at ★5 waves newcomers in sooner.
    this.save.journey.wait = Math.max(0, this.save.journey.wait - welcomeSooner(this.save.pals));
    const isNew = !this.save.found.includes(kind.id);
    if (isNew) this.save.found.push(kind.id);
    // While Crabby Red Belly is free, now and then one of his spies sneaks in.
    // Nobody says so: the sunglasses are the only sign.
    const resident = this.makeResident(this.save.nextResidentId, kind.id, level, !isForestFriend(kind.id) && rollSpy(this.save.crabbyCaught));
    this.save.nextResidentId += 1;
    resident.happyFor = 2;
    this.residents.push(resident);
    this.syncWalkers();
    this.dirty = true;
    this.playEffect("recruit");
    const fresh = isNew ? ` New friend and jukebox theme unlocked! ${REGION_NAMES[kind.home]} friends ${this.ability(kind.home)}.` : "";
    this.toast(`${kind.name} moved to ${REGION_NAMES[spot]}!` +
      (isForestFriend(kind.id) ? " Open Story to play together." : fresh), 8);
    if (this.hasMergePair()) this.queueTip("merge");
    this.renderHud();
    this.renderBar();
    return resident;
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
    this.toast(`${this.abilityName(spot)} is rank ${this.save.ranks[spot]}! ${REGION_NAMES[spot]} friends work ${rankBoost(this.save.ranks[spot])} times as hard.`, 4);
    this.renderHud();
    this.renderBar();
  }

  buySpecial(spot: BalloonSpot): void {
    if (this.save.specials.includes(spot) || this.needStars(SPECIAL_COST)) return;
    this.pit.wishStars -= SPECIAL_COST;
    this.save.specials.push(spot);
    this.starChime();
    this.toast(`Unlocked ${this.special(spot).name}: ${this.special(spot).text}!`, 4);
    this.renderHud();
    this.renderBar();
  }

  buyClothingItem(kindId: string, itemId: string): void {
    const piece = findClothingItem(itemId);
    if (this.needStars(clothingPrice(this.save.clothes[kindId] ?? [], itemId))) return;
    const result = unlockClothingItem(this.save.clothes, kindId, itemId, this.pit.wishStars);
    if (!result.unlocked) return;
    this.save.clothes = result.owned;
    this.pit.wishStars = result.wishStars;
    this.save.wearing[kindId] = equipClothingItem(this.save.wearing[kindId] ?? {}, result.owned[kindId] ?? [], itemId);
    this.starChime();
    this.toast(`Every ${findCreatureKind(kindId).name} is wearing ${piece.name} now!`);
    this.renderHud();
    this.renderBar();
  }

  wearClothingItemFor(kindId: string, itemId: string): void {
    this.save.wearing[kindId] = equipClothingItem(this.save.wearing[kindId] ?? {}, this.save.clothes[kindId] ?? [], itemId);
    this.dirty = true;
    this.playEffect("wear");
    this.renderBar();
  }

  starChime(): void {
    this.dirty = true;
    this.playEffect("unlock");
  }

  paveRoad(route: Route): void {
    if (this.animalEra) return this.toast("Bring Blue soil home from Pine Key first.");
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
      const hint = boss.id === CRABBY.id ? (this.spies().length ? "His spies warned him. Keep pumping!" : "He breaks dirt in two hits!")
        : boss.id === "flutterquartz" ? "She can fly over one-block walls!" : "His shell takes extra pumps!";
      return `Depth ${depth} · ${boss.name}! ${hint}`;
    }
    return depth === 1
      ? "Into the mine under Dwarf Metal Mountain! Dig sparkles for balloon parts and metal for the printer, then pump a balloon around each critter."
      : `Depth ${depth}! Deeper tunnels, more critters.`;
  }

  bankDirt(): void {
    if (this.dig && sendDirt(this.dig, this.world.meadow)) this.dirty = true;
  }

  enterDig(depth = this.world.meadow ? Math.min(this.save.deepest + 1, this.world.meadow.depth) : 1): void {
    if (this.world.meadow && depth > this.world.meadow.depth) return this.openMud();
    if (this.save.emptyBalloons < LENT_BALLOONS) {
      this.save.emptyBalloons = LENT_BALLOONS;
      this.dirty = true;
    }
    this.bankDirt();
    this.dig = this.newDigRound(depth, this.maxHearts());
    this.toast(this.digArrivalText(depth), 4);
    this.setScene("dig");
    this.maybeCrabbyOrigin(depth);
  }

  nextDigLevel(): void {
    const previous = this.dig;
    const depth = (previous?.depth ?? 0) + 1;
    if (this.world.meadow && depth > this.world.meadow.depth) return this.openMud();
    this.mineInput.reset();
    this.bankDirt();
    this.dig = this.newDigRound(depth, Math.min(this.maxHearts(), (previous?.hearts ?? 3) + 1));
    this.toast(this.digArrivalText(depth), 4);
    this.renderBar();
    this.maybeCrabbyOrigin(depth);
  }

  // The first time Crabby Red Belly waits on a floor, Eli's animation shows how he got red.
  maybeCrabbyOrigin(depth: number): void {
    if (bossAtDepth(depth)?.id !== CRABBY.id || this.save.crabbyCaught || this.save.crabbyOriginSeen || !this.crabbyOrigin) return;
    this.save.crabbyOriginSeen = true;
    this.persist();
    this.openCrabbyOrigin();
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
        case "dig":
          // Every dug tile is dirt for Peka's stock at the mine door.
          this.slice.dirt += 1;
          this.dirty = true;
          this.playEffect("dig");
          break;
        case "crack":
          this.playEffect("rock");
          break;
        case "breakWall":
          this.playEffect("dig");
          break;
        case "flutter":
          this.playEffect("send");
          break;
        case "ore": {
          // Roku warms the ore: every third bit brings a spare, and dug
          // metal counts more toward Peka's boat pace.
          const extra = rokuOre(this.save.pals);
          this.save.metal += 1 + extra;
          recordMetal(this.slice, (1 + extra) * rokuPace(palLevel(this.save.pals, "roku")));
          if (extra) this.toast("Roku warmed the ore: +1 extra metal bit.", 2);
          this.dirty = true;
          this.playEffect("ore");
          break;
        }
        case "sparkle":
          this.slice.sparkles += 1;
          this.dirty = true;
          this.playEffect("sparkle");
          this.showTipOnce("sparkleBalloon");
          break;
        case "helium":
          this.slice.helium += 1;
          this.dirty = true;
          this.playEffect("inflated");
          this.showTipOnce("helium");
          break;
        case "noBalloon": {
          if (canPressBalloon(this.slice, this.save.metal)) {
            // The robot presses a fresh balloon from its stock, ready for the next pump.
            this.pressOneBalloon(false);
            break;
          }
          this.playEffect("empty");
          this.toast(`Out of balloons! A balloon is pressed from 1 helium, 1 metal and 1 sparkle. You still need ${listNames(balloonMissing(this.slice, this.save.metal))}: helium floats near the top, metal hides deep down.`, 5);
          break;
        }
        case "pump": {
          const target = dig.monsters.find((monster) => monster.id === dig.hoseTarget);
          const fill = target ? target.inflate / target.needed : 0.25;
          this.playEffect("pump", 300 + fill * 360);
          break;
        }
        case "inflated":
          this.save.emptyBalloons = Math.max(0, this.save.emptyBalloons - 1);
          this.dirty = true;
          this.playEffect("inflated");
          break;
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
          this.bankDirt();
          const first = this.save.deepest < 1;
          const designs = this.world.meadow ? DESIGNS.filter(d => machineDepth(d.kind) === dig.depth && !designFound(this.world, d.kind)) : [];
          this.save.deepest = Math.max(this.save.deepest, dig.depth);
          this.player.deepest = Math.max(this.player.deepest, dig.depth);
          this.dirty = true;
          const bonus = rokuClearBonus(palLevel(this.save.pals, "roku"));
          this.slice.sparkles += bonus.sparkles;
          this.slice.helium += bonus.helium;
          const parts = [bonus.sparkles ? plural(bonus.sparkles, "sparkle") : "", bonus.helium ? `${bonus.helium} helium` : ""].filter(Boolean);
          const roku = parts.length ? ` Roku adds ${listNames(parts)}.` : "";
          this.toast((first ? `First mine clear! ${this.roomSummary()}.`
            : "Every critter is floating in a balloon! Dig deeper, or tie your balloons.") + roku, 4);
          if (designs.length) {
            this.playEffect("blueprint");
            this.toast(spyHint(this.world, this.save.deepest), 7);
          }
          if (first || this.world.meadow) this.persist();
          this.renderBar();
          break;
        }
        case "over":
          this.bankDirt();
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
    const gem = this.save.pals.roku.met ? " He was hugging a warm, glowing gem: it's Roku's! Visit Roku by the mine door." : "";
    this.toast(`You caught ${CRABBY.name} in a balloon!${reveal}${gem} His balloon is a ★5 balloon to tie.`, 7);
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
      this.toast(`Tied a ★${item.level} ${name} balloon to ${REGION_NAMES[spot]}!${work} New neighbors arrive at level ${capAfter}.`, 5);
    } else {
      const toNext = capAfter < 3 ? 3 - (this.save.tied[spot].length % 3) : 0;
      const more = toNext > 0 ? ` ${toNext} more for level ${capAfter + 1} neighbors.` : "";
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
    const elapsed = Math.max(0, (now - this.lastFrame) / 1000);
    const dt = Math.min(0.05, elapsed);
    this.lastFrame = now;
    if (this.closeDerby) {
      this.frameId = requestAnimationFrame(next => this.frame(next));
      return;
    }
    if (!this.overlay) this.update(dt, Math.min(1, elapsed));
    if (!this.atlasPanel) {
      this.draw();
      if (this.zoomFrame) this.blendZoom();
    }
    this.frameId = requestAnimationFrame((next) => this.frame(next));
  }

  update(dt: number, elapsed = dt): void {
    if (this.save.sound && this.save.musicMode === "auto" && this.audio?.state === "running" && !document.hidden) {
      this.ambient.update(this.audio, this.musicBiome(), this.save.found);
    }
    this.refreshSong?.();
    if (this.mixer?.open || this.quarryOpen || this.root.querySelector("dialog[open]")) return;
    // Hold simulation like a modal while carrying. A walker or new delivery
    // mustn't step onto the star between preview and confirmation.
    if (this.dragonTool && this.dragonTool !== "choose") {
      this.time += dt;
      this.camera.update(dt);
      return;
    }
    if (!document.hidden && this.scene === "map" && !this.planet && this.world.activeIsland < 0) {
      // Physics caps dt for stability. Invitations use elapsed seconds so a
      // slow phone still gets the countdown shown in the journal.
      const before = Math.ceil(this.save.journey.wait);
      const guest = this.arrivals.step(this.save.journey, elapsed, () => this.nextNeighbor());
      if (guest) this.welcome(guest);
      else if (before !== Math.ceil(this.save.journey.wait)) {
        const timer = this.nextEl.querySelector(".auto-time");
        if (timer) timer.textContent = autoText(Math.ceil(this.save.journey.wait));
      }
    }
    this.time += dt;
    if (this.ride) {
      this.ride.elapsed += dt;
      if (this.ride.elapsed >= RIDE_SECONDS) this.finishRide();
    }
    this.fieldwork?.step(dt);
    for (const [id, start] of this.mudRolls) if (this.time - start > .76) this.mudRolls.delete(id);
    if (this.scene === "map") {
      if (!this.ride) this.stepFlight(dt);
      const up = this.camera.screenFacing("ne");
      this.camera.update(dt);
      if (this.mapTab === "terraform" && this.camera.screenFacing("ne") !== up) this.barTimer = 0;
    }
    this.noticeCooldown = Math.max(0, this.noticeCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove("fgst-toast--show");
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
    const early = this.animalEra;
    const wasReady = this.world.meadow?.peachReady;
    this.updateWorld(dt);
    this.updateSlice(dt);
    const best = this.save.bestGem;
    const delivery = this.save.expansion.job;
    const paving = this.world.paving.job;
    const opened = this.world.opened;
    const suit = this.save.atlas.routes[LAST_ISLAND]!.suitReady;
    const transport = ship(this.save, this.world, this.pit, dt, this.flyingGems.length);
    if (this.save.atlas.routes.some(r => r.build)) this.dirty = true;
    if (!suit && this.save.atlas.routes[LAST_ISLAND]!.suitReady) {
      this.dirty = true;
      this.toast("Your bunny suit is ready! Fly to the Gem pool and hop through the portal.", 6);
      this.renderBar();
    }
    if (opened !== this.world.opened && this.scene === "map" && !this.atlasPanel && !this.fieldwork && !this.driving) {
      const latest = ISLES.findIndex((_, i) => ((opened ^ this.world.opened) & (1 << i)) !== 0);
      if (latest === LAST_ISLAND) this.travelIsland(latest);
      else if (latest >= 0) this.toast(PORTS[latest]!.name + " is open. Visit from Planet and cut your first grass!", 6);
    }
    if (early && !this.animalEra) {
      this.dock.replaceChildren();
      this.dirty = true;
      this.renderBar();
      this.renderHud();
      // The first boat home brings a starter crate, so the next machines
      // come quickly. After that, metal comes from dirt dug in the mine.
      this.save.metal += STARTER_METAL;
      if (this.world.meadow) this.world.meadow.dirt += STARTER_DIRT;
      this.toast(`Blue soil arrived, with a crate of ${STARTER_METAL} metal and ${STARTER_DIRT} dirt! Print machines at the Workshop. Paint fields in Gem works.`, 7);
      this.starChime();
    } else if (!wasReady && this.world.meadow?.peachReady) {
      this.dirty = true;
      this.toast(PEACH_GOAL + " grass in a minute! Open Planet and sail to Pine Key for Blue soil.", 7);
      this.starChime();
    }
    if (this.save.expansion.job || delivery || this.world.paving.job || paving) this.dirty = true;
    if (transport.built) this.refreshMeadow?.();
    if (transport.paved && paving) this.burstAt(paving.site, "sparkle", "#fff1b2", 8, 8);
    if (delivery && transport.built) {
      this.burstAt(delivery.site, "drop", "#bb7645", 9, 7);
    }
    if ((transport.built || transport.paved) && !this.save.expansion.plan.length && !this.world.paving.plan.length) {
      this.toast("Last delivery! Your garden plan is complete.");
    }
    if (transport.delivered || transport.built || transport.paved || transport.arrivals) {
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
      this.refreshMeadow?.();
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
      if (!this.refreshMeadow && !this.atlasPanel && this.scene === "map" && this.drawer && this.drawer !== "menu" && !this.bar.contains(document.activeElement) &&
        (guideWaiting || !this.bar.querySelector(".fgst-shop:hover"))) this.renderBar();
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
    this.driveTiles = reachable(this.world, machine, 6, true);
    const room = this.trayRoom();
    const work: Pos[] = [];
    for (let y = MIN_TILE; y <= MAX_TILE; y += 1) {
      for (let x = MIN_TILE; x <= MAX_TILE; x += 1) {
        if (jobFor(this.world, machine, x, y, room)) work.push({ x, y });
      }
    }
    this.workTiles = work;
  }

  // ---------- drawing ----------

  // Blend a single snapshot over the live destination. Picking and simulation
  // switch immediately, even while the camera pulls back from Garden Isle.
  blendZoom(): void {
    const { start, image } = this.zoomFrame!;
    const t = (this.time - start) / .32;
    if (t >= 1 || this.scene !== "map") {
      this.zoomFrame = undefined;
      return;
    }
    const ctx = this.ctx;
    ctx.save();
    const k = 1 + (this.planet ? -.76 : 1.4) * (1 - (1 - t) ** 3);
    ctx.translate(390, 300);
    ctx.scale(k, k);
    ctx.translate(-390, -300);
    ctx.globalAlpha = (1 - t) ** 2;
    const v = this.viewport;
    ctx.drawImage(image, v.left, v.top, v.right - v.left, v.bottom - v.top);
    ctx.restore();
  }

  draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.scene === "map") {
      const { scale, x, y } = this.viewport;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
    } else ctx.clearRect(0, 0, W, H);
    if (this.scene === "game" && this.game) {
      ctx.save();
      if (this.game.kind === "defense") drawDefense(ctx, this.game.state, this.time);
      else drawClaw(ctx, this.game.state, this.time);
      ctx.restore();
      return;
    }
    if (this.ride) return drawRide(ctx, this.ride.index, this.ride.elapsed, this.ride.returning, this.viewport);
    if (this.fieldwork) return this.fieldwork.draw(ctx, this.time, this.viewport);
    if (this.planet) {
      this.islands = drawPlanet(ctx, this.world, this.save.atlas, this.time, this.camera.bearing, this.viewport);
    } else this.drawMap(ctx);
    if (this.scene === "map") {
      if (this.drawer === "pool") {
        const pool = this.poolView.getContext("2d")!;
        pool.setTransform(2, 0, 0, 2, -2 * (COLUMN_X - 4), 0);
        pool.clearRect(COLUMN_X - 4, 0, 212, H);
        this.drawColumn(pool);
      }
      if (this.planet) return;
      if (this.inspect && !this.focusMode) this.drawInspector();
      this.drawFlyingGems(ctx);
      this.drawParticles(ctx);
      return;
    }
    this.drawColumn(ctx);
    // Other screens open as a window over the map.
    ctx.fillStyle = "rgba(60, 40, 80, 0.45)";
    ctx.fillRect(0, 0, W, H);
    if (this.scene === "boat") {
      // The boat build is wide, so the plan and Peka's boat sit side by side.
      this.drawBoatScene(ctx);
      this.drawParticles(ctx);
      return;
    }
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
      case "peka":
        this.drawPekaScene(ctx);
        break;
      case "pal":
        this.drawPalScene(ctx);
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
    const end = this.camera.toScreen(this.screenOf(serviceSite(this.world, "pit").x, serviceSite(this.world, "pit").y));
    end.y -= 9 * this.camera.zoom;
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
    const frame = this.mapBounds();
    ctx.rect(frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top);
    ctx.clip();
    const camera = this.camera;
    ctx.translate(camera.dx, camera.dy);
    ctx.scale(camera.zoom, camera.zoom);
    drawGlobe(ctx, this.time);
    const left = (frame.left - camera.dx) / camera.zoom - 40;
    const top = (frame.top - camera.dy) / camera.zoom - 40;
    const right = (frame.right - camera.dx) / camera.zoom + 40;
    const bottom = (frame.bottom - camera.dy) / camera.zoom + 92;
    ctx.save();
    camera.rotateSurface(ctx);
    drawDarkOcean(ctx);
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

    const choosingShore = !!this.world.meadow && this.drawer === "panel" && this.mapTab === "mud";
    // Paint the surface before any tall objects so a neighboring cell
    // cannot clip a tree, driver or the far end of an inserter.
    const visible = [];
    for (const tile of GLOBE_TILES) {
      const p = camera.orient(tile.point);
      if (p.x < left || p.x > right || p.y < top || p.y > bottom) continue;
      const { x, y } = tile;
      if (terrainAt(this.world, x, y) === "water" && !this.landTool && (this.cursor.x !== x || this.cursor.y !== y)
        && !(choosingShore && shore(this.world, tile)) && this.plan !== "land" && this.gardenTool !== "shore" && !blueprintAt(this.slice, x, y)) continue;
      visible.push(tile);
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
    const drawTransitTile = prepareTransit(ctx, this.world, null, this.time, things, camera);
    for (const pile of this.world.piles) {
      const p = camera.orient(this.screenOf(pile.x, pile.y));
      things.push({ depth: p.y + 0.4, draw: () => drawGemStack(ctx, pile.gems, p.x + 9, p.y, this.time) });
    }
    const tool = this.buildTool;
    const preview = tool === "road" ? roadPath(this.world, this.roadStart ?? this.cursor, this.cursor)
      : tool === "gem" || tool === "freight" ? beltPath(this.world, tool, this.cursor.x, this.cursor.y) : null;
    const track = new Set(preview?.map(t => `${t.x},${t.y}`));
    const pigment = this.world.traffic.color;
    const roadColor = pigment < 0 ? "#519cf3" : gemColor(pigment).fill;
    const reach = tool === "road" ? roadReach(pigment) : 0;
    const showLanes = tool === "road" || (driven && this.world.traffic.manual);
    for (const machine of this.world.machines) {
      const p = camera.orient(this.screenOf(machine.x, machine.y));
      things.push({ depth: p.y + 0.6, draw: () => this.drawMachineOnMap(ctx, machine, p) });
    }
    for (const walker of this.world.walkers) {
      if (picnicGuest(this.world, walker.id)) continue;
      const p = camera.orient(this.screenOf(walker.x, walker.y));
      things.push({ depth: p.y + 0.7, draw: () => this.drawWalker(ctx, walker, p) });
    }
    const cart = cartSpot(this.world);
    if (cart) {
      const p = camera.orient(this.screenOf(cart.x, cart.y));
      things.push({ depth: p.y + 0.65, draw: () => drawCart(ctx, p, this.time, this.cartLoad()) });
    }
    const lifted = this.dragonTool && this.dragonTool !== "choose" ? this.dragonTool : null;
    for (const { x, y, point: p } of visible) {
      if (this.dragonTool) {
        if (lifted && this.dragonDrops.has(indexOfTile(x, y))) {
          tint(x, y, "#62eac090", "#ecfff0");
        } else if (!lifted && (structureAt(this.world, x, y) || buildingAt(this.slice, x, y))) {
          tint(x, y, "#ffc357b0", "#fff4c4");
        }
      }
      const terrain = terrainAt(this.world, x, y);
      const key = `${x},${y}`;
      if (this.gardenTool && gardenSite(this.world, this.slice, this.gardenTool, { x, y })) {
        const color = this.gardenTool === "blanket" ? "#ff74c7bc" : this.gardenTool === "shore" ? "#42c6f6af" : "#66eb8baf";
        tint(x, y, color, "#fff6db");
      }
      if (this.forestTool === "plant" && this.cursor.x === x && this.cursor.y === y && canPlantTree(this.world, x, y)) {
        tint(x, y, "rgba(28, 191, 104, .36)", "#c4ffda");
      }

      if (choosingShore && terrain === "water" && shore(this.world, { x, y })) {
        tint(x, y, "rgba(255, 224, 106, .36)", "#fff4b9");
      }
      this.tintPlan(x, y, tint);
      const index = indexOfTile(x, y);
      if (this.world.sculpt.has(index)) drawRelief(ctx, this.world, { x, y }, p);
      drawTransitTile(x, y, p);
      if (this.world.tracks.has(index)) drawTracks(ctx, this.world, { x, y }, p);
      if (showLanes && terrain !== "water") {
        if (reach && preview?.some(t => Math.abs(t.x - x) + Math.abs(t.y - y) <= reach &&
            (!roadAt(this.world, t.x, t.y) || canUpgradeRoad(this.world, t.x, t.y, pigment)))) {
          tint(x, y, roadColor + "47", roadColor + "80");
        } else if (inLane(this.world, x, y)) tint(x, y, "#78f9f639", "#a4f9f96a");
      }
      if (track.has(key)) tint(x, y, tool === "road" ? roadColor + "bf" : "rgba(81,156,243,.44)", "#d4efff");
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
      if (driven && this.landTool && this.canShape(driven, this.landTool, x, y)) {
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
      const building = terrain === "water" || (lifted?.site?.x === x && lifted.site.y === y) ? null : structureAt(this.world, x, y);
      if (building || terrain === "tree" || terrain === "boulder" || terrain === "bramble") {
        const growth = terrain === "tree" ? treeAt(this.world, x, y) ?? 1 : 0;
        if (growth === 1 && (this.forestTool === "cut" || this.forestTool === "truck")) {
          tint(x, y, "#f7d569", "#ffffe8");
        }
        const at = camera.orient(p);
        things.push({ depth: at.y, draw: () => {
          ctx.save();
          ctx.transform(0.72, 0, 0, 0.72, at.x * 0.28, at.y * 0.28);
          if (building) this.drawBuilding(ctx, building, at);
          else if (terrain === "tree") drawTree(ctx, at, this.time, x * 3 + y, growth);
          else if (terrain === "boulder") drawBoulder(ctx, at);
          else drawBramble(ctx, at, this.time);
          ctx.restore();
        } });
      }
    }
    drawPlans(ctx, this.world, this.save.expansion, this.time, this.focusMode || !camera.labels);
    ctx.restore();
    this.drawPlanThings(ctx, things);
    for (const spot of BALLOON_SPOTS) {
      const post = this.local(BALLOON_POSTS[spot]);
      const at = camera.orient(globePoint(post.x, post.y));
      things.push({ depth: at.y + 0.2, draw: () => this.drawBalloonPost(ctx, spot, at) });
    }
    for (const name of EXTRA_PLACES) {
      const tile = this.local(PLACES[name]);
      const p = camera.orient(globePoint(tile.x, tile.y));
      things.push({ depth: p.y + .15, draw: () => drawLandmark(ctx, name, p, this.time) });
    }
    // Depth depends on the orientation of the ground under each object.
    drawPicnics(ctx, this.world, this.time, p => camera.orient(this.screenOf(p.x, p.y)), kind => this.wearing(kind), this.save.journey.welcomeStyle);
    things.sort((a, b) => a.depth - b.depth);
    for (const thing of things) thing.draw();
    if (this.gardenTool && this.gardenSpot && gardenSite(this.world, this.slice, this.gardenTool, this.gardenSpot)) {
      const p = camera.orient(this.screenOf(this.gardenSpot.x, this.gardenSpot.y));
      ctx.save();
      star(ctx, p.x, p.y, 10 + Math.sin(this.time * 4));
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#68375d";
      ctx.stroke();
      ctx.fillStyle = "#ffdf41";
      ctx.fill();
      ctx.restore();
    }
    drawCrossings(ctx, this.world, this.save.atlas, this.time, camera, camera.labels && !this.focusMode);

    if (this.world.meadow) for (const { from, to, t } of this.world.meadow.flights) {
      drawMudArc(ctx, camera.orient(this.screenOf(from.x, from.y)), camera.orient(this.screenOf(to.x, to.y)), t);
    }

    // Town names and the hovering fairy stay upright at every bearing.
    if (camera.labels && !this.focusMode) for (const spot of BALLOON_SPOTS) {
      const at = this.local(TOWN_LABELS[spot]);
      const p = camera.orient(globePoint(at.x, at.y));
      const friends = this.townFriends(spot).length;
      this.label(ctx, `${REGION_NAMES[spot]} · ${friends}/${townCapacity(this.save, this.world, spot)}`, p.x, p.y - 30, 9);
    }
    if (this.scene === "map" && !driven) {
      const orient = (p: Pos) => camera.orient(globePoint(p.x, p.y));
      const fairy = this.flight;
      const nearby = this.nearby();
      const hover = this.hoverPlace ?? nearby;
      if (!this.focusMode && !this.buildTool && !this.forestTool && !this.selectedMachine()) {
        for (const name of PLACE_NAMES) {
          const at = this.placePosition(name);
          if (!at) continue;
          const p = orient(at);
          if (hover === name) {
            ctx.strokeStyle = "#fff8ad";
            ctx.lineWidth = 1.7;
            ellipse(ctx, p.x, p.y, 14, 7);
            ctx.stroke();
          } else if (camera.labels && camera.zoom >= 1.2) {
            ctx.fillStyle = "#fff6a0";
            star(ctx, p.x + 8, p.y - 21 + Math.sin(this.time * 3 + p.x) * 1.7, 3.2, 4, .45);
            ctx.fill();
          }
        }
      }
      drawFlyingFairy(ctx, orient(fairy.pos), this.time, fairy.facing, fairy.moving, fairy.trail.map(orient));
      const sparkle = this.save.atlas.routes[LAST_ISLAND]!;
      if (sparkle.suitReady || sparkle.unlocked && (!sparkle.trips || regionIndex(Math.round(fairy.pos.x), Math.round(fairy.pos.y)) === LAST_ISLAND)) {
        const p = orient(fairy.pos);
        for (const side of [-1, 1]) {
          ellipse(ctx, p.x + side * 3.2, p.y - 23 + Math.sin(this.time * 6), 2.7, 7, side * .22);
          ctx.fillStyle = "#fff7fa";
          ctx.fill();
          ctx.strokeStyle = "#a55793";
          ctx.lineWidth = .7;
          ctx.stroke();
          ellipse(ctx, p.x + side * 3.2, p.y - 23 + Math.sin(this.time * 6), 1.4, 5, side * .22);
          ctx.fillStyle = "#ff93be";
          ctx.fill();
        }
      }
      if (hover && !this.focusMode && camera.labels && !this.buildTool && !this.forestTool && !this.selectedMachine()) {
        const label = this.places.find(d => d.place === hover)?.label;
        const at = this.placePosition(hover);
        if (label && at) {
          const p = orient(at);
          this.label(ctx, (nearby === hover ? "E · " : "") + label, p.x, p.y - 47, 9);
        }
      }
      // Paint the active target above the fairy, residents and place labels.
      if (this.canTracePrint()) drawSpyTrail(ctx, this.world, this.save.deepest, this.time, camera, camera.labels && !this.focusMode);
      if (this.dragonTool || this.dragonFlame) this.drawDragon(ctx);
    }
    ctx.restore();
  }

  // ---------- blueprints, Peka and the boat (Sealed Trees) ----------

  setPlan(kind: PlanKind | null): void {
    this.plan = kind;
    this.planDrag = null;
    if (kind) {
      this.buildTool = null;
      this.roadStart = null;
      this.forestTool = null;
      this.mapTab = "plans";
      this.select(null);
      this.playEffect("blueprint");
      this.showTipOnceDelayed(
        "plan",
        kind === "land"
          ? "Blueprints! Drag across open water beside the garden to lay out new land. It only turns real when Peka or a machine brings the dirt."
          : "Click open ground to lay out a 2×2 boat slip. Peka brings it dirt and metal from the mine door.",
      );
      if (this.drawer !== "panel") this.showDrawer("panel");
    }
    this.renderBar();
  }

  placePlan(kind: PlanKind, from: Pos, to: Pos): void {
    const made = kind === "land" ? planBox(this.slice, this.world, from, to) : addBlueprint(this.slice, this.world, kind, to.x, to.y) ? 1 : 0;
    if (made === 0) {
      const check = canPlan(this.slice, this.world, kind, to.x, to.y);
      const why: Record<string, string> = {
        taken: "Something is planned or built there already.",
        notWater: "New land goes on open water around this island, not out on the dark ocean.",
        notGround: "A boat slip needs four tiles of open grass, mud, road or field, with no building on them.",
        full: "That's a lot of blueprints! Let some fill in first, or clear the waiting ones on Build plans.",
        edge: "That's past the edge of the world.",
      };
      this.toast(why[check] ?? "Nothing new to plan there.");
      this.playEffect("blocked");
      return;
    }
    this.dirty = true;
    this.playEffect("blueprint");
    const who = this.slice.friend.met ? "Peka will carry" : "Talk to Peka by the mine door and she'll carry";
    const what = kind === "land" ? `${plural(made, "land blueprint")} laid out.` : "Boat slip blueprint laid out.";
    const extra = kind === "land" ? " A machine with Add land can fill land blueprints too." : "";
    this.toast(`${what} ${who} the dirt${kind === "slip" ? " and metal" : ""} from the mine.${extra}`, 4);
    this.renderBar();
  }

  blueprintText(id: number): string {
    const plan = this.slice.blueprints.find((item) => item.id === id);
    if (!plan) return "";
    const left = needs(plan);
    const parts: string[] = [];
    if (left.dirt > 0) parts.push(`${left.dirt} dirt`);
    if (left.metal > 0) parts.push(plural(left.metal, "metal bit"));
    const reach = canReach(this.world, plan)
      ? ""
      : " Peka can't walk to it from the mine door yet: lay land next to it first, or fill it with a machine.";
    return `${PLAN_NAMES[plan.kind]} blueprint: waiting for ${listNames(parts)}.${reach}`;
  }

  renderPlan(list: HTMLElement): void {
    const stock = `In stock at the mine door: ${this.slice.dirt} dirt, ${plural(this.save.metal, "metal bit")}, ${this.slice.helium} helium, ${plural(this.slice.sparkles, "sparkle")}.`;
    list.append(el("p", "fgst-shop__note", stock));
    const friend = this.slice.friend;
    const haul = !friend.met
      ? "Nobody is carrying loads yet. Talk to Peka by the mine door, or fill land blueprints with a machine's Add land."
      : `Peka carries ${plural(carryRoom(friend), "load")} at a time from the mine door to the nearest blueprint. The robot mine brings up the dirt.`;
    list.append(el("p", "fgst-shop__note", haul));
    const tools = el("div", "fgst-row");
    for (const kind of PLAN_KINDS) {
      const on = this.plan === kind;
      const cost = PLAN_COST[kind];
      const price = [cost.dirt > 0 ? `${cost.dirt} dirt` : "", cost.metal > 0 ? `${cost.metal} metal` : ""].filter(Boolean).join(" + ");
      const size = PLAN_SIZE[kind] > 1 ? ` (${PLAN_SIZE[kind]}×${PLAN_SIZE[kind]})` : " (drag a box)";
      const node = this.button(`${PLAN_NAMES[kind]}${size}: ${price}`, () => this.setPlan(on ? null : kind), `fgst-button fgst-button--small${on ? " fgst-tab--on" : ""}`);
      node.setAttribute("aria-pressed", String(on));
      tools.append(node);
    }
    if (this.plan) tools.append(this.button("Put the blueprint away", () => this.setPlan(null), "fgst-button fgst-button--small"));
    list.append(tools);
    const waiting = this.slice.blueprints;
    if (waiting.length > 0) {
      const land = waiting.filter((plan) => plan.kind === "land").length;
      const slips = waiting.length - land;
      const counts = [land > 0 ? plural(land, "land blueprint") : "", slips > 0 ? plural(slips, "boat slip blueprint") : ""].filter(Boolean);
      const row = el("div", "fgst-row");
      row.append(
        el("span", "fgst-shop__note", `Waiting: ${listNames(counts)}.`),
        this.button("Clear the empty ones", () => {
          let cleared = 0;
          for (const plan of [...this.slice.blueprints]) {
            if (plan.dirt === 0 && plan.metal === 0 && removeBlueprint(this.slice, plan.id)) cleared += 1;
          }
          this.dirty = true;
          this.toast(cleared > 0 ? `Cleared ${plural(cleared, "blueprint")} that nothing had been brought to yet.` : "Every waiting blueprint has something brought to it already.");
          this.renderBar();
        }, "fgst-button fgst-button--small"),
      );
      list.append(row);
    }
  }

  updateSlice(dt: number): void {
    const events = stepSlice(this.slice, this.world, this.save, dt);
    const pals = this.save.pals;
    stepPals(pals, dt);
    // Danger's portal hops dirt (and later metal) to a blueprint.
    if (portalReady(pals, dt)) {
      const level = palLevel(pals, "danger");
      const hop = portalHop(this.slice, this.world, this.save, portalLoads(level), portalCarriesMetal(level));
      if (hop.length) {
        const home = this.palTile("danger");
        if (home) this.burstAt(home, "sparkle", "#c9a8ff", 6, 6);
        events.push(...hop);
      }
    }
    if (events.length > 0) this.handleSliceEvents(events);
  }

  handleSliceEvents(events: SliceEvent[]): void {
    for (const event of events) {
      const tile = event.x !== undefined && event.y !== undefined ? { x: event.x, y: event.y } : null;
      switch (event.kind) {
        case "delivered":
          if (tile) this.burstAt(tile, "drop", "#a57a4e", 4, 6);
          break;
        case "built":
          this.playEffect("ready");
          if (tile) this.burstAt(event.plan === "slip" ? { x: tile.x + 0.5, y: tile.y + 0.5 } : tile, "confetti", "#7cc8ff", 12, 8);
          if (event.plan === "slip") {
            this.toast("The boat slip is built! Click it, or use Boat slip by the mine, to see the boat's blueprint.", 5);
            this.dock.replaceChildren();
          } else {
            this.save.pals.landBuilt = true;
            this.showTipOnce("landBuilt");
          }
          this.barTimer = Math.min(this.barTimer, 0.2);
          break;
        case "stalled": {
          const left = boatPartsLeft(this.slice);
          const want = [left.metal > 0 ? "metal" : "", left.sparkles > 0 ? "sparkles" : ""].filter(Boolean);
          this.toast(`Peka stopped building the boat: she's out of ${listNames(want)}. Dig some up in the robot mine, and she'll carry on.`, 5);
          break;
        }
        case "sectionBuilt": {
          const section = BOAT_SECTIONS[this.slice.boat.section];
          this.playEffect("part");
          this.toast(`Peka finished the ${section?.name.toLowerCase() ?? "section"}! Open the boat slip and spot what she got silly.`, 5);
          break;
        }
        default:
          break;
      }
      this.dirty = true;
    }
    if (this.scene === "boat") this.barTimer = 0;
  }

  pekaSize(): number {
    return this.animalEra ? 6 : 5;
  }

  pekaAt(sx: number, sy: number): boolean {
    const friend = this.slice.friend;
    const p = this.camera.toScreen(this.screenOf(friend.x, friend.y));
    const z = this.camera.zoom;
    return Math.hypot(sx - p.x, sy - p.y + this.pekaSize() * 1.4 * z) < this.pekaSize() * 1.8 * z;
  }

  drawPekaOnMap(ctx: CanvasRenderingContext2D, p: ScreenPoint): void {
    const friend = this.slice.friend;
    const direction = this.camera.screenFacing(friend.facing);
    const facing: 1 | -1 = direction === "se" || direction === "ne" ? 1 : -1;
    const load = friend.carry.dirt > 0 ? "dirt" : friend.carry.metal > 0 ? "metal" : null;
    const bubble = !friend.met ? "?" : friend.wait <= 0 && friend.visits < MAX_VISITS ? "!" : null;
    const size = this.pekaSize();
    drawPeka(ctx, p.x, p.y - size * 1.5, size, this.time, facing, { load, bubble });
    if (this.camera.labels && !this.focusMode && !friend.met) this.label(ctx, "Peka", p.x, p.y - size * 4.6, 9);
  }

  // Blueprints and the boat slip painted on the ground, inside the turned surface.
  tintPlan(x: number, y: number, tint: (x: number, y: number, fill: string, stroke: string) => void): void {
    const built = buildingAt(this.slice, x, y);
    if (built) {
      tint(x, y, "rgba(185, 133, 82, .9)", "#7b5330");
      return;
    }
    const plan = blueprintAt(this.slice, x, y);
    if (plan) {
      const cost = PLAN_COST[plan.kind];
      const fill = (plan.dirt + plan.metal) / Math.max(1, cost.dirt + cost.metal);
      tint(x, y, "rgba(124, 200, 255, .42)", "#e8f6ff");
      if (fill > 0) tint(x, y, `rgba(165, 122, 78, ${(0.15 + fill * 0.6).toFixed(2)})`, "#e8f6ff");
      return;
    }
    if (this.scene !== "map" || !this.plan) return;
    if (this.plan === "land") {
      const drag = this.planDrag;
      const inBox = drag
        ? x >= Math.min(drag.from.x, drag.to.x) && x <= Math.max(drag.from.x, drag.to.x) && y >= Math.min(drag.from.y, drag.to.y) && y <= Math.max(drag.from.y, drag.to.y)
        : this.cursor.x === x && this.cursor.y === y;
      if (!inBox) return;
      const ok = canPlan(this.slice, this.world, "land", x, y) === "ok";
      tint(x, y, ok ? "rgba(124, 200, 255, .6)" : "rgba(255, 110, 110, .35)", ok ? "#ffffff" : "#ffd0d0");
      return;
    }
    const at = this.cursor;
    if (!footprint("slip", at.x, at.y).some((pos) => pos.x === x && pos.y === y)) return;
    const ok = canPlan(this.slice, this.world, "slip", at.x, at.y) === "ok";
    tint(x, y, ok ? "rgba(124, 200, 255, .6)" : "rgba(255, 110, 110, .4)", ok ? "#ffffff" : "#ffd0d0");
  }

  // The boat on its slip and Peka, as things that stand on the map.
  drawPlanThings(ctx: CanvasRenderingContext2D, things: { depth: number; draw: () => void }[]): void {
    const camera = this.camera;
    for (const building of this.slice.buildings) {
      if (this.dragonTool && this.dragonTool !== "choose" && this.dragonTool.kind === "slip" && this.dragonTool.id === building.id) continue;
      const boat = this.slice.boat;
      const at = camera.orient(this.screenOf(building.x + 0.5, building.y + 0.5));
      things.push({ depth: at.y + 0.5, draw: () => {
        ctx.save();
        ctx.transform(0.72, 0, 0, 0.72, at.x * 0.28, at.y * 0.28);
        drawSlip(ctx, at, this.time, boat.section, boat.phase === "done", false);
        ctx.restore();
      } });
    }
    const friend = this.slice.friend;
    const p = camera.orient(this.screenOf(friend.x, friend.y));
    things.push({ depth: p.y + 0.75, draw: () => this.drawPekaOnMap(ctx, p) });
    this.drawPalsOnMap(ctx, things);
  }

  // ---------- Peka's window ----------

  renderPekaBar(): void {
    const friend = this.slice.friend;
    const row = el("div", "fgst-row");
    if (!friend.met || (friend.wait <= 0 && friend.visits < MAX_VISITS)) {
      row.append(this.button(friend.met ? "New chapter · ★" + (friend.visits + 1) : "Talk with Peka", () => this.talkPeka(), "fgst-button fgst-button--primary"));
    }
    if (friend.met) row.append(this.button("Ask Peka for advice", () => this.askFriend("peka")));
    row.append(
      this.button("Build a skiff with Tinker", () => this.buildSkiff()),
      this.button("Build plans", () => this.flyTo("plans")),
      this.button("Back to the map", () => this.setScene("map")),
    );
    if (hasSlip(this.slice)) row.append(this.button("Boat slip", () => this.setScene("boat")));
    this.bar.append(row, el("p", "fgst-shop__note", "New chapters grow Peka’s Tinkerer skill. Ask for advice anytime."));
    if (friend.met && friend.wait > 0 && friend.visits < MAX_VISITS) this.barTimer = 1;
  }

  talkPeka(): void {
    const result = talkToFriend(this.slice);
    greet(this.save.journey, "peka");
    this.dirty = true;
    switch (result.kind) {
      case "met":
      case "grew": {
        const said = FRIEND_TIPS[result.level - 1];
        this.pekaLine = said?.story ?? "";
        this.pekaTip = said?.tip ?? "";
        this.playEffect("recruit");
        this.burst(OX + SW / 2, 150, "heart", "#ff6f9c", 10);
        this.toast(result.kind === "met" ? `You made a new friend! ${said?.gain ?? ""}` : `Peka's Tinkerer skill grew to ★${result.level}! ${said?.gain ?? ""}`, 5);
        break;
      }
      case "busy":
      case "max":
        this.playEffect("pet");
        return this.askFriend("peka");
    }
    this.renderBar();
  }

  wrapText(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, width: number, lineHeight: number, size = 12, weight = 600, color = "#5b3b78"): number {
    ctx.font = `${weight} ${size}px ui-rounded, system-ui, sans-serif`;
    const words = value.split(" ");
    let line = "";
    let at = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > width && line) {
        this.text(ctx, line, x, at, size, weight, color);
        line = word;
        at += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) this.text(ctx, line, x, at, size, weight, color);
    return at + lineHeight;
  }

  // A friend's window: who they are, their story so far, a tip, and what
  // they do for you now. Peka and the story friends share it.
  drawFriendCard(ctx: CanvasRenderingContext2D, card: {
    art: () => void;
    name: string;
    sub: string;
    level: number;
    line: string;
    tip: string;
    doesTitle: string;
    does: string[];
    none: string;
    next: string;
  }): void {
    const glow = ctx.createLinearGradient(0, 0, 0, SH);
    glow.addColorStop(0, "#fff4e2");
    glow.addColorStop(1, "#f2e6ff");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SW, SH);
    card.art();
    this.text(ctx, card.name, SW / 2, 196, 20, 800, "#5b3b78", "center");
    this.text(ctx, card.sub, SW / 2, 214, 12, 700, "#8a6fb0", "center");
    for (let i = 0; i < PAL_MAX; i += 1) {
      ctx.fillStyle = i < card.level ? "#ff6f9c" : "rgba(160, 130, 190, 0.3)";
      heart(ctx, SW / 2 - 48 + i * 24, 226, 9);
      ctx.fill();
    }
    // Measure the bubble first, so a long story still fits inside it.
    const lines = (value: string, size: number, weight: number): number => {
      ctx.font = `${weight} ${size}px ui-rounded, system-ui, sans-serif`;
      let count = 0;
      let line = "";
      for (const word of value.split(" ")) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > SW - 60 && line) {
          count += 1;
          line = word;
        } else line = test;
      }
      return count + (line ? 1 : 0);
    };
    const story = `“${card.line}”`;
    const tip = card.tip ? `Tip: ${card.tip}` : "";
    const height = 24 + lines(story, 13, 600) * 16 + (tip ? 8 + lines(tip, 11, 700) * 14 : 0);
    roundRect(ctx, 16, 248, SW - 32, height, 14);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    let y = this.wrapText(ctx, story, 30, 270, SW - 60, 16, 13, 600, "#4a3166");
    if (tip) this.wrapText(ctx, tip, 30, y + 6, SW - 60, 14, 11, 700, "#2f8a5a");
    y = 248 + height + 24;
    this.text(ctx, card.doesTitle, 18, y, 12, 800, "#5b3b78");
    y += 18;
    if (card.does.length === 0) y = this.wrapText(ctx, card.none, 18, y, SW - 36, 14, 11, 600, "#7a6496");
    for (const line of card.does) y = this.wrapText(ctx, `• ${line}`, 18, y, SW - 36, 14, 11, 600, "#7a6496");
    if (card.next) this.wrapText(ctx, card.next, 18, Math.min(y + 4, SH - 18), SW - 36, 14, 11, 700, "#2f8a5a");
  }

  drawPekaScene(ctx: CanvasRenderingContext2D): void {
    const friend = this.slice.friend;
    const level = tinkerLevel(friend);
    const line = this.pekaLine || (friend.met
      ? "Hi again! Tell me how the garden's going whenever I've got a moment."
      : "Oh! Hello. I'm Peka. I tinker with anything that has bolts, and I'd love to help build up your garden. Want to talk?");
    this.drawFriendCard(ctx, {
      art: () => drawPeka(ctx, SW / 2, 104, 42, this.time, 1, {}),
      name: FRIEND_NAME,
      sub: friend.met ? `Tinkerer ★${level} of ${MAX_VISITS}` : "Mouse tinkerer from the mine",
      level,
      line,
      tip: this.pekaLine ? this.pekaTip : "",
      doesTitle: "What Peka does now",
      does: FRIEND_TIPS.slice(0, level).map((said) => said.gain),
      none: "Nothing yet. Talk with her to become friends.",
      next: friend.met && friend.visits < MAX_VISITS
        ? friend.wait > 0 ? `Her next visit grows her skill in ${Math.ceil(friend.wait)}s.` : "She has something new to share!"
        : "",
    });
  }

  // ---------- story friends: Roku, Sesseo, the shadow monkeys and Danger ----------

  // A Sealed Forest friend who has moved in but hasn't had a first visit yet.
  forestHello(): { id: string; name: string } | undefined {
    const friend = this.residents.find((r) => isForestFriend(r.kind.id) && this.save.journey.memories[r.kind.id] === undefined);
    return friend ? { id: friend.kind.id, name: friend.kind.name } : undefined;
  }

  // Open the Sealed Forest visit for a friend who lives here.
  helloForest(id: string): void {
    const friend = this.residents.find((r) => r.kind.id === id);
    if (!friend) return this.storyGuide();
    if (this.scene !== "map") this.setScene("map");
    this.sayHello(friend, false, true);
  }

  guideFacts(): GuideFacts {
    return {
      deepest: this.save.deepest,
      slip: hasSlip(this.slice),
      tied: BALLOON_SPOTS.reduce((sum, spot) => sum + this.save.tied[spot].length, 0),
      newcomers: Math.max(0, this.save.nextResidentId - 4),
      dangerHome: this.residents.some((r) => r.kind.id === "danger"),
      forestHello: this.forestHello(),
      pekaMet: this.slice.friend.met,
      pekaLevel: tinkerLevel(this.slice.friend),
      pool: this.save.journey.pool,
      blueprints: this.slice.blueprints.length,
      boat: this.slice.boat.phase,
      crabbyCaught: this.save.crabbyCaught,
      machines: this.machineFacts(),
    };
  }

  // What the Next card needs to lead the way to machines.
  machineFacts(): MachineFacts {
    const meadow = this.world.meadow;
    const pine = this.save.atlas.routes[0];
    const clue = spyClue(this.world, this.save.deepest);
    const dwarfs = this.crew().dwarfs;
    const unbuilt = DESIGNS.filter(d => !this.world.machines.some(m => m.kind === d.kind));
    const ready = unbuilt.find(d => canPrint(this.world, d.kind, this.save.metal, dwarfs) === "ok");
    const short = unbuilt.find(d => canPrint(this.world, d.kind, this.save.metal, dwarfs) === "metal");
    return {
      needBlue: this.animalEra,
      grass: meadow ? peachRate(meadow) : 0,
      goal: PEACH_GOAL,
      grassReady: !!meadow?.peachReady,
      boatUnderway: !!pine && (!!pine.build || pine.unlocked || pine.trips > 0),
      ...(clue ? { footprint: { name: clue.design.kind === "tiller" ? "Tumble Tiller and Logging Truck" : clue.design.name, step: clue.step, total: clue.total, first: clue.design.kind === "tiller" } } : {}),
      ...(ready && !this.world.printing ? { printable: { kind: ready.kind, name: ready.name } } : {}),
      ...(short ? { needMetal: { name: short.name, metal: printCost(this.world, short.kind), have: this.save.metal } } : {}),
      dirt: meadow?.dirt ?? 0,
      owned: this.world.machines.length,
      chuteOn: this.save.autoDrop,
      trayGems: this.totalGemsToPlace(),
    };
  }

  maxHearts(): number {
    return 3 + sesseoHearts(palLevel(this.save.pals, "sesseo"));
  }

  // The walkable tiles around some spots, leaving out a few, and never on
  // a building, town square or balloon post.
  besideTiles(spots: Pos[], avoid: Pos[]): Pos[] {
    const landmarks = [...Object.values(TOWN_SQUARES), ...Object.values(BALLOON_POSTS)];
    const taken = (pos: Pos): boolean => [...spots, ...avoid, ...landmarks].some((p) => p.x === pos.x && p.y === pos.y);
    const result: Pos[] = [];
    for (const spot of spots) {
      for (const pos of neighbors(spot.x, spot.y)) {
        if (taken(pos) || result.some((p) => p.x === pos.x && p.y === pos.y)) continue;
        if (walkerCanEnter(this.world, pos.x, pos.y)) result.push(pos);
      }
    }
    return result;
  }

  // Where the shadow monkeys can hide, with a few words for each.
  monkeySpots(): { tile: Pos; words: string }[] {
    const places: { at: Pos; words: string }[] = [
      { at: serviceSite(this.world, "mine"), words: "near the mine" },
      { at: TOWN_SQUARES.friends, words: "near the friends' square" },
      { at: TOWN_SQUARES.music, words: "near the music square" },
      { at: BALLOON_POSTS.emerald, words: "near Emerald Valley's balloon post" },
      { at: BALLOON_POSTS.muddy, words: "near Muddy Meadows' balloon post" },
      { at: BALLOON_POSTS.mountain, words: "near Dwarf Metal Mountain's balloon post" },
    ];
    const depot = depotTile(this.world);
    const roku = this.besideTiles([serviceSite(this.world, "mine")], [depot])[0];
    const avoid = roku ? [depot, roku] : [depot];
    const spots: { tile: Pos; words: string }[] = [];
    for (const place of places) {
      const tile = this.besideTiles([place.at], avoid)[0];
      if (tile) spots.push({ tile, words: place.words });
    }
    return spots;
  }

  palTile(id: PalId): Pos | null {
    const depot = depotTile(this.world);
    switch (id) {
      case "roku":
        return this.besideTiles([serviceSite(this.world, "mine")], [depot])[0] ?? null;
      case "sesseo": {
        const slip = this.slice.buildings[0];
        return slip ? this.besideTiles(footprint("slip", slip.x, slip.y), [depot])[0] ?? null : null;
      }
      // Danger walks about with the other residents, so the story opens in place.
      case "danger": return null;
      case "monkeys": {
        const spots = this.monkeySpots();
        return spots[this.save.pals.monkeys.spot % Math.max(1, spots.length)]?.tile ?? null;
      }
    }
  }

  // Friends who stand on the map now. The monkeys only show while they hide.
  palsOnMap(): { id: PalId; tile: Pos }[] {
    const facts = this.guideFacts();
    const result: { id: PalId; tile: Pos }[] = [];
    for (const id of PAL_IDS) {
      if (!palArrived(id, facts, this.save.pals)) continue;
      if (id === "monkeys" && !monkeysHiding(this.save.pals, facts)) continue;
      // Danger already lives on the map as a resident, so don't draw a second one.
      if (id === "danger") continue;
      const tile = this.palTile(id);
      if (tile) result.push({ id, tile });
    }
    return result;
  }

  palAt(sx: number, sy: number): PalId | null {
    const z = this.camera.zoom;
    const size = this.pekaSize();
    for (const { id, tile } of this.palsOnMap()) {
      const p = this.camera.toScreen(this.screenOf(tile.x, tile.y));
      if (Math.hypot(sx - p.x, sy - p.y + size * 1.4 * z) < size * 1.9 * z) return id;
    }
    return null;
  }

  drawPalsOnMap(ctx: CanvasRenderingContext2D, things: { depth: number; draw: () => void }[]): void {
    const size = this.pekaSize();
    for (const { id, tile } of this.palsOnMap()) {
      const p = this.camera.orient(this.screenOf(tile.x, tile.y));
      const pal = this.save.pals[id];
      const bubble = id === "monkeys" ? null : !pal.met ? "?" : pal.wait <= 0 && pal.visits < PAL_MAX ? "!" : null;
      const facing: 1 | -1 = tile.x + tile.y > 14 ? -1 : 1;
      things.push({ depth: p.y + 0.74, draw: () => {
        drawPal(ctx, id, p.x, p.y - size * 1.5, size, this.time, facing, { bubble, hiding: id === "monkeys" });
        if (this.camera.labels && !this.focusMode && !pal.met && id !== "monkeys") this.label(ctx, PALS[id].name, p.x, p.y - size * 4.6, 9);
      } });
    }
  }

  tapPal(id: PalId): void {
    if (id === "monkeys") return this.findMonkeys();
    const tile = this.palTile(id);
    if (tile) this.flight.fly(tile, () => {});
    this.openPal(id);
  }

  openPal(id: PalId): void {
    this.palId = id;
    this.palLine = "";
    this.palTip = "";
    this.setScene("pal");
    if (this.save.pals[id].met) this.askFriend(id);
  }

  // Finding the hiding monkeys is how you visit them.
  findMonkeys(): void {
    const pals = this.save.pals;
    const result = visitPal(pals, "monkeys", this.guideFacts());
    if (result.kind === "away" || result.kind === "busy") return;
    greet(this.save.journey, "monkeys");
    if (result.kind === "max") pals.monkeys.wait = PAL_VISIT_SECONDS;
    const level = palLevel(pals, "monkeys");
    const reward = monkeyReward(level);
    this.slice.sparkles += reward.sparkles;
    this.slice.helium += reward.helium;
    this.save.metal += reward.metal;
    if (reward.sooner) this.save.journey.wait = Math.max(0, this.save.journey.wait - reward.sooner);
    const spot = this.palTile("monkeys");
    hideMonkeys(pals, this.monkeySpots().length);
    this.dirty = true;
    if (spot) this.burstAt(spot, "confetti", "#b48cff", 14, 8);
    this.playEffect(result.kind === "max" ? "pet" : "recruit");
    const said = PALS.monkeys.levels[level - 1];
    this.palId = "monkeys";
    this.palLine = result.kind === "max" ? "You found us! Let’s look at your garden from the treetops." : said?.story ?? "";
    this.palTip = said?.tip ?? "";
    const gifts = [
      reward.sparkles ? plural(reward.sparkles, "sparkle") : "",
      reward.helium ? `${reward.helium} helium` : "",
      reward.metal ? plural(reward.metal, "metal bit") : "",
    ].filter(Boolean);
    const gift = gifts.length ? ` They gave you ${listNames(gifts)}${reward.sooner ? ", and they'll tell the next neighbor to hurry" : ""}.` : "";
    const grew = result.kind === "met" ? "You found the shadow monkeys!" : result.kind === "grew" ? `Found them! Their Seeker skill grew to ★${level}.` : "Found them again!";
    this.toast(`${grew}${gift} They'll hide again in a minute.`, 6);
    this.setScene("pal");
    if (result.kind === "max") this.askFriend("monkeys");
  }

  talkPal(id: PalId): void {
    const info = PALS[id];
    const result = visitPal(this.save.pals, id, this.guideFacts());
    if (result.kind !== "away") greet(this.save.journey, id);
    this.dirty = true;
    switch (result.kind) {
      case "met":
      case "grew": {
        const said = info.levels[result.level - 1];
        this.palLine = said?.story ?? "";
        this.palTip = said?.tip ?? "";
        this.playEffect("recruit");
        this.burst(OX + SW / 2, 120, "heart", "#ff6f9c", 10);
        this.toast(result.kind === "met" ? `${info.name} is your friend now! ${said?.gain ?? ""}` : `${info.name}'s ${info.skill} skill grew to ★${result.level}! ${said?.gain ?? ""}`, 6);
        break;
      }
      case "busy":
      case "max":
        this.playEffect("pet");
        return this.askFriend(id);
      case "away":
        this.toast(info.arrives, 5);
        break;
    }
    this.hudTimer = Math.min(this.hudTimer, 0.2);
    this.renderBar();
  }

  renderPalBar(): void {
    const id = this.palId;
    const info = PALS[id];
    const pal = this.save.pals[id];
    const row = el("div", "fgst-row");
    if (!palArrived(id, this.guideFacts(), this.save.pals)) {
      row.append(this.button("Back to the map", () => this.setScene("map")));
      this.bar.append(row, el("p", "fgst-shop__note", `${id === "monkeys" ? "The shadow monkeys aren't" : `${info.name} isn't`} here yet. ${info.arrives}`));
      return;
    }
    if (id !== "monkeys" && (!pal.met || (pal.wait <= 0 && pal.visits < PAL_MAX))) {
      row.append(this.button(pal.met ? "New chapter · ★" + (pal.visits + 1) : info.meet, () => this.talkPal(id), "fgst-button fgst-button--primary"));
    }
    if (pal.met) row.append(this.button("Ask for advice", () => this.askFriend(id)));
    if (id === "roku") row.append(this.button("Dig in the mine", () => this.enterDig()));
    if (id === "sesseo") row.append(this.button("Boat slip", () => this.setScene("boat")));
    if (id === "danger") row.append(this.button("Build plans", () => this.flyTo("plans")));
    row.append(this.button("Back to the map", () => this.setScene("map")));
    const how = id === "monkeys"
      ? pal.wait > 0
        ? `They'll hide again in ${Math.ceil(pal.wait)}s. Then look for two glowing yellow eyes somewhere on the island and click them.`
        : "They're hiding somewhere on the island. Look for two glowing yellow eyes and click them."
      : `New chapters grow ${info.name}’s ${info.skill} skill. Ask for advice anytime.`;
    this.bar.append(row, el("p", "fgst-shop__note", `${id === "monkeys" ? "Why the shadow monkeys care" : `Why ${info.name} cares`}: ${info.cares}`), el("p", "fgst-shop__note", how));
    if (pal.met && pal.wait > 0) this.barTimer = 1;
  }

  drawPalScene(ctx: CanvasRenderingContext2D): void {
    const id = this.palId;
    const info = PALS[id];
    const pal = this.save.pals[id];
    const level = palLevel(this.save.pals, id);
    const line = this.palLine || (pal.met
      ? id === "roku" && this.save.crabbyCaught ? ROKU_GEM_HOME : `Hello again! ${info.cares}`
      : info.hello);
    const next = !pal.met || pal.visits >= PAL_MAX ? ""
      : id === "monkeys"
        ? pal.wait > 0 ? `They hide again in ${Math.ceil(pal.wait)}s. Find them to grow their skill.` : "They're hiding! Find them on the island."
        : pal.wait > 0 ? `The next visit grows the skill in ${Math.ceil(pal.wait)}s.` : `${info.name} has something new to share!`;
    this.drawFriendCard(ctx, {
      art: () => drawPal(ctx, id, SW / 2, 104, 42, this.time, 1, { hiding: false }),
      name: info.name,
      sub: pal.met ? `${info.skill} ★${level} of ${PAL_MAX}` : info.kind,
      level,
      line,
      tip: this.palLine ? this.palTip : "",
      doesTitle: id === "monkeys" ? "What the shadow monkeys do now" : `What ${info.name} does now`,
      does: info.levels.slice(0, level).map((said) => said.gain),
      none: id === "monkeys" ? "Nothing yet. Find them while they hide to become friends." : `Nothing yet. ${info.meet} to become friends.`,
      next,
    });
  }

  // ---------- what to do next ----------

  currentStep(): Step {
    const step = nextStep(this.guideFacts(), this.save.pals);
    if (step.id === "monkeys") {
      const spot = this.monkeySpots()[this.save.pals.monkeys.spot % Math.max(1, this.monkeySpots().length)];
      if (spot) return { ...step, title: `Find the shadow monkeys hiding ${spot.words}` };
    }
    return step;
  }

  // The move-in card always owns room and invitations. Adventures can
  // continue independently, including after an imported garden is full.
  adventureButton(dialog?: HTMLDialogElement) {
    const j = this.save.journey;
    const hello = this.forestHello();
    const stage = picnicStage(j);
    const step = this.currentStep();
    let title = step.title;
    let act = () => this.doStep(step);
    if (hello) {
      title = hello.id === "leafy" ? "Ride with Leafy" : hello.id === "odney" ? "Cook with Odney" : "Feed Danger’s door";
      const id = hello.id;
      act = () => this.helloForest(id);
    } else if (stage === "plan" || stage === "supper") {
      title = stage === "plan" ? "The empty place · Meet at the blanket" : "Share supper with " + findCreatureKind(j.picnicGuest!).name;
      act = () => this.supper();
    } else if (step.action === "room" || step.action === "explore") return;
    const b = this.button(title + "  ›", () => {
      dialog?.close();
      dialog?.remove();
      act();
    }, "adventure");
    b.title = !hello && stage !== "plan" && stage !== "supper" ? step.why : "Play this chapter";
    return b;
  }

  renderNext(): void {
    const node = this.nextEl;
    node.hidden = this.scene !== "map" || this.planet || this.focusMode;
    if (node.hidden) return;
    const plan = this.movePlan();
    const adventure = this.adventureButton();
    // Don't replace a focused button when only the countdown has changed.
    const key = [plan.visitor?.id, plan.action, plan.count, plan.plots, plan.seats, this.world.activeIsland,
      this.moreRoom(), adventure?.textContent].join("|");
    if (node.dataset.key !== key) {
      node.dataset.key = key;
      node.replaceChildren(this.visitorCard(plan));
      if (adventure) node.append(adventure);
    }
    const timer = node.querySelector(".auto-time");
    if (timer) timer.textContent = autoText(Math.ceil(this.save.journey.wait));
  }

  doStep(step: Step): void {
    switch (step.action) {
      case "peka": return this.flyTo("peka");
      case "pool": return this.discoverPool();
      case "room": return this.storyGuide();
      case "dig": return this.flyTo("dig");
      case "plans": return this.flyTo("plans");
      case "balloons": return this.flyTo("balloons");
      case "boat": return this.flyTo(hasSlip(this.slice) ? "boat" : "plans");
      case "explore": return this.setScene("map");
      case "forest": return this.helloForest(step.id.replace(/^forest-/, ""));
      case "chute":
        if (!this.save.autoDrop) this.toggleChute();
        return this.flyTo("pool");
      case "spy": {
        const clue = spyClue(this.world, this.save.deepest);
        if (this.scene !== "map") this.setScene("map");
        if (this.planet) this.viewPlanet(false);
        if (clue) this.flight.fly(clue, () => {});
        this.toast(spyHint(this.world, this.save.deepest), 6);
        return;
      }
      case "grass": {
        if (this.scene !== "map") this.setScene("map");
        if (this.planet) this.viewPlanet(false);
        const ripe = [...this.world.plots.values()].find(p => p.stage === "ripe");
        if (ripe) this.flight.fly(ripe, () => {});
        this.toast("Click ripe grass plots and wild grass to clip them. Your own clip on a plot gives one extra grass.", 6);
        return;
      }
      case "pine": return this.visitIsland(0);
      case "print": {
        const kind = step.id.replace(/^print-/, "") as MachineKind;
        this.flyTo("workshop");
        return this.printMachine(kind);
      }
      case "monkeys": {
        const pal = this.save.pals.monkeys;
        if (pal.met && !monkeysHiding(this.save.pals, this.guideFacts())) return this.openPal("monkeys");
        const spot = this.monkeySpots()[pal.spot % Math.max(1, this.monkeySpots().length)];
        if (!spot) return;
        if (this.scene !== "map") this.setScene("map");
        this.flight.fly(spot.tile, () => {});
        this.toast(`They're giggling ${spot.words}. Look for two glowing yellow eyes and click them!`, 6);
        return;
      }
      default: {
        const id = step.action;
        // Danger's portal story starts after the Sealed Forest hello.
        if (id === "danger" && !this.save.pals.danger.met && this.save.journey.memories.danger === undefined) return this.helloForest("danger");
        const tile = this.palTile(id);
        if (this.scene !== "map") this.setScene("map");
        if (this.planet) this.viewPlanet(false);
        if (!tile) return this.openPal(id);
        this.flight.fly(tile, () => this.openPal(id));
      }
    }
  }

  discoverPool(): void {
    const j = this.save.journey;
    openPoolQuest(this.root, () => {
      j.pool = true;
      this.persist();
      this.showDrawer("pool");
      this.toast("Choose a gem in the tray, then tap the water to drop it.", 7);
    }, () => this.storyGuide());
  }

  // Say once a session when someone new turns up.
  noticePals(): void {
    const facts = this.guideFacts();
    for (const id of PAL_IDS) {
      const pal = this.save.pals[id];
      if (pal.met || this.palNoticed.has(id) || !palArrived(id, facts, this.save.pals)) continue;
      this.palNoticed.add(id);
      if (this.scene !== "map" && this.scene !== "dig") continue;
      const info = PALS[id];
      this.playEffect("milestone");
      this.toast(id === "monkeys"
        ? "Someone is giggling on the island! Look for two glowing yellow eyes: the shadow monkeys want to play hide-and-seek."
        : `Someone new is here: ${info.name}, ${info.kind.toLowerCase()}. Find them ${info.where.toLowerCase()}.`, 7);
      return;
    }
  }

  // ---------- the boat slip ----------

  boatPanels(): { left: ScreenPoint; right: ScreenPoint; scale: number } {
    return { left: { x: 56, y: 146 }, right: { x: 520, y: 146 }, scale: 1.12 };
  }

  canStartText(): string {
    switch (canStartBoat(this.slice)) {
      case "noSlip":
        return "Build a boat slip first: lay out its blueprint on Build plans, by the mine.";
      case "notMet":
        return "Peka is the one who can build it. Go and talk with her.";
      case "notTinkerer":
        return `Peka needs to be a Tinkerer (★3) to build a boat. She's ★${tinkerLevel(this.slice.friend)}: visit her more.`;
      case "slowMetal":
        return `Metal needs to come in at ${METAL_MILESTONE} a minute or more, so the build doesn't stall. It's ${metalRate(this.slice).toFixed(1)} now: dig in the robot mine or let machines mine metal.`;
      case "ok":
        return "Everything is ready. Peka can start building!";
      default:
        return "";
    }
  }

  renderBoatBar(): void {
    const boat = this.slice.boat;
    const row = el("div", "fgst-row");
    if (boat.phase === "idle") {
      const ok = canStartBoat(this.slice) === "ok";
      row.append(this.button("Ask Peka to start the boat", () => this.startBoatBuild(), `fgst-button fgst-button--primary${ok ? "" : " fgst-button--waiting"}`));
    }
    if (boat.phase === "inspect" && this.save.pals.sesseo.met) {
      const hints = this.boatHintsLeft();
      row.append(this.button(hints > 0 ? `Ask Sesseo for a hint (${hints})` : "Sesseo has no more hints here", () => this.askSesseo(),
        `fgst-button${hints > 0 ? "" : " fgst-button--waiting"}`));
    }
    row.append(this.button("Back to the map", () => this.setScene("map")));
    if (boat.phase === "building" || boat.phase === "inspect") row.append(this.button("Dig in the mine", () => this.enterDig()));
    const note =
      boat.phase === "idle"
        ? this.canStartText()
        : boat.phase === "inspect"
          ? "Click the parts on Peka's boat (right) that don't match the blueprint (left)."
          : boat.phase === "done"
            ? "The boat is finished! It waits on the slip for the voyage to the next land."
            : "Peka builds a section at a time, using metal and sparkles as she goes.";
    this.bar.append(row, el("p", "fgst-shop__note", note));
    this.barTimer = 1;
  }

  boatHintsLeft(): number {
    const boat = this.slice.boat;
    if (this.boatHints.section !== boat.section) this.boatHints = { section: boat.section, rings: [] };
    return Math.max(0, sesseoHints(palLevel(this.save.pals, "sesseo")) - this.boatHints.rings.length);
  }

  // Sesseo's three heads all point at one silly part.
  askSesseo(): void {
    const boat = this.slice.boat;
    if (boat.phase !== "inspect" || this.boatHintsLeft() <= 0) return;
    const section = BOAT_SECTIONS[boat.section];
    const part = section?.parts.find((item) => boat.silly.includes(item.id) && !boat.found.includes(item.id) && !this.boatHints.rings.includes(item.id));
    if (!part) return;
    this.boatHints.rings.push(part.id);
    this.playEffect("select");
    this.toast(`Sesseo's three heads all lean in and stare at the ${part.name}. Something about it looks tasty.`, 5);
    this.renderBar();
  }

  startBoatBuild(): void {
    if (startBoat(this.slice) !== "ok") {
      this.toast(this.canStartText(), 5);
      this.playEffect("blocked");
      return;
    }
    this.dirty = true;
    this.playEffect("upgrade");
    this.toast(`Peka started on the hull! Each section takes ${BOAT_METAL} metal and ${BOAT_SPARKLES} sparkles. She stops and waits if they run out.`, 6);
    this.renderBar();
  }

  tapBoat(x: number, y: number): void {
    if (x < 30 || x > W - 30 || y < 16 || y > H - 16) {
      this.setScene("map");
      return;
    }
    const { right, scale } = this.boatPanels();
    const bx = (x - right.x) / scale;
    const by = (y - right.y) / scale;
    if (bx < 0 || bx > 380 || by < 0 || by > 260) return;
    const result = spotPart(this.slice, bx, by);
    const spotted = sesseoSpotSparkle(palLevel(this.save.pals, "sesseo"));
    const gift = spotted && result.kind !== "fine" && result.kind !== "miss" ? ` Sesseo found ${plural(spotted, "sparkle")} under it.` : "";
    this.slice.sparkles += gift ? spotted : 0;
    switch (result.kind) {
      case "found":
        this.dirty = true;
        this.playEffect("part");
        this.burst(x, y, "sparkle", "#ffd25a", 10);
        this.toast(`You spotted it: that's ${result.part.silly}, not a ${result.part.name}! Peka swaps it. ${result.left} more to find.${gift}`, 4);
        break;
      case "sectionDone":
      case "boatDone":
        this.dirty = true;
        this.playEffect(result.kind === "boatDone" ? "win" : "milestone");
        this.burst(x, y, "confetti", "#7cc8ff", 18);
        this.toast((result.kind === "boatDone"
          ? `That was ${result.part.silly}! The boat is finished. It can carry you over the dark ocean once the next land is ready.`
          : `That was ${result.part.silly}! This section matches the blueprint now, and Peka starts the next one.`) + gift, 6);
        break;
      case "fine":
        this.playEffect("miss");
        this.toast(`The ${result.part.name} looks just like the blueprint.`);
        break;
      default:
        break;
    }
    this.renderBar();
  }

  drawBoatScene(ctx: CanvasRenderingContext2D): void {
    const box = { x: 30, y: 16, w: W - 60, h: H - 32 };
    ctx.save();
    roundRect(ctx, box.x, box.y, box.w, box.h, 18);
    ctx.fillStyle = "#fbf6ff";
    ctx.fill();
    ctx.clip();
    const boat = this.slice.boat;
    const { left, right, scale } = this.boatPanels();
    this.text(ctx, "Boat slip", 52, 50, 22, 800);
    const section = BOAT_SECTIONS[Math.min(boat.section, BOAT_SECTIONS.length - 1)];
    const state =
      boat.phase === "idle"
        ? "Not started"
        : boat.phase === "done"
          ? "Finished!"
          : boat.phase === "inspect"
            ? `${section?.name}: spot the silly parts (${boat.silly.length - boat.found.length} left)`
            : boat.stalled
              ? `${section?.name}: stopped, waiting for parts`
              : `${section?.name}: ${Math.floor(boat.progress * 100)}% built`;
    this.text(ctx, `Section ${Math.min(boat.section + 1, BOAT_SECTIONS.length)} of ${BOAT_SECTIONS.length} · ${state}`, 52, 74, 13, 700, "#7a6496");
    // The three things the build needs.
    const rate = metalRate(this.slice);
    const checks: [string, boolean][] = [
      [`Peka is a Tinkerer (★${tinkerLevel(this.slice.friend)}/3)`, tinkerLevel(this.slice.friend) >= 3],
      [`Metal coming in: ${rate.toFixed(1)} a minute (needs ${METAL_MILESTONE})`, rate >= METAL_MILESTONE || boat.phase !== "idle"],
      [`Parts in stock: ${plural(this.save.metal, "metal bit")}, ${plural(this.slice.sparkles, "sparkle")}`, this.save.metal >= BOAT_METAL && this.slice.sparkles >= BOAT_SPARKLES],
    ];
    checks.forEach(([words, ok], index) => {
      const cx = 540 + (index === 2 ? 0 : 0);
      const cy = 42 + index * 22;
      ctx.fillStyle = ok ? "#4fbf7a" : "#e0a040";
      circle(ctx, cx, cy - 4, 6);
      ctx.fill();
      this.text(ctx, words, cx + 14, cy, 12, 700, "#5b3b78");
    });
    // The plan, on blueprint paper.
    const paper = (at: ScreenPoint, blue: boolean): void => {
      roundRect(ctx, at.x - 10, at.y - 10, 380 * scale + 20, 260 * scale + 20, 12);
      ctx.fillStyle = blue ? "#2f63b8" : "#e8f4ff";
      ctx.fill();
      if (blue) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= 380 * scale; gx += 20) {
          ctx.beginPath();
          ctx.moveTo(at.x + gx, at.y - 10);
          ctx.lineTo(at.x + gx, at.y + 260 * scale + 10);
          ctx.stroke();
        }
        for (let gy = 0; gy <= 260 * scale; gy += 20) {
          ctx.beginPath();
          ctx.moveTo(at.x - 10, at.y + gy);
          ctx.lineTo(at.x + 380 * scale + 10, at.y + gy);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = "#bfe3f7";
        ctx.fillRect(at.x - 10, at.y + 224 * scale, 380 * scale + 20, 36 * scale + 10);
      }
    };
    paper(left, true);
    paper(right, false);
    this.text(ctx, "The blueprint", left.x, left.y - 18, 13, 800);
    this.text(ctx, "What Peka built", right.x, right.y - 18, 13, 800);
    ctx.save();
    ctx.translate(left.x, left.y);
    ctx.scale(scale, scale);
    drawBoat(ctx, "plan", this.time);
    ctx.restore();
    ctx.save();
    ctx.translate(right.x, right.y);
    ctx.scale(scale, scale);
    const silly = boat.silly.filter((id) => !boat.found.includes(id));
    if (boat.phase === "done") {
      drawBoat(ctx, "good", this.time);
    } else if (boat.phase === "idle") {
      // Just the empty cradle.
      ctx.fillStyle = "#b98552";
      ctx.fillRect(60, 226, 260, 10);
    } else {
      drawBoat(ctx, "good", this.time, {
        built: boat.section,
        current: { progress: boat.phase === "inspect" ? 1 : boat.progress, silly: boat.phase === "inspect" ? silly : [] },
      });
      // Rings around the parts already spotted.
      const current = BOAT_SECTIONS[boat.section];
      for (const part of current?.parts ?? []) {
        const found = boat.found.includes(part.id);
        const hinted = boat.phase === "inspect" && this.boatHints.section === boat.section && this.boatHints.rings.includes(part.id);
        if (!found && !hinted) continue;
        ctx.save();
        ctx.strokeStyle = found ? "#4fbf7a" : "#ff9a3c";
        ctx.lineWidth = 3;
        if (!found) ctx.setLineDash([6, 5]);
        circle(ctx, part.x, part.y, part.r + (found ? 0 : 4 + Math.sin(this.time * 5) * 2));
        ctx.stroke();
        ctx.restore();
      }
    }
    if (boat.phase === "building") {
      drawPeka(ctx, 350, 100 + Math.abs(Math.sin(this.time * 4)) * -6, 18, this.time, -1, { bubble: boat.stalled ? "…" : null });
    }
    ctx.restore();
    // Progress through the sections.
    const barY = 492;
    BOAT_SECTIONS.forEach((item, index) => {
      const bx = 56 + index * 180;
      const done = index < boat.section || boat.phase === "done";
      const here = index === boat.section && boat.phase !== "done";
      roundRect(ctx, bx, barY, 168, 44, 10);
      ctx.fillStyle = done ? "#d9f5e3" : here ? "#fff4d6" : "#f0ebf7";
      ctx.fill();
      this.text(ctx, `${index + 1}. ${item.name}`, bx + 10, barY + 18, 12, 800, "#5b3b78");
      const fill = done ? 1 : here ? (boat.phase === "inspect" ? 1 : boat.progress) : 0;
      this.bar2(ctx, bx + 10, barY + 28, 148, fill, done ? "#4fbf7a" : "#f0a040");
    });
    const help =
      boat.phase === "inspect"
        ? "Peka used some silly things. Click each part on her boat that doesn't match the blueprint."
        : boat.phase === "building" && boat.stalled
          ? `Out of parts! This section still needs ${listNames([boatPartsLeft(this.slice).metal > 0 ? plural(boatPartsLeft(this.slice).metal, "metal bit") : "", boatPartsLeft(this.slice).sparkles > 0 ? plural(boatPartsLeft(this.slice).sparkles, "sparkle") : ""].filter(Boolean))}.`
          : boat.phase === "idle"
            ? this.canStartText()
            : "";
    if (help) this.text(ctx, help, W / 2, 568, 12, 700, "#7a6496", "center", W - 120);
    ctx.restore();
  }


  pressOneBalloon(say = true): void {
    if (this.save.emptyBalloons >= MAX_EMPTY_BALLOONS) {
      this.toast(`The balloon rack is full: ${plural(this.save.emptyBalloons, "empty balloon")} ready.`);
      return;
    }
    if (!pressBalloon(this.slice, this.save)) {
      this.playEffect("empty");
      this.toast(`To press a balloon the robot needs ${listNames(balloonMissing(this.slice, this.save.metal))}.`);
      return;
    }
    this.save.emptyBalloons += 1;
    this.dirty = true;
    this.playEffect("made");
    if (say) this.toast(`The robot pressed a balloon from helium, metal and a sparkle. ${plural(this.save.emptyBalloons, "empty balloon")} ready.`);
    this.renderBar();
  }

  // A window over the game, for the cut scene and the Credits.
  openOverlay(label: string, build: (box: HTMLDivElement) => void): void {
    this.closeOverlay();
    const overlay = el("div", "fgst-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", label);
    const box = el("div", "fgst-overlay__box");
    overlay.append(box);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) this.closeOverlay();
    });
    build(box);
    this.overlay = overlay;
    this.root.append(overlay);
    box.querySelector("button")?.focus();
  }

  closeOverlay(): void {
    if (!this.overlay) return;
    this.overlay.remove();
    this.overlay = null;
    this.lastFrame = performance.now();
    this.canvas.focus({ preventScroll: true });
  }

  // Eli's animation of how Crabby Red Belly got his color, shown as it was made.
  openCrabbyOrigin(): void {
    if (!this.crabbyOrigin) {
      this.toast("Crabby's story isn't in this copy of the game.", 3);
      return;
    }
    this.openOverlay("How Crabby Red Belly got his color", (box) => {
      box.append(el("h2", "fgst-overlay__title", "How Crabby Red Belly got his color"));
      const frame = el("div", "fgst-cutscene");
      const play = (): void => {
        // A new picture with a new address each time, so the browser starts the
        // animation again from the top instead of showing where it stopped.
        this.originPlays += 1;
        const img = el("img", "fgst-cutscene__img");
        img.src = replayUrl(this.crabbyOrigin, this.originPlays);
        img.alt = "Animation: a white crab on the sea floor. A red popsicle sinks onto him, its juice clouds the water and turns him red, and he washes up by a sign to the mine.";
        img.width = 320;
        img.height = 320;
        frame.replaceChildren(img);
      };
      play();
      const story = el(
        "p",
        "fgst-overlay__text",
        `${CRABBY.name} was once a white crab on the sea floor. One day a red popsicle fell into the ocean and sank right onto him. Its red juice clouded the water and dyed him red, and he has been red ever since. Then the waves washed him up beside a sign that pointed to the mine, 2 miles away.`,
      );
      const credit = el("p", "fgst-overlay__credit", "Animation by Eli");
      const row = el("div", "fgst-overlay__row");
      row.append(this.button("Close", () => this.closeOverlay()), this.button("Watch again", play));
      box.append(frame, story, credit, row);
    });
  }

  openCredits(): void {
    this.openOverlay("Credits", (box) => {
      box.append(el("h2", "fgst-overlay__title", "Credits"));
      const list = el("ul", "fgst-credits");
      list.append(el("li", "", "Crabby Red Belly origin animation: Eli"));
      const row = el("div", "fgst-overlay__row");
      row.append(this.button("Close", () => this.closeOverlay()));
      if (this.crabbyOrigin) row.append(this.button("Watch Crabby's story", () => this.openCrabbyOrigin()));
      box.append(list, row);
    });
  }

  drawBuilding(ctx: CanvasRenderingContext2D, building: Building, p: ScreenPoint): void {
    if (building === "mine" && this.world.meadow) drawSummit(ctx, p, this.world.meadow.depth);
    if (this.animalEra) return drawCottage(ctx, building, p, this.time);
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
        ctx.save();
        ctx.translate(p.x, p.y - 1);
        ctx.scale(1, .66);
        for (let i = 0; i < 3; i++) {
          const t = (this.time * .48 + i / 3) % 1;
          ctx.beginPath();
          ctx.arc(0, 0, 17 + 9 * t, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(189,255,255,${1 - t})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.rotate(this.time * .6);
        for (let i = 0; i < 7; i++) {
          ctx.rotate(Math.PI * 2 / 7);
          drawGem(ctx, i, 21, 0, 2.5, this.time);
        }
        ctx.restore();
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

  drawMachineOnMap(ctx: CanvasRenderingContext2D, machine: Machine, p: ScreenPoint): void {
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
    drawMachine(ctx, machine.kind, p, this.camera.screenFacing(facing), this.time, {
      working: working || !!manual,
      digPhase,
      digTarget: digTarget && this.camera.orient(digTarget),
      cargo,
      gems: machine.gems,
      selected: this.selected?.type === "machine" && this.selected.id === machine.id,
      scale: 0.96,
      driver: driven
        ? (x, y) => drawFairy(ctx, x, y - 6, this.time, 1)
        : driver
          ? (x, y, size) => drawCreature(ctx, this.wearing(driver.kind), x, y, size, this.time, { hop: 0, facing: 1, happy: true, shades: driver.spy })
          : null,
    });
    if (driver && this.world.rockCarrier === driver.id) drawBoulder(ctx, { x: p.x, y: p.y - 29 });
    if (!this.camera.labels || this.focusMode) return;
    if (machine.auto && !driver && this.scene === "map") {
      this.label(ctx, "needs a driver", p.x, p.y - 40, 9);
    } else if (machine.kind === "truck" && machine.gems.length && this.scene === "map") {
      this.label(ctx, plural(machine.gems.length, "gem"), p.x, p.y - 43, 9);
    } else if (cargo > 0 && machine.kind !== "truck" && this.scene === "map") {
      this.label(ctx, machine.kind === "logger" ? `${cargo} wood` : `carrying ${plural(cargo, "piece")}`, p.x, p.y - 40, 9);
    }
  }

  drawWalker(ctx: CanvasRenderingContext2D, walker: Walker, p: ScreenPoint): void {
    const resident = this.residents.find((item) => item.id === walker.id);
    if (!resident) return;
    const dig = walker.digging ? Math.abs(Math.sin(this.time * 8)) * 0.4 : 0;
    const direction = this.camera.screenFacing(walker.facing);
    const facing: 1 | -1 = direction === "se" || direction === "ne" ? 1 : -1;
    const picked = this.selected?.type === "friend" && this.selected.id === resident.id;
    if (picked) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ellipse(ctx, p.x, p.y + 1, 11, 5);
      ctx.stroke();
    }
    const roll = this.mudRolls.get(walker.id);
    if (roll !== undefined && resident.kind.id === "piglet") drawMudRoll(ctx, p, (this.time - roll) / .76, resident.spy);
    else drawCreature(ctx, this.wearing(resident.kind), p.x, p.y + 2, this.animalEra ? 8.4 : 6.5, this.time, {
      hop: resident.hop > 0 ? resident.hop : dig,
      facing,
      happy: resident.happyFor > 0,
      shades: resident.spy,
    });
    if (walker.project !== undefined) {
      if (this.camera.labels && !this.focusMode) this.label(ctx, "Building · " + PORTS[walker.project]!.vehicle, p.x, p.y - 39, 9);
      return;
    }
    const earth = this.world.meadow?.haul;
    if (earth && earth.worker === walker.id) {
      if (earth.loaded) drawMudBasket(ctx, p, this.time);
      if (this.camera.labels && !this.focusMode) this.label(ctx, !earth.loaded ? "Collecting mud" : earth.target === "mountain" ? "To mountain" : "To pit edge", p.x, p.y - 39, 9);
      return;
    }
    const job = this.save.expansion.job;
    if (walker.hauling && job?.worker === walker.id) {
      drawBasket(ctx, p, job, this.time);
      if (this.camera.labels && !this.focusMode) {
        const label = job.mud ? (job.loaded ? "Carrying mud" : "To the shed") :
          job.loaded ? `Carrying ${job.count} ${fillTerrain(job.site.terrain)} fill` : "To the grinder";
        this.label(ctx, label, p.x, p.y - 42, 9);
      }
      return;
    }
    const road = this.world.paving.job;
    if (walker.hauling && road?.worker === walker.id) {
      if (road.loaded) {
        ctx.fillStyle = road.site.color < 0 ? "#a09bb4" : gemColor(road.site.color).fill;
        ctx.strokeStyle = "#47345e";
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          roundRect(ctx, p.x - 7, p.y - 22 - 4 * i, 14, 4, 1.3);
          ctx.fill();
          ctx.stroke();
        }
      }
      if (this.camera.labels && !this.focusMode) this.label(ctx, road.loaded ? "Paving" : "To workshop", p.x, p.y - 42, 9);
      return;
    }
    if (walker.site && !walker.path.length) {
      const wiring = (walker.site.build ?? 0) >= 0.65;
      ctx.fillStyle = wiring ? "#a2fafa" : "#ffcd67";
      for (let i = 0; i < 3; i++) {
        const phase = (this.time * 2 + i / 3) % 1;
        circle(ctx, p.x + 7 + phase * (i - 1) * 8, p.y - 3 - 10 * phase, 2 * (1 - phase));
        ctx.fill();
      }
      if (this.camera.labels && !this.focusMode) this.label(ctx, wiring ? "Wiring" : "Building", p.x, p.y - 34, 9);
    }
    if (this.world.rockCarrier === resident.id) {
      drawBoulder(ctx, { x: p.x, y: p.y - 23 + Math.sin(this.time * 4) * 2 });
    } else if (this.camera.labels && !this.focusMode && resident.level > 1) this.drawLevel(ctx, p.x + 9, p.y - 22, resident.level, true);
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

  // Inspector cards stay readable at every map zoom. The second card is
  // useful only when there's a resident or machine to describe.
  drawInspector(): void {
    const prepare = (view: HTMLCanvasElement) => {
      const ctx = view.getContext("2d")!;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, view.width / 2, view.height / 2);
      return ctx;
    };
    this.drawTerrainWindow(prepare(this.terrainView));
    const machine = this.drivenMachine() ?? this.selectedMachine() ?? machineAt(this.world, this.cursor.x, this.cursor.y);
    const friend = machine ? null : (this.selectedFriend() ?? this.friendOnTile(this.cursor.x, this.cursor.y));
    const empty = !machine && !friend;
    if (this.unitView.hidden !== empty) this.unitView.hidden = empty;
    if (empty) return;
    const box = INSPECT_BOX;
    const ctx = prepare(this.unitView);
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
      this.text(ctx, this.abilityName(friend.kind.home), box.x + 92, box.y + 58, 11, 700, undefined, "left", fit);
      const driven = this.world.machines.find(machine => this.driverOf(machine)?.id === friend.id);
      const job = driven ? `Driving ${findDesign(driven.kind).name}`
        : this.world.meadow && friend.kind.home === "muddy" ? "Rolls mud for fields and mine floors"
        : this.world.meadow && friend.kind.home === "emerald" ? "Grows and cuts grass"
        : friend.kind.home === "muddy" ? "Gathers construction supplies"
        : friend.kind.home === "mountain" ? "Mines, prints and wires belts" : "Drives a machine on Auto";
      this.text(ctx, job, box.x + 92, box.y + 74, 10, 600, "#8a6fb0", "left", box.w - 100);
      this.text(ctx, friend.kind.dwarf ? "Cast pewter figure" : "Glossy resin figure", box.x + 92, box.y + 92, 10, 600, "#8a6fb0", "left", box.w - 100);
      return;
    }
  }

  friendOnTile(x: number, y: number): Resident | null {
    const walker = this.world.walkers.find((item) => Math.round(item.x) === x && Math.round(item.y) === y);
    return walker ? (this.residents.find((resident) => resident.id === walker.id) ?? null) : null;
  }

  drawTerrainWindow(ctx: CanvasRenderingContext2D): void {
    const box = INSPECT_BOX;
    const { x, y } = this.cursor;
    const building = structureAt(this.world, x, y);
    const terrain = terrainAt(this.world, x, y);
    const region = biomeAt(this.world, x, y);
    const town = region === "village" ? "Fairy village" : REGION_NAMES[region];
    this.panel(ctx, box, `${town} · tile ${x + 1},${y + 1}`);
    let title = building ? BUILDING_NAMES[building] : TERRAIN_NAMES[terrain];
    let detail = "";
    let extra = "";
    const plot = plotAt(this.world, x, y);
    const spot = spotAt(this.world, x, y);
    if (plot) {
      title = plot.soil === undefined ? "Growing plot" : gemColor(plot.soil).name + " soil";
      if (plot.stage === "wild") detail = "Wild: needs tilling";
      else if (plot.stage === "tilled") detail = "Tilled: ready to plant";
      else if (plot.stage === "growing") detail = `Growing: ${Math.floor(plot.grow * 100)}%${plot.fed ? ", fed" : ""}`;
      else detail = `Ready · ${grassYield(plot)} grass for the pantry`;
      extra = plot.fed || plot.stage !== "growing" ? "Click to work it by hand" : "Feed it with a Sprinkle Spreader";
    } else if (spot) {
      title = "Dig spot";
      detail = this.world.meadow ? "Dig up mud and supplies" : `${plural(spot.size, "supply cache")} in the mud`;
      extra = spot.dug > 0 ? `Dug ${Math.floor(spot.dug * 100)}%` : "Click three times to dig it up";
    } else if (building === "shed" && this.world.meadow) {
      title = "Mud play";
      detail = "Supply the pit with mine dirt";
    } else if (building === "workshop" && this.animalEra) {
      title = "Blueprints";
      detail = "Clear mine floors to earn designs";
      extra = "Sail to Pine Key to unlock printing";
    } else if (building === "garage" && this.animalEra) {
      title = "Emerald Valley";
      detail = "See how the garden is growing";
    } else if (building === "workshop") {
      const printing = this.world.printing;
      detail = printing ? `Printing a ${findDesign(printing.kind).name}` : "The 3D printer is idle";
      extra = "Pewter dwarfs run it";
    } else if (building === "shed") {
      detail = `${plural(this.shedTotal(), "piece")} waiting for the cart`;
      extra = "Pieces go up the Meadows road";
    } else if (building === "mine") {
      detail = "Click to dig in the mine";
      extra = "Balloons, metal and Crabby Red Belly";
    } else if (building === "garage") {
      detail = "Idle machines park here";
    } else if (building === "pit") {
      detail = "Gems from the fields land here";
    } else if (building === "shop") {
      detail = "Upgrades and wish stars";
    } else if (terrain === "road") {
      const route = ROUTES.find((item) => ROUTE_TILES[item].some((pos) => pos.x === x && pos.y === y));
      detail = route ? ROAD_NAMES[this.world.roads[route]] ?? "" : "";
      extra = "Machines go faster on roads";
    } else if (terrain === "boulder" || terrain === "bramble") {
      detail = "Blocks the way";
      extra = terrain === "boulder" ? "A Unicorn Foal can lift it" : "Clear with a dozer";
    } else if (terrain === "rock" || terrain === "peak") {
      detail = `Height ${this.heightAt(x, y)}: too steep to drive`;
      extra = "Friends can climb it";
    } else if (terrain === "tree") {
      const growth = treeAt(this.world, x, y) ?? 1;
      detail = growth === 1 ? "Mature · 1 wood by hand" : `Sapling · ${Math.floor(growth * 100)}% grown`;
      extra = "Forestry · 3 wood by truck";
    } else if (terrain === "water") {
      const order = this.save.expansion;
      const site = order.plan.find(p => p.x === x && p.y === y);
      if (site) {
        detail = `Blueprint · ${fillTerrain(site.terrain)}`;
        extra = order.job?.site === site ? (order.job.loaded ? "Fill on the way" : "Picking up fill")
          : order.enabled ? "Waiting for delivery" : "Paused · Gem works";
      } else detail = this.world.meadow ? "Plan a field on the shallow shore" : "Nobody can go here";
    } else {
      detail = "Open ground";
      extra = "Machines can drive here";
    }
    const picked = this.selectedMachine();
    if (picked && this.driving === null) {
      const job = jobFor(this.world, picked, x, y, this.trayRoom());
      extra = job ? `Send the ${findDesign(picked.kind).name}: ${JOB_NAMES[job]}` : extra;
    }
    const description = [town, "tile " + (x + 1) + "," + (y + 1), title, detail, extra].filter(Boolean).join(". ");
    if (this.terrainView.ariaLabel !== description) this.terrainView.ariaLabel = description;
    // A little tile picture.
    const p = { x: box.x + 44, y: box.y + 66 };
    drawTileBlock(ctx, p, Math.min(1, this.heightAt(x, y)), terrainColor(terrain, x, y), { left: false, right: false });
    if (terrain === "dirt") drawTileDetail(ctx, terrain, p, x, y, this.time, 0);
    if (plot) drawGem(ctx, GRASS, p.x, p.y - 8, 11, this.time);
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
    if (this.animalEra) {
      const meadow = this.world.meadow!;
      this.panel(ctx, printBox, "Garden Isle");
      this.text(ctx, meadow.peachReady ? "Sail to Pine Key for Blue soil!" : `Grass this minute  ${peachRate(meadow)} / ${PEACH_GOAL}`, x + 8, 271, 11);
      this.text(ctx, `${meadow.mud} mud · ${this.world.plots.size} fields`, x + 8, 291, 11);
      this.text(ctx, `Mine open to depth ${meadow.depth}`, x + 8, 310, 11);
    } else {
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
        this.text(ctx, crew.dwarfs > 0 ? "Workshop tab beside the map." : "Make room for a dwarf.", x + 8, 284, 11);
      }
      this.text(ctx, `Metal bits ${this.save.metal}  ·  dwarf crew ★${crew.dwarfs}`, x + 8, 318, 10, 700, "#7a5aa8");

    }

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
      const status = found ? (owned > 0 ? `${owned}/${maxCopies(design.kind, this.world)} built` : "found!") : this.world.meadow ? "Depth " + machineDepth(design.kind) : `${atPrinter}/${design.pieces} pieces`;
      this.text(ctx, status, x + w - 4, rowY + 1, 9, 700, "#8a6fb0", "right");
      for (let i = 0; i < design.pieces; i += 1) {
        ctx.fillStyle = i < atPrinter ? "#4c8de0" : "rgba(76, 141, 224, 0.2)";
        roundRect(ctx, x + 22 + i * 14, rowY + 6, 11, 8, 2);
        ctx.fill();
      }
    });
  }

  // ---------- windows over the map ----------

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

    this.label(ctx, "Upgrades & supplies", SW / 2, 135, 15);
    for (let i = 0; i < 3; i++) {
      drawGem(ctx, 1 + i, SW / 2 + (i - 1) * 74, 194, 26, this.time);
    }
    this.label(ctx, "Friends move in free. See Story for room.", SW / 2, 250, 11);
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
      friends: "Upgrade skills with sparkle.",
      stars: "Wish stars make each town's ability stronger.",
      roads: "Pewter dwarfs pave the roads with metal bits.",
    };
    this.label(ctx, tabText[this.shopTab], SW / 2, 470, 10);
    BALLOON_SPOTS.forEach((spot, index) => {
      const y = 500 + index * 26;
      const rank = clampRank(this.save.ranks[spot]);
      const special = this.save.specials.includes(spot) ? ` · ${this.special(spot).name}` : "";
      this.label(ctx, `${this.abilityName(spot)} rank ${rank}${special}`, SW / 2, y, 10);
    });
    this.label(ctx, "Upgrades · Esc to close", SW / 2, 586, 9);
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
        if (cell === CRACKED_DIRT) {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(CELL / 32, CELL / 32);
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(17, 11);
          ctx.lineTo(12, 17);
          ctx.lineTo(21, 22);
          ctx.lineTo(16, 32);
          ctx.moveTo(12, 17);
          ctx.lineTo(5, 15);
          ctx.lineTo(0, 19);
          ctx.moveTo(17, 11);
          ctx.lineTo(24, 13);
          ctx.lineTo(30, 7);
          ctx.strokeStyle = "#f7c069";
          ctx.lineWidth = 4.5;
          ctx.stroke();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = "#4b253e";
          ctx.stroke();
          ctx.restore();
        } else if (cell === ROCK) {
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
        } else if (cell === HELIUM) {
          // Helium pockets float near the top: balloons need them.
          drawHeliumBubble(ctx, x + CELL / 2, y + CELL / 2, CELL * 0.32, this.time + col * 0.7 + row);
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
          let x = mx, y = my, size = CELL * .34;
          if (monster.strike) {
            const { x: col, y: row, progress } = monster.strike;
            const windup = -.11 * Math.sin(progress * Math.PI) + .39 * progress ** 5;
            x += (col - monster.x) * CELL * windup;
            y += (row - monster.y) * CELL * windup;
            if (progress < .38 && cellAt(dig, col, row) === CRACKED_DIRT) {
              const [cx, cy] = center(col, row);
              ctx.fillStyle = "#ffcf78";
              for (let i = 0; i < 6; i++) {
                const radius = CELL * (.35 + progress);
                circle(ctx, cx + Math.cos(i) * radius, cy + Math.sin(i) * radius, 2.5 * (1 - progress / .38));
                ctx.fill();
              }
            }
          } else if (monster.flying) {
            const left = Math.hypot(monster.tx - monster.x, monster.ty - monster.y);
            const lift = Math.sin(left * Math.PI / 2);
            ctx.fillStyle = "#34184a66";
            ellipse(ctx, mx, my + 5, 10 + 5 * lift, 4);
            ctx.fill();
            y -= CELL * .78 * lift;
            size *= 1 + .28 * lift;
            ctx.fillStyle = "#fff5ad";
            star(ctx, mx + 12, my - 3, 5 * lift, 4);
            ctx.fill();
            star(ctx, mx - 9, my + 4, 3 * lift, 4);
            ctx.fill();
          }
          drawCritter(ctx, monster.kind, monster.color, x, y, size, monster.flying ? this.time * 2 : this.time, true);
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
    // The mine is piloted: the chosen pilot sits in the robot's glass dome.
    const miner = dig.miner;
    drawRobot(ctx, mx, y, CELL, dig.player.facing, this.time, (px2, py2, size) => {
      const scale = (size * 1.9) / CELL;
      ctx.save();
      ctx.translate(px2, py2);
      ctx.scale(scale, scale);
      if (miner) {
        drawCreature(ctx, this.wearing(miner), 0, CELL * 0.32, CELL * 0.30, this.time, {
          hop: 0, facing: dig.player.facing === "left" ? -1 : 1, happy: true,
        });
      } else drawDwarf(ctx, 0, 0, CELL, dig.player.facing, this.time, false, !dig.fairy);
      ctx.restore();
    });
    if (miner) {
      if (dig.carryingRock) {
        ctx.save();
        ctx.translate(mx, y - CELL * 0.60 + Math.sin(this.time * 5) * 1.5);
        ctx.scale(0.78, 0.78);
        ctx.shadowColor = "#ffc3ff";
        ctx.shadowBlur = 10;
        drawBoulder(ctx, { x: 0, y: 0 });
        ctx.restore();
      }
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
    for (let i = 0; i < Math.max(dig.hearts, this.maxHearts()); i += 1) {
      ctx.fillStyle = i < dig.hearts ? "#ff6f9c" : "rgba(255,255,255,0.6)";
      heart(ctx, 100 + i * 20, 16, 8);
      ctx.fill();
    }
    this.label(ctx, `Dirt ${dig.dirt}`, 182, 24, 10);
    const tripBalloons = dig.balloons.slice(-8);
    tripBalloons.forEach((item, index) => {
      drawLatexBalloon(ctx, item.kind, balloonColor(item), 226 + index * 16, 26 + (index % 2) * 6, 6, 1, this.time, 6);
    });
    this.label(ctx, `🎈 ${this.save.emptyBalloons} · He ${this.slice.helium} · metal ${this.save.metal} · ✨ ${this.slice.sparkles} · dirt ${this.slice.dirt}`, SW / 2, 50, 10);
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
    const columns = 4;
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

    const columns = 4;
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
      ctx.fillText(found ? kind.name : "?", cx, cy + 82, cellW - 10);
      ctx.font = "600 9px system-ui, sans-serif";
      if (found) {
        ctx.fillStyle = "#8a6fb0";
        const worn = this.save.wearing[kind.id] ?? {};
        const parts = [...new Set(Object.values(worn))];
        ctx.fillText(parts.length > 1 ? "Custom outfit" : parts[0] ? findClothingItem(parts[0]).name : this.abilityName(kind.home), cx, cy + 14, 80);
        const best = this.residents.filter((resident) => resident.kind.id === kind.id).reduce((top, resident) => Math.max(top, resident.level), 0);
        if (best > 0) this.drawLevel(ctx, cx + cellW / 2 - 16, cy + 16, best, true);
      } else {
        const hint = kind.unlockGem > this.save.bestGem ? `Make a ${gemColor(kind.unlockGem).name} gem` : "Make room in Story";
        ctx.fillText(hint, cx, cy + 14);
      }
    });
    this.label(ctx, `Gem merges ${this.save.gemMerges} · Friend merges ${this.save.friendMerges} · Wish stars ${this.pit.wishStars}`, SW / 2, SH - 34, 10);
    this.label(ctx, `Deepest dig ${this.save.deepest} · Metal bits ${this.save.metal} · Click a friend for clothes`, SW / 2, SH - 12, 10);
  }
}

// Kept for the tile picker's sake: one tile is this many pixels tall.
export const MAP_TILE_HEIGHT = TILE_H;
