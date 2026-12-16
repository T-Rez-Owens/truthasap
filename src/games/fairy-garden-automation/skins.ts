// Skins: other looks for each resin friend, bought with wish stars in the friend book.

import type { CreatureKind } from "./creatures";

export interface Skin {
  id: string;
  name: string;
  // Wish stars to unlock this skin for one kind of friend.
  cost: number;
  // New body and accent colors, or null to keep the friend's own colors.
  colors: { body: string; accent: string } | null;
  // Holiday extras drawn on top: a Santa hat, a candy cane to hold.
  santaHat?: boolean;
  candyCane?: boolean;
}

export const SKINS: readonly Skin[] = [
  { id: "classic", name: "Classic", cost: 0, colors: null },
  { id: "candy", name: "Cotton candy", cost: 1, colors: { body: "#c6ecff", accent: "#ff9ecf" } },
  { id: "moonlight", name: "Moonlight", cost: 2, colors: { body: "#8f8ff0", accent: "#ffe58a" } },
  { id: "golden", name: "Golden", cost: 3, colors: { body: "#ffd86b", accent: "#d99a1e" } },
  { id: "santa", name: "Santa hat", cost: 2, colors: null, santaHat: true },
  { id: "candycane", name: "Candy cane", cost: 2, colors: { body: "#fff6f6", accent: "#e8364b" }, candyCane: true },
  { id: "jolly", name: "Holiday", cost: 3, colors: null, santaHat: true, candyCane: true },
];

export function findSkin(id: string | undefined): Skin {
  return SKINS.find((skin) => skin.id === id) ?? (SKINS[0] as Skin);
}

// The friend as it looks wearing a skin.
export function wearSkin(kind: CreatureKind, skinId: string | undefined): CreatureKind {
  const skin = findSkin(skinId);
  if (!skin.colors && !skin.santaHat && !skin.candyCane) return kind;
  const worn: CreatureKind = skin.colors ? { ...kind, body: skin.colors.body, accent: skin.colors.accent } : { ...kind };
  if (skin.santaHat) worn.santaHat = true;
  if (skin.candyCane) worn.candyCane = true;
  return worn;
}

export interface SkinUnlock {
  unlocked: boolean;
  owned: Record<string, string[]>;
  wishStars: number;
}

// Spend wish stars to unlock a skin for one kind of friend.
export function unlockSkin(
  owned: Record<string, string[]>,
  kindId: string,
  skinId: string,
  wishStars: number,
): SkinUnlock {
  const skin = SKINS.find((item) => item.id === skinId);
  const have = owned[kindId] ?? [];
  if (!skin || skin.cost === 0 || have.includes(skinId) || wishStars < skin.cost) {
    return { unlocked: false, owned, wishStars };
  }
  return { unlocked: true, owned: { ...owned, [kindId]: [...have, skinId] }, wishStars: wishStars - skin.cost };
}
