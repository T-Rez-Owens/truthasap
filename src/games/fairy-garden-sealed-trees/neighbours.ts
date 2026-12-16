import { CREATURE_KINDS, FOREST_FRIENDS, findCreatureKind, isForestFriend, type CreatureKind, type ForestFriend } from "./creatures";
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
  const memories: Partial<Record<ForestFriend, number>> = {};
  for (const id of FOREST_FRIENDS) {
    const choice = (v.memories as Record<string, unknown> | undefined)?.[id];
    if (choice === 0 || choice === 1 || (id === "odney" && choice === 2)) memories[id] = choice;
  }
  return {
    memories,
    lastArrival: CREATURE_KINDS.find(k => k.id === v.lastArrival)?.id,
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

// Fill open seats with the forest cast first. A full town cannot block
// invitations in other towns. Never make a second copy of a named character.
export function nextGuest(save: SaveData, world: World, kinds: readonly CreatureKind[]) {
  if (kinds.length >= picnicCapacity(world)) return;
  const population = (home: string) => kinds.filter(k => k.home === home).length;
  const count = (id: string) => kinds.filter(k => k.id === id).length;
  const room = (k: CreatureKind) => k.unlockGem <= save.bestGem &&
    population(k.home) < townCapacity(save, world, k.home);
  const guest = FOREST_FRIENDS.map(findCreatureKind).find(k => !count(k.id) && room(k));
  if (guest) return guest;
  return CREATURE_KINDS.filter(k => !isForestFriend(k.id) && room(k)).sort((a,b) =>
    Number(save.found.includes(a.id)) - Number(save.found.includes(b.id)) ||
    population(a.home) - population(b.home) || count(a.id) - count(b.id))[0];
}

// Use garden time only. A blocked guest stays ready at zero even across
// saves. Throttle checks for newly available space independently of the HUD.
export class ArrivalClock {
  private retry = 0;

  step(journey: SaveData["journey"], dt: number, next: () => CreatureKind | undefined) {
    journey.wait = Math.max(0, journey.wait - dt);
    this.retry = Math.max(0, this.retry - dt);
    if (journey.wait > 0 || this.retry > 0) return;
    const guest = next();
    if (!guest) {
      this.retry = 0.5;
      return;
    }
    journey.wait = 45;
    journey.lastArrival = guest.id;
    return guest;
  }
}

// Save the first shared memory and pay its reward once, including on replay.
export function finishVisit(journey: SaveData["journey"], id: ForestFriend, choice: number,
  next: string | undefined, picnic: { food: number }, pit: { wishStars: number }) {
  if (journey.memories[id] !== undefined) return false;
  journey.memories[id] = choice;
  if (id === "odney") picnic.food += 3;
  if (id === "danger") pit.wishStars++;
  if ((id === "leafy" && next === "odney") || (id === "odney" && next === "danger")) journey.wait = 0;
  return true;
}
