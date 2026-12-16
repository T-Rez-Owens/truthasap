// Skins: other looks for each resin friend, bought with wish stars in the friend book.

import { CREATURE_KINDS, type CreatureKind } from "./creatures";

export type WardrobeSlot = "color" | "hat" | "hand";
export type Outfit = Partial<Record<WardrobeSlot, string>>;

export interface Skin {
  id: string;
  name: string;
  slot: WardrobeSlot | "outfit";
  // Wish stars to unlock this skin for one kind of friend.
  cost: number;
  // New body and accent colors, or null to keep the friend's own colors.
  colors: { body: string; accent: string } | null;
}

export const SKINS: readonly Skin[] = [
  { id: "classic", name: "Classic", slot: "outfit", cost: 0, colors: null },
  { id: "candy", name: "Cotton candy", slot: "color", cost: 1, colors: { body: "#c6ecff", accent: "#ff9ecf" } },
  { id: "moonlight", name: "Moonlight", slot: "color", cost: 2, colors: { body: "#8f8ff0", accent: "#ffe58a" } },
  { id: "golden", name: "Golden", slot: "color", cost: 3, colors: { body: "#ffd86b", accent: "#d99a1e" } },
  { id: "santa", name: "Santa hat", slot: "hat", cost: 2, colors: null },
  { id: "crown", name: "Star crown", slot: "hat", cost: 2, colors: null },
  { id: "candycane", name: "Candy cane", slot: "hand", cost: 2, colors: { body: "#fff6f6", accent: "#e8364b" } },
  { id: "wand", name: "Bloom wand", slot: "hand", cost: 2, colors: null },
  { id: "jolly", name: "Holiday", slot: "outfit", cost: 3, colors: null },
];

export function findSkin(id: string | undefined): Skin {
  return SKINS.find((skin) => skin.id === id) ?? (SKINS[0] as Skin);
}

// Holiday is a shortcut for two items. Earlier saves could own either side
// of this relationship without owning the other.
export function normalizeSkins(owned: readonly string[]): string[] {
  const items = new Set(owned.filter(id => id !== "classic" && SKINS.some(skin => skin.id === id)));
  if (items.has("jolly")) {
    items.add("santa");
    items.add("candycane");
  }
  if (items.has("santa") && items.has("candycane")) items.add("jolly");
  return [...items];
}

export function skinPrice(owned: readonly string[], skinId: string): number {
  const have = normalizeSkins(owned);
  if (have.includes(skinId)) return 0;
  // Completing the set always costs the difference, whichever button
  // the player uses to buy the last piece.
  const piece = have.includes("santa") ? "santa" : have.includes("candycane") ? "candycane" : null;
  if (piece && ["jolly", "santa", "candycane"].includes(skinId)) {
    return findSkin("jolly").cost - findSkin(piece).cost;
  }
  return findSkin(skinId).cost;
}

export function isWearing(outfit: Outfit, skinId: string): boolean {
  if (skinId === "classic") return !outfit.color && !outfit.hat && !outfit.hand;
  if (skinId === "jolly") return outfit.hat === "santa" && outfit.hand === "candycane";
  const slot = findSkin(skinId).slot;
  return slot !== "outfit" && outfit[slot] === skinId;
}

export function equipSkin(outfit: Outfit, owned: readonly string[], skinId: string): Outfit {
  if (skinId === "classic") return {};
  if (!normalizeSkins(owned).includes(skinId)) return outfit;
  if (skinId === "jolly") return { hat: "santa", hand: "candycane" };
  // The original cane came with a red-and-white coat. Keep it on a
  // classic friend without replacing a deliberately chosen palette.
  if (skinId === "candycane" && !outfit.color) return { ...outfit, color: skinId, hand: skinId };
  return { ...outfit, [findSkin(skinId).slot]: skinId };
}

export function readOutfit(raw: unknown, owned: readonly string[]): Outfit {
  if (typeof raw === "string") return equipSkin({}, owned, raw);
  const outfit: Outfit = {};
  if (!raw || typeof raw !== "object") return outfit;
  for (const slot of ["color", "hat", "hand"] as const) {
    const id = (raw as Record<string, unknown>)[slot];
    if (typeof id !== "string" || !owned.includes(id)) continue;
    const skin = findSkin(id);
    if (skin.slot === slot || (slot === "color" && skin.colors)) outfit[slot] = id;
  }
  return outfit;
}

export function wearOutfit(kind: CreatureKind, outfit: Outfit = {}): CreatureKind {
  if (!outfit.color && !outfit.hat && !outfit.hand) return kind;
  const worn = { ...kind, ...findSkin(outfit.color).colors };
  if (outfit.hat === "santa") worn.santaHat = true;
  if (outfit.hat === "crown") worn.starCrown = true;
  if (outfit.hand === "candycane") worn.candyCane = true;
  if (outfit.hand === "wand") worn.bloomWand = true;
  return worn;
}

// Standalone prize previews and pre-wardrobe saves use a single skin ID.
export function wearSkin(kind: CreatureKind, skinId: string | undefined): CreatureKind {
  return skinId ? wearOutfit(kind, equipSkin({}, [skinId], skinId)) : kind;
}

export interface SkinUnlock {
  unlocked: boolean;
  owned: Record<string, string[]>;
  wishStars: number;
}

// Offer only costumes the player can wear and hasn't unlocked yet.
export function costumePrizes(found: readonly string[], owned: Record<string, string[]>, random = Math.random) {
  const pool = CREATURE_KINDS.filter(kind => found.includes(kind.id)).flatMap(({ id: kindId }) => {
    const have = normalizeSkins(owned[kindId] ?? []);
    // If only one Holiday piece is missing, the piece and the bundle
    // would award the same thing. Show the missing piece just once.
    const hasPiece = have.includes("santa") || have.includes("candycane");
    return SKINS.filter(skin => skin.cost > 0 && !have.includes(skin.id) && !(skin.id === "jolly" && hasPiece))
      .map(skin => ({ kindId, skinId: skin.id }));
  });
  const prizes = [];
  while (prizes.length < 6 && pool.length) {
    prizes.push(...pool.splice(Math.floor(random() * pool.length), 1));
  }
  return prizes;
}

// The book and the claw share the same costume collection.
export function unlockSkin(
  owned: Record<string, string[]>,
  kindId: string,
  skinId: string,
  wishStars: number,
  source: "book" | "claw" = "book",
): SkinUnlock {
  const skin = SKINS.find((item) => item.id === skinId);
  const have = owned[kindId] ?? [];
  const cost = skinPrice(have, skinId);
  const price = source === "claw" ? 0 : cost;
  if (!skin || cost === 0 || wishStars < price) {
    return { unlocked: false, owned, wishStars };
  }
  return { unlocked: true, owned: { ...owned, [kindId]: normalizeSkins([...have, skinId]) }, wishStars: wishStars - price };
}
