import { CREATURE_KINDS } from "./creatures";
import { townCapacity } from "./abilities";
import { picnicCapacity } from "./picnic";
import type { SaveData } from "./save";
import type { World } from "./world";

export function readJourney(raw?: unknown) {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const visited: Record<string, string> = {};
  for (const id of ["peka", ...CREATURE_KINDS.map(k => k.id)]) {
    const day = (v.visited as Record<string, unknown> | undefined)?.[id];
    if (typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) visited[id] = day;
  }
  return {
    welcomed: v.welcomed === true, pool: v.pool === true, visited,
    boat: v.boat === "Ember" || v.boat === "Skylark" ? v.boat : "",
    wait: typeof v.wait === "number" && Number.isFinite(v.wait) ? Math.max(0, Math.min(45, v.wait)) : 30,
  };
}

export function greet(journey: ReturnType<typeof readJourney>, id: string, now = new Date()) {
  const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
  if (journey.visited[id] === today) return false;
  journey.visited[id] = today;
  journey.wait = Math.max(0, journey.wait - 15);
  return true;
}

// Prefer unfamiliar faces, then less crowded towns and species. Stable roster
// ordering breaks ties, so the guest shown in the guide is the one who arrives.
export function nextGuest(save: SaveData, world: World, kinds: readonly (typeof CREATURE_KINDS[number])[]) {
  if (kinds.length >= picnicCapacity(world)) return;
  const population = (home: string) => kinds.filter(k => k.home === home).length;
  const count = (id: string) => kinds.filter(k => k.id === id).length;
  return CREATURE_KINDS.filter(k => k.unlockGem <= save.bestGem &&
    population(k.home) < townCapacity(save, world, k.home)).sort((a,b) =>
    Number(save.found.includes(a.id)) - Number(save.found.includes(b.id)) ||
    population(a.home) - population(b.home) || count(a.id) - count(b.id))[0];
}
