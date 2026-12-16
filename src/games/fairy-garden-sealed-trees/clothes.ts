// Friends can wear clothes won in Costume Claw or unlocked with wish stars.

import { CREATURE_KINDS, type CreatureKind } from "./creatures";

export type WardrobeSlot = "color" | "hat" | "hand";
export type Outfit = Partial<Record<WardrobeSlot, string>>;

export interface ClothingItem {
  id: string;
  name: string;
  slot: WardrobeSlot | "outfit";
  // Wish stars to unlock this item for one kind of friend.
  cost: number;
  // New body and accent colors, or null to keep the friend's own colors.
  colors: { body: string; accent: string } | null;
}

export const CLOTHES: readonly ClothingItem[] = [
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

export function findClothingItem(id: string | undefined): ClothingItem {
  return CLOTHES.find((piece) => piece.id === id) ?? (CLOTHES[0] as ClothingItem);
}

// Holiday is a shortcut for two items. Earlier saves could own either side
// of this relationship without owning the other.
export function normalizeClothes(owned: readonly string[]): string[] {
  const items = new Set(owned.filter(id => id !== "classic" && CLOTHES.some(piece => piece.id === id)));
  if (items.has("jolly")) {
    items.add("santa");
    items.add("candycane");
  }
  if (items.has("santa") && items.has("candycane")) items.add("jolly");
  return [...items];
}

export function clothingPrice(owned: readonly string[], itemId: string): number {
  const have = normalizeClothes(owned);
  if (have.includes(itemId)) return 0;
  // Completing the set always costs the difference, whichever button
  // the player uses to buy the last piece.
  const piece = have.includes("santa") ? "santa" : have.includes("candycane") ? "candycane" : null;
  if (piece && ["jolly", "santa", "candycane"].includes(itemId)) {
    return findClothingItem("jolly").cost - findClothingItem(piece).cost;
  }
  return findClothingItem(itemId).cost;
}

export function isWearing(outfit: Outfit, itemId: string): boolean {
  if (itemId === "classic") return !outfit.color && !outfit.hat && !outfit.hand;
  if (itemId === "jolly") return outfit.hat === "santa" && outfit.hand === "candycane";
  const slot = findClothingItem(itemId).slot;
  return slot !== "outfit" && outfit[slot] === itemId;
}

export function equipClothingItem(outfit: Outfit, owned: readonly string[], itemId: string): Outfit {
  if (itemId === "classic") return {};
  if (!normalizeClothes(owned).includes(itemId)) return outfit;
  if (itemId === "jolly") return { hat: "santa", hand: "candycane" };
  // The original cane came with a red-and-white coat. Keep it on a
  // classic friend without replacing a deliberately chosen palette.
  if (itemId === "candycane" && !outfit.color) return { ...outfit, color: itemId, hand: itemId };
  return { ...outfit, [findClothingItem(itemId).slot]: itemId };
}

export function readOutfit(raw: unknown, owned: readonly string[]): Outfit {
  if (typeof raw === "string") return equipClothingItem({}, owned, raw);
  const outfit: Outfit = {};
  if (!raw || typeof raw !== "object") return outfit;
  for (const slot of ["color", "hat", "hand"] as const) {
    const id = (raw as Record<string, unknown>)[slot];
    if (typeof id !== "string" || !owned.includes(id)) continue;
    const piece = findClothingItem(id);
    if (piece.slot === slot || (slot === "color" && piece.colors)) outfit[slot] = id;
  }
  return outfit;
}

export function wearOutfit(kind: CreatureKind, outfit: Outfit = {}): CreatureKind {
  if (!outfit.color && !outfit.hat && !outfit.hand) return kind;
  const worn = { ...kind, ...findClothingItem(outfit.color).colors };
  if (outfit.hat === "santa") worn.santaHat = true;
  if (outfit.hat === "crown") worn.starCrown = true;
  if (outfit.hand === "candycane") worn.candyCane = true;
  if (outfit.hand === "wand") worn.bloomWand = true;
  return worn;
}

// Standalone prize previews and pre-wardrobe saves use a single clothing item ID.
export function wearClothingItem(kind: CreatureKind, itemId: string | undefined): CreatureKind {
  return itemId ? wearOutfit(kind, equipClothingItem({}, [itemId], itemId)) : kind;
}

export interface ClothingUnlock {
  unlocked: boolean;
  owned: Record<string, string[]>;
  wishStars: number;
}

// Offer only costumes the player can wear and hasn't unlocked yet.
export function costumePrizes(found: readonly string[], owned: Record<string, string[]>, random = Math.random) {
  const pool = CREATURE_KINDS.filter(kind => found.includes(kind.id)).flatMap(({ id: kindId }) => {
    const have = normalizeClothes(owned[kindId] ?? []);
    // If only one Holiday piece is missing, the piece and the bundle
    // would award the same thing. Show the missing piece just once.
    const hasPiece = have.includes("santa") || have.includes("candycane");
    return CLOTHES.filter(piece => piece.cost > 0 && !have.includes(piece.id) && !(piece.id === "jolly" && hasPiece))
      .map(piece => ({ kindId, itemId: piece.id }));
  });
  const prizes = [];
  while (prizes.length < 6 && pool.length) {
    prizes.push(...pool.splice(Math.floor(random() * pool.length), 1));
  }
  return prizes;
}

// The book and the claw share the same costume collection.
export function unlockClothingItem(
  owned: Record<string, string[]>,
  kindId: string,
  itemId: string,
  wishStars: number,
  source: "book" | "claw" = "book",
): ClothingUnlock {
  const piece = CLOTHES.find((item) => item.id === itemId);
  const have = owned[kindId] ?? [];
  const cost = clothingPrice(have, itemId);
  const price = source === "claw" ? 0 : cost;
  if (!piece || cost === 0 || wishStars < price) {
    return { unlocked: false, owned, wishStars };
  }
  return { unlocked: true, owned: { ...owned, [kindId]: normalizeClothes([...have, itemId]) }, wishStars: wishStars - price };
}
