// Saving and loading the garden so progress survives a page reload.

import { BALLOON_SPOTS, GEM_LADDER, type BalloonSpot } from "./palette";
import { CREATURE_KINDS } from "./creatures";
import { STAMINA_MAX, clampLevel, clampRank } from "./abilities";
import { ROUTES, STOCK_MAX, clampRoad, newEconomy, type Economy } from "./economy";
import { SKINS } from "./skins";
import { MAX_EMPTY_BALLOONS, MAX_RELEASED, MONSTER_KINDS, readBalloon, type BalloonItem } from "./monsters";

export interface SavedResident {
  id: number;
  kind: string;
  level: number;
  // A secret spy for Crabby Red Belly. The only sign is the sunglasses.
  spy?: boolean;
}

export interface SavedPitGem {
  level: number;
  x: number;
  y: number;
}

export interface SaveData {
  version: 1;
  residents: SavedResident[];
  nextResidentId: number;
  found: string[];
  gemsToPlace: number[];
  pit: SavedPitGem[];
  wishStars: number;
  stamina: number;
  // When the save was written (ms since 1970), so stamina can come back while you are away.
  savedAt: number;
  gemMerges: number;
  friendMerges: number;
  bestGem: number;
  basket: BalloonItem[];
  tied: Record<BalloonSpot, BalloonItem[]>;
  // Sparkles from the mine waiting to become balloons, and empty balloons ready to use.
  balloonParts: number;
  emptyBalloons: number;
  // How many times each kind of critter was released back into the mine.
  released: Record<string, number>;
  crabbyCaught: boolean;
  deepest: number;
  metal: number;
  sound: boolean;
  tips: string[];
  economy: Economy;
  // Whether the gem chute drops new gems in the pool by itself.
  autoDrop: boolean;
  // Town ability ranks and special abilities, bought with wish stars.
  ranks: Record<BalloonSpot, number>;
  specials: BalloonSpot[];
  // Skins unlocked for each kind of friend, and the one each kind wears.
  skins: Record<string, string[]>;
  wearing: Record<string, string>;
}

export const SAVE_KEY = "truthasap.fairy-garden-automation.v1";

