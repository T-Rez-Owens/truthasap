// A world owns the garden, its residents, progress and inventory. A player
// keeps a mine avatar, personal record and preferences across those worlds.
import { CREATURE_KINDS } from "./creatures";
import { readMix } from "./effects";
import { OLD_SAVE_KEY, SAVE_KEY, importSave, newSave, type SaveData } from "./save";

type Preferences = Pick<SaveData, "sound" | "musicMode" | "musicVolume" | "effectMix" | "tips">;
export interface Character extends Preferences {
  id: string;
  name: string;
  avatar: string;
  deepest: number;
}

export interface WorldSlot {
  id: string;
  name: string;
  savedAt: number;
  plots: number;
  machines: number;
}

const HOME = "home";
const PLAYER = "player";
const WORLD_PREFIX = SAVE_KEY + ".world.";
const CHARACTER_PREFIX = SAVE_KEY + ".character.";
const LAST_PLAYED = SAVE_KEY + ".last";
const SESSION_ONLY = "Storage is unavailable. Changes last only in this tab. Export your world before leaving.";
const worldKey = (id: string) => id === HOME ? SAVE_KEY : WORLD_PREFIX + id;
const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

function preferences(data: Partial<Preferences>): Preferences {
  return {
    sound: data.sound !== false,
    musicMode: data.musicMode === "jukebox" ? "jukebox" : "auto",
    musicVolume: Number.isFinite(data.musicVolume) ? Math.max(0, Math.min(1, data.musicVolume!)) : 0.55,
    effectMix: readMix(data.effectMix),
    tips: Array.isArray(data.tips) ? data.tips.filter(t => typeof t === "string") : [],
  };
}

function label(value: unknown): string {
  return typeof value === "string" ? [...value.trim().replace(/\s+/g, " ")].slice(0, 32).join("") : "";
}

function unique(value: string, entries: { name: string }[]): string {
  const base = label(value);
  if (!base) throw new Error("Choose a name first.");
  let name = base;
  for (let n = 2; entries.some(item => item.name === name); n++) {
    const suffix = ` (${n})`;
    name = [...base].slice(0, 32 - suffix.length).join("") + suffix;
  }
  return name;
}

function metadata(id: string, name: string, data: SaveData): WorldSlot {
  return { id, name, savedAt: data.savedAt, plots: data.world.plots.length, machines: data.world.machines.length };
}

// Keep the v2 save layout for compatibility with earlier file readers.
// Audio and tutorial progress belong exclusively to the selected player.
function serialize(title: string, data: SaveData): string {
  const { sound, musicMode, musicVolume, effectMix, tips, ...game } = data;
  return JSON.stringify({ title, ...game });
}

