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
const AUTOMATION = "truthasap.fairy-garden-automation.v2";
const AUTOMATION_V1 = "truthasap.fairy-garden-automation.v1";
// Old IDs are either home/player or generated with numbers, letters and a dash.
// Reserve a namespace so both games can have the same slot and character IDs.
const fromAutomation = (id: string) => "automation:" + id;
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
          if (key && (key.startsWith(SAVE_KEY + ".") || key.startsWith(AUTOMATION + "."))) keys.push(key);
        }
      }
    } catch {
      this.storage = undefined;
    }
    if (!this.storage) this.warning = SESSION_ONLY;
    const keysSet = new Set(keys.sort());
    // Read Sealed Trees first. Automation slots migrate individually on save,
    // leaving their source untouched and avoiding a bulk copy on low storage.
    const last = this.loadCollection(keysSet, false);
    const previous = this.loadCollection(keysSet, true);
    if (!this.worlds.length) {
      // Never initialize a fresh game over unreadable data.
      const damaged = this.originals.get(SAVE_KEY) != null || this.originals.get(OLD_SAVE_KEY) != null;
      this.remember(damaged ? newId() : HOME, damaged ? "New garden" : "First garden", newSave());
    }
    if (!this.characters.length) {
      const id = keysSet.has(CHARACTER_PREFIX + PLAYER) ? newId() : PLAYER;
      this.characters.push({ id, name: "Player 1", avatar: "bunny", deepest: 0, ...preferences({}) });
    }
    const selection = last ?? previous;
    this.selectedCharacter = this.characters.find(c => c.id === selection?.character)?.id ?? this.characters[0]!.id;
    this.selectedWorld = this.worlds.find(w => w.id === selection?.world)?.id ?? this.worlds[0]!.id;
  }

  private loadCollection(keys: Set<string>, automation: boolean) {
    const root = automation ? AUTOMATION : SAVE_KEY;
    const worldPrefix = root + ".world.";
    const characterPrefix = root + ".character.";
    const slotId = (id: string) => automation ? fromAutomation(id) : id;
    const raw = this.read(root) ?? this.read(automation ? AUTOMATION_V1 : OLD_SAVE_KEY);
    const home = raw === null ? null : decode(raw);
    if (raw !== null && !home) this.invalid();
    if (home && !keys.has(worldKey(slotId(HOME)))) {
      this.remember(slotId(HOME), unique(home.title || "First garden", this.worlds), home.data);
    }
    if (home && !keys.has(characterPrefix + PLAYER) && !keys.has(CHARACTER_PREFIX + slotId(PLAYER))) {
      this.characters.push({ id: slotId(PLAYER), name: unique("Player 1", this.characters), avatar: "bunny",
        deepest: home.data.deepest, ...preferences(home.data) });
    }
    for (const key of keys) {
      const isWorld = key.startsWith(worldPrefix);
      if (!isWorld && !key.startsWith(characterPrefix)) continue;
      const suffix = key.slice(isWorld ? worldPrefix.length : characterPrefix.length);
      if (!suffix || (isWorld && suffix === HOME)) {
        this.invalid();
        continue;
      }
      const id = slotId(suffix);
      // Once written in the combined library, a slot always wins over its
      // old copy, even if damaged. Never resurrect an older revision silently.
      if (automation && keys.has(isWorld ? worldKey(id) : CHARACTER_PREFIX + id)) continue;
      const text = this.read(key);
      if (!text) { this.invalid(); continue; }
      if (isWorld) {
        const world = decode(text);
        if (world) this.remember(id, unique(world.title || "Garden", this.worlds), world.data);
        else this.invalid();
      } else {
        const player = json(text);
        const name = label(player?.name);
        if (!name || !CREATURE_KINDS.some(kind => kind.id === player?.avatar)) {
          this.invalid();
          continue;
        }
        this.characters.push({ id, name: unique(name, this.characters), avatar: player.avatar, ...preferences(player),
          deepest: Number.isSafeInteger(player.deepest) ? Math.max(0, player.deepest) : 0 });
      }
    }
    const last = json(this.read(root + ".last"));
    if (typeof last?.character === "string" && typeof last?.world === "string") {
      return { character: slotId(last.character), world: slotId(last.world) };
    }
    return null;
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