export function newSave(): SaveData {
  return {
    version: 1,
    residents: [{ id: 1, kind: "bunny", level: 1 }],
    nextResidentId: 2,
    found: ["bunny"],
    gemsToPlace: [6, 0, 0, 0, 0, 0, 0],
    pit: [],
    wishStars: 0,
    stamina: STAMINA_MAX,
    savedAt: 0,
    gemMerges: 0,
    friendMerges: 0,
    bestGem: 0,
    basket: [],
    tied: { mountain: [], emerald: [], muddy: [] },
    balloonParts: 0,
    emptyBalloons: 3,
    released: {},
    crabbyCaught: false,
    deepest: 0,
    metal: 0,
    sound: true,
    tips: [],
    economy: newEconomy(),
    autoDrop: true,
    ranks: { mountain: 1, emerald: 1, muddy: 1 },
    specials: [],
    skins: {},
    wearing: {},
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toNumber = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const toStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const toBalloons = (value: unknown): BalloonItem[] =>
  Array.isArray(value)
    ? value.map(readBalloon).filter((item): item is BalloonItem => item !== null)
    : [];

const knownKind = (id: string): boolean => CREATURE_KINDS.some((kind) => kind.id === id);

// Read a save, keeping whatever parts look right and filling the rest with
// a fresh garden. A broken save never stops the game from starting.
export function parseSave(raw: string | null): SaveData {
  const fresh = newSave();
  if (!raw) return fresh;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!isRecord(data) || data.version !== 1) return fresh;

  const residents = Array.isArray(data.residents)
    ? data.residents
        .filter(isRecord)
        .map((item) => ({
          id: toNumber(item.id, 0),
          kind: String(item.kind ?? ""),
          level: clampLevel(toNumber(item.level, 1)),
          ...(item.spy === true ? { spy: true } : {}),
        }))
        .filter((item) => item.id > 0 && knownKind(item.kind))
    : fresh.residents;

  const gemsToPlace = GEM_LADDER.map((_, level) => {
    const counts = Array.isArray(data.gemsToPlace) ? data.gemsToPlace : [];
    return Math.max(0, Math.floor(toNumber(counts[level], 0)));
  });

  const pit = Array.isArray(data.pit)
    ? data.pit
        .filter(isRecord)
        .map((item) => ({
          level: Math.max(0, Math.min(GEM_LADDER.length - 1, Math.floor(toNumber(item.level, 0)))),
          x: toNumber(item.x, 100),
          y: toNumber(item.y, 0),
        }))
    : [];

  const tiedSource = isRecord(data.tied) ? data.tied : {};
  const tied = { mountain: [], emerald: [], muddy: [] } as Record<BalloonSpot, BalloonItem[]>;
  for (const spot of BALLOON_SPOTS) {
    tied[spot] = toBalloons(tiedSource[spot]);
  }
  const releasedSource = isRecord(data.released) ? data.released : {};
  const released: Record<string, number> = {};
  for (const kind of MONSTER_KINDS) {
    const count = Math.max(0, Math.min(MAX_RELEASED, Math.floor(toNumber(releasedSource[kind.id], 0))));
    if (count > 0) released[kind.id] = count;
  }

  const found = toStrings(data.found).filter(knownKind);

  const ecoSource = isRecord(data.economy) ? data.economy : {};
  const roadsSource = isRecord(ecoSource.roads) ? ecoSource.roads : {};
  const tripsSource = isRecord(ecoSource.trips) ? ecoSource.trips : {};
  const economy = newEconomy();
  economy.water = Math.max(0, Math.min(STOCK_MAX, toNumber(ecoSource.water, 0)));
  economy.kits = Math.max(0, Math.min(STOCK_MAX, toNumber(ecoSource.kits, 0)));
  economy.growth = Math.max(0, Math.min(1, toNumber(ecoSource.growth, 0)));
  for (const route of ROUTES) {
    economy.roads[route] = clampRoad(toNumber(roadsSource[route], 0));
    economy.trips[route] = Math.max(0, Math.min(0.999, toNumber(tripsSource[route], 0)));
  }

  const ranksSource = isRecord(data.ranks) ? data.ranks : {};
  const ranks = { mountain: 1, emerald: 1, muddy: 1 } as Record<BalloonSpot, number>;
  for (const spot of BALLOON_SPOTS) ranks[spot] = clampRank(toNumber(ranksSource[spot], 1));
  const specials = BALLOON_SPOTS.filter((spot) => toStrings(data.specials).includes(spot));

  const skinIds = SKINS.map((skin) => skin.id);
  const skins: Record<string, string[]> = {};
  const wearing: Record<string, string> = {};
  const skinsSource = isRecord(data.skins) ? data.skins : {};
  const wearingSource = isRecord(data.wearing) ? data.wearing : {};
  for (const kind of CREATURE_KINDS) {
    const owned = toStrings(skinsSource[kind.id]).filter((id) => skinIds.includes(id) && id !== "classic");
    if (owned.length > 0) skins[kind.id] = [...new Set(owned)];
    const worn = wearingSource[kind.id];
    if (typeof worn === "string" && owned.includes(worn)) wearing[kind.id] = worn;
  }

  return {
    version: 1,
    residents,
    nextResidentId: Math.max(
      toNumber(data.nextResidentId, 1),
      ...residents.map((resident) => resident.id + 1),
      1,
    ),
    found: found.length > 0 ? found : fresh.found,
    gemsToPlace,
    pit,
    wishStars: Math.max(0, Math.floor(toNumber(data.wishStars, 0))),
    stamina: Math.max(0, Math.min(STAMINA_MAX, toNumber(data.stamina, STAMINA_MAX))),
    savedAt: Math.max(0, toNumber(data.savedAt, 0)),
    gemMerges: Math.max(0, Math.floor(toNumber(data.gemMerges, 0))),
    friendMerges: Math.max(0, Math.floor(toNumber(data.friendMerges, 0))),
    bestGem: Math.max(0, Math.min(GEM_LADDER.length - 1, toNumber(data.bestGem, 0))),
    basket: toBalloons(data.basket),
    tied,
    balloonParts: Math.max(0, Math.floor(toNumber(data.balloonParts, 0))),
    emptyBalloons: Math.max(0, Math.min(MAX_EMPTY_BALLOONS, Math.floor(toNumber(data.emptyBalloons, fresh.emptyBalloons)))),
    released,
    crabbyCaught: data.crabbyCaught === true,
    deepest: Math.max(0, toNumber(data.deepest, 0)),
    metal: Math.max(0, toNumber(data.metal, 0)),
    sound: typeof data.sound === "boolean" ? data.sound : true,
    tips: toStrings(data.tips),
    economy,
    autoDrop: typeof data.autoDrop === "boolean" ? data.autoDrop : true,
    ranks,
    specials,
    skins,
    wearing,
  };
}

export function loadSave(): SaveData {
  try {
    return parseSave(globalThis.localStorage?.getItem(SAVE_KEY) ?? null);
  } catch {
    return newSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Saving is a nice-to-have; private browsing can block it.
  }
}

// Save text you can copy somewhere safe and paste back later, like a
// save code. It is the save as JSON, turned into letters and numbers.
const EXPORT_PREFIX = "FairyGardenAutomation1:";
// Save codes from the original Fairy Garden load too, so a garden can move over.
const ORIGINAL_PREFIX = "FairyGarden1:";

export function exportSave(data: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return EXPORT_PREFIX + btoa(binary);
}

// Read save text from exportSave (or a plain JSON save). Returns null when
// the text is not a Fairy Garden Automation save, so a bad paste never wipes a garden.
export function importSave(text: string): SaveData | null {
  const trimmed = text.trim();
  let json = trimmed;
  const prefix = [EXPORT_PREFIX, ORIGINAL_PREFIX].find((candidate) => trimmed.startsWith(candidate));
  if (prefix) {
    try {
      const binary = atob(trimmed.slice(prefix.length).replace(/\s+/g, ""));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    } catch {
      return null;
    }
  }
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.residents)) return null;
  return parseSave(json);
}