function json(text: string | null) {
  try {
    const value = text && JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function decode(text: string) {
  const raw = json(text);
  if (raw?.version === 2 && (!Array.isArray(raw.world?.plots) || !Array.isArray(raw.world?.machines))) return null;
  try {
    const data = importSave(text);
    return data && { data, title: label(raw?.title) };
  } catch {
    return null;
  }
}

export class GardenLibrary {
  readonly characters: Character[] = [];
  readonly worlds: WorldSlot[] = [];
  selectedCharacter = PLAYER;
  selectedWorld = HOME;
  warning = "";
  private storage?: Storage;
  // Each world is one independent, self-naming entry. The original key
  // remains the first world. No second copy or index can supersede it.
  private snapshots = new Map<string, SaveData>();
  private originals = new Map<string, string | null>();
  private active?: { data: SaveData; character: Character; world: WorldSlot };

  constructor(storage?: Storage) {
    const keys: string[] = [];
    try {
      this.storage = storage ?? globalThis.localStorage;
      if (this.storage) {
        for (let i = 0; i < this.storage.length; i++) {
          const key = this.storage.key(i);
          if (key?.startsWith(WORLD_PREFIX) || key?.startsWith(CHARACTER_PREFIX)) keys.push(key);
        }
      }
    } catch {
      this.storage = undefined;
    }
    if (!this.storage) this.warning = SESSION_ONLY;
    const raw = this.read(SAVE_KEY) ?? this.read(OLD_SAVE_KEY);
    const home = raw === null ? { data: newSave(), title: "" } : decode(raw);
    if (home) this.remember(HOME, home.title || "First garden", home.data);
    else this.invalid();
    for (const key of keys.sort()) {
      const text = this.read(key);
      if (!text) continue;
      if (key.startsWith(WORLD_PREFIX)) {
        const id = key.slice(WORLD_PREFIX.length);
        const world = decode(text);
        if (id && id !== HOME && world) this.remember(id, world.title || "Garden", world.data);
        else this.invalid();
      } else {
        const id = key.slice(CHARACTER_PREFIX.length);
        const player = json(text);
        const name = label(player?.name);
        if (!id || !name || !CREATURE_KINDS.some(kind => kind.id === player?.avatar)) {
          this.invalid();
          continue;
        }
        this.characters.push({ id, name, avatar: player.avatar, ...preferences(player),
          deepest: Number.isSafeInteger(player.deepest) ? Math.max(0, player.deepest) : 0 });
      }
    }
    // Never initialize a fresh game over unreadable data.
    if (!this.worlds.length) this.remember(newId(), "New garden", newSave());
    if (!this.characters.some(c => c.id === PLAYER) && !keys.includes(CHARACTER_PREFIX + PLAYER)) {
      const legacy = home?.data ?? newSave();
      this.characters.unshift({ id: PLAYER, name: "Player 1", avatar: "bunny", deepest: legacy.deepest, ...preferences(legacy) });
    }
    if (!this.characters.length) this.characters.push({ id: newId(), name: "Player 1", avatar: "bunny", deepest: 0, ...preferences({}) });
    const last = json(this.read(LAST_PLAYED));
    this.selectedCharacter = this.characters.find(c => c.id === last?.character)?.id ?? this.characters[0]!.id;
    this.selectedWorld = this.worlds.find(w => w.id === last?.world)?.id ?? this.worlds[0]!.id;
  }

  private invalid(): void {
    this.warning = "One saved entry could not be read. It was left untouched.";
  }

  private read(key: string): string | null {
    try {
      const value = this.storage?.getItem(key) ?? null;
      this.originals.set(key, value);
      return value;
    } catch {
      this.storage = undefined;
      this.warning = SESSION_ONLY;
      return null;
    }
  }

  private write(key: string, text: string): boolean {
    if (!this.storage) return false;
    try {
      const current = this.storage.getItem(key);
      if (current !== text) {
        // A second tab can use other slots freely. Never silently replace a
        // different revision of the same world or player with our older copy.
        if (key !== LAST_PLAYED && current !== (this.originals.get(key) ?? null)) {
          this.warning = "Another tab changed this save. Export this copy before reloading.";
          return false;
        }
        this.storage.setItem(key, text);
      }
      this.originals.set(key, text);
      return true;
    } catch {
      this.warning = SESSION_ONLY;
      return false;
    }
  }

  private remember(id: string, name: string, data: SaveData): WorldSlot {
    const slot = metadata(id, name, data);
    this.worlds.push(slot);
    this.snapshots.set(id, data);
    return slot;
  }

  knownAnimals(): string[] {
    const animals = new Set<string>();
    for (const id of this.active?.data.found ?? []) animals.add(id);
    for (const world of this.snapshots.values()) {
      for (const id of world.found) animals.add(id);
      for (const friend of world.residents) animals.add(friend.kind);
    }
    return CREATURE_KINDS.filter(kind => animals.has(kind.id)).map(kind => kind.id);
  }

  createCharacter(name: string, avatar: string): Character {
    if (!this.knownAnimals().includes(avatar)) throw new Error("Choose an animal you’ve found first.");
    const player = { id: newId(), name: unique(name, this.characters), avatar, deepest: 0, ...preferences({}) };
    this.characters.push(player);
    this.write(CHARACTER_PREFIX + player.id, JSON.stringify(player));
    return player;
  }

  private add(name: string, data: SaveData): WorldSlot {
    const slot = this.remember(newId(), unique(name, this.worlds), data);
    this.write(worldKey(slot.id), serialize(slot.name, data));
    return slot;
  }

  createWorld(name: string): WorldSlot {
    return this.add(name, newSave());
  }

  importWorld(text: string, name?: string): WorldSlot {
    const shared = decode(text);
    // The pool and tray expand into individual objects. Allow ample space for
    // legacy saves and change from purchases, while keeping bulk cargo separate.
    if (!shared || shared.data.pit.length + shared.data.gemsToPlace.reduce((n, count) => n + count, 0) > 2048) {
      throw new Error("That isn’t a valid Fairy Garden save. Your worlds are unchanged.");
    }
    return this.add(label(name) || shared.title || "Imported garden", shared.data);
  }

  shareWorld(id: string): string {
    const slot = this.worlds.find(w => w.id === id);
    const data = this.snapshots.get(id);
    if (!slot || !data) throw new Error("Choose a world to share.");
    return serialize(slot.name, data);
  }

  open(characterId: string, worldId: string): SaveData {
    const character = this.characters.find(c => c.id === characterId);
    const world = this.worlds.find(w => w.id === worldId);
    const snapshot = this.snapshots.get(worldId);
    if (!character || !world || !snapshot) throw new Error("Choose both a character and a world.");
    const data = { ...structuredClone(snapshot), ...preferences(character) };
    // The first person to visit an older garden may be a newly created
    // player. Migrate the original player's audio before that first save.
    const original = this.characters.find(player => player.id === PLAYER);
    if (worldId === HOME && original && !this.originals.has(CHARACTER_PREFIX + PLAYER)) {
      this.write(CHARACTER_PREFIX + PLAYER, JSON.stringify(original));
    }
    this.active = { data, character, world };
    this.selectedCharacter = characterId;
    this.selectedWorld = worldId;
    this.write(LAST_PLAYED, JSON.stringify({ character: characterId, world: worldId }));
    return data;
  }

  save(data: SaveData): boolean {
    if (this.active?.data !== data) {
      this.warning = "That world is no longer open. Reopen it to save.";
      return false;
    }
    const { character, world } = this.active;
    Object.assign(character, preferences(data));
    Object.assign(world, metadata(world.id, world.name, data));
    this.snapshots.set(world.id, structuredClone(data));
    const savedPlayer = this.write(CHARACTER_PREFIX + character.id, JSON.stringify(character));
    const savedWorld = this.write(worldKey(world.id), serialize(world.name, data));
    return savedPlayer && savedWorld;
  }
}
