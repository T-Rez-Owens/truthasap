// Skins: other looks for each resin friend, bought with wish stars in the friend book.

import type { CreatureKind } from "./creatures";

export interface Skin {
  id: string;
  name: string;
  // Wish stars to unlock this skin for one kind of friend.
  cost: number;
  // New body and accent colors, or null to keep the friend's own colors.
  colors: { body: string; accent: string } | null;
}

export const SKINS: readonly Skin[] = [
  { id: "classic", name: "Classic", cost: 0, colors: null },
  { id: "candy", name: "Candy", cost: 1, colors: { body: "#c6ecff", accent: "#ff9ecf" } },
  { id: "moonlight", name: "Moonlight", cost: 2, colors: { body: "#8f8ff0", accent: "#ffe58a" } },
  { id: "golden", name: "Golden", cost: 3, colors: { body: "#ffd86b", accent: "#d99a1e" } },
];

export function findSkin(id: string | undefined): Skin {
  return SKINS.find((skin) => skin.id === id) ?? (SKINS[0] as Skin);
}

// The friend as it looks wearing a skin.
export function wearSkin(kind: CreatureKind, skinId: string | undefined): CreatureKind {
  const skin = findSkin(skinId);
  if (!skin.colors) return kind;
  return { ...kind, body: skin.colors.body, accent: skin.colors.accent };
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
