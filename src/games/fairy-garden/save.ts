// Saving and loading the garden so progress survives a page reload.

import { BALLOON_SPOTS, GEM_LADDER, type BalloonSpot } from "./palette";
import { CREATURE_KINDS } from "./creatures";
import { clampGardenSize } from "./garden";

export interface SavedResident {
  id: number;
  kind: string;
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
  gardenSize: number;
  bestGem: number;
  basket: string[];
  tied: Record<BalloonSpot, string[]>;
  deepest: number;
  metal: number;
  sound: boolean;
  tips: string[];
}

export const SAVE_KEY = "truthasap.fairy-garden.v1";

export function newSave(): SaveData {
  return {
    version: 1,
    residents: [{ id: 1, kind: "bunny" }],
    nextResidentId: 2,
    found: ["bunny"],
    gemsToPlace: [3, 0, 0, 0, 0, 0, 0],
    pit: [],
    wishStars: 0,
    gardenSize: 0,
    bestGem: 0,
    basket: [],
    tied: { mountain: [], emerald: [], muddy: [] },
    deepest: 0,
    metal: 0,
    sound: true,
    tips: [],
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toNumber = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const toStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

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
        .map((item) => ({ id: toNumber(item.id, 0), kind: String(item.kind ?? "") }))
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
  const tied = { mountain: [], emerald: [], muddy: [] } as Record<BalloonSpot, string[]>;
  for (const spot of BALLOON_SPOTS) {
    tied[spot] = toStrings(tiedSource[spot]);
  }

  const found = toStrings(data.found).filter(knownKind);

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
    gardenSize: clampGardenSize(toNumber(data.gardenSize, 0)),
    bestGem: Math.max(0, Math.min(GEM_LADDER.length - 1, toNumber(data.bestGem, 0))),
    basket: toStrings(data.basket),
    tied,
    deepest: Math.max(0, toNumber(data.deepest, 0)),
    metal: Math.max(0, toNumber(data.metal, 0)),
    sound: typeof data.sound === "boolean" ? data.sound : true,
    tips: toStrings(data.tips),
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
