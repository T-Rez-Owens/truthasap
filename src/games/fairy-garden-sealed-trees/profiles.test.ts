import { describe, expect, it } from "vitest";
import { GardenLibrary } from "./profiles";
import { OLD_SAVE_KEY, SAVE_KEY, exportSave, importSave, newSave } from "./save";

class Browser implements Storage {
  items = new Map<string, string>();
  full = false;
  get length() { return this.items.size; }
  key(i: number) { return [...this.items.keys()][i] ?? null; }
  getItem(key: string) { return this.items.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.full) throw new Error("Quota exceeded");
    this.items.set(key, value);
  }
  removeItem(key: string) { this.items.delete(key); }
  clear() { this.items.clear(); }
}

const current = (library: GardenLibrary) => library.open(library.selectedCharacter, library.selectedWorld);

describe("Separate characters and worlds", () => {
  it("rejects impossible tray sizes before a shared world can allocate individual gems", () => {
    const library = new GardenLibrary(new Browser());
    const world = library.selectedWorld;
    const code = exportSave({ ...newSave(), gemsToPlace: [1e12] });
    expect(() => library.importWorld(code)).toThrow(/unchanged/);
    expect(library.selectedWorld).toBe(world);
    expect(library.worlds).toHaveLength(1);
  });

  it("retains the legacy garden key and original player's preferences when a second player visits first", () => {
    const storage = new Browser();
    const original = { ...newSave(), musicVolume: 0.33, sound: false, deepest: 7, metal: 53 };
    storage.setItem(SAVE_KEY, JSON.stringify(original));
    const library = new GardenLibrary(storage);
    const owner = library.selectedCharacter;
    const home = library.selectedWorld;
    const guest = library.createCharacter("Guest", "piglet");
    const visiting = library.open(guest.id, home);
    expect(visiting).toMatchObject({ metal: 53, sound: true, deepest: 7 });
    expect(guest.deepest).toBe(0);
    visiting.metal++;
    visiting.musicVolume = 0.17;
    guest.deepest = 2;
    expect(library.save(visiting)).toBe(true);
    expect(JSON.parse(storage.getItem(SAVE_KEY)!)).toMatchObject({ metal: 54 });
    const restored = new GardenLibrary(storage);
    expect(restored.worlds).toHaveLength(1);
    expect(restored.selectedCharacter).toBe(guest.id);
    expect(current(restored).musicVolume).toBe(0.17);
    expect(restored.characters.find(c => c.id === guest.id)?.deepest).toBe(2);
    expect(restored.open(owner, home)).toMatchObject({ metal: 54, musicVolume: 0.33, sound: false });
  });

  it("shares progress between players in one world, never between separate worlds", () => {
    const storage = new Browser();
    const library = new GardenLibrary(storage);
    const owner = library.selectedCharacter;
    const home = library.selectedWorld;
    const game = current(library);
    game.world.wood = 35;
    game.world.upgrades.width = 2;
    game.found.push("unicorn");
    game.effectMix.levels.till = { volume: 0.44, pitch: -3 };
    game.tips = ["stars"];
    game.savedAt = 999;
    library.save(game);
    expect(library.worlds[0]).toMatchObject({ savedAt: 999, plots: game.world.plots.length, machines: 0 });
    const guest = library.createCharacter("June", "unicorn");
    const second = library.createWorld("Sapphire");
    expect(library.selectedWorld).toBe(home);
    const visiting = library.open(guest.id, home);
    expect(visiting.world).toMatchObject({ wood: 35, upgrades: { width: 2 } });
    expect(visiting.tips).toEqual([]);
    expect(visiting.effectMix.levels.till).toBeUndefined();
    const fresh = library.open(owner, second.id);
    expect(fresh.world.wood).toBe(0);
    expect(fresh.tips).toEqual(["stars"]);
    expect(fresh.effectMix.levels.till?.pitch).toBe(-3);
    fresh.metal = 80;
    library.save(fresh);
    const restored = new GardenLibrary(storage);
    expect(restored.selectedWorld).toBe(second.id);
    expect(current(restored).metal).toBe(80);
    expect(restored.open(guest.id, home).metal).toBe(game.metal);
    expect(restored.knownAnimals()).toContain("unicorn");
  });

  it("loads original Fairy Garden data without deleting the source", () => {
    const storage = new Browser();
    const legacy = JSON.stringify({ version: 1, residents: [{ id: 4, kind: "goatling", level: 2 }], sound: false });
    storage.setItem(OLD_SAVE_KEY, legacy);
    const library = new GardenLibrary(storage);
    const data = current(library);
    expect(data.residents[0]?.kind).toBe("smelter");
    expect(data.sound).toBe(false);
    expect(library.save(data)).toBe(true);
    expect(storage.getItem(OLD_SAVE_KEY)).toBe(legacy);
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).version).toBe(2);
  });
});

describe("World exchange", () => {
  it("round-trips a named world across browsers without the sender's profile or settings", () => {
    const sender = new GardenLibrary(new Browser());
    const player = sender.createCharacter("Personal name", "piglet");
    const world = sender.createWorld("🌻 Jardin d’été");
    const game = sender.open(player.id, world.id);
    game.sound = false;
    game.musicMode = "jukebox";
    game.tips = ["private"];
    game.deepest = 8;
    game.world.wood = 99;
    game.world.upgrades.beds = 2;
    const rocket = game.atlas.routes[5]!;
    rocket.unlocked = true;
    rocket.phase = "back";
    rocket.hold[4] = 15;
    game.circuits.rules[1]!.share = 50;
    game.circuits.fill.field = 8;
    game.expansion.plan.push({ x: 16, y: 2, terrain: "field" });
    sender.save(game);
    const text = sender.shareWorld(world.id);
    expect(text).not.toContain(player.name);
    expect(text).not.toContain(player.id);
    expect(text).not.toContain(world.id);
    for (const key of ["sound", "musicMode", "musicVolume", "effectMix", "tips", "character"]) {
      expect(JSON.parse(text)).not.toHaveProperty(key);
    }
    expect(importSave(text)?.world.wood).toBe(99);
    const receiver = new GardenLibrary(new Browser());
    const prior = receiver.selectedWorld;
    const copy = receiver.importWorld(text);
    const another = receiver.importWorld(text);
    expect(copy.name).toBe(world.name);
    expect(copy.id).not.toBe(world.id);
    expect(another.name).toBe(world.name + " (2)");
    expect(receiver.selectedWorld).toBe(prior);
    expect(receiver.characters).toHaveLength(1);
    expect(receiver.characters[0]?.deepest).toBe(0);
    const imported = receiver.open(receiver.selectedCharacter, copy.id);
    expect(imported).toMatchObject({ sound: true, deepest: 8, world: { wood: 99, upgrades: { beds: 2 } } });
    expect(imported.atlas.routes[5]).toEqual(rocket);
    expect(imported.circuits).toEqual(game.circuits);
    expect(imported.expansion).toEqual(game.expansion);
    imported.world.wood--;
    receiver.save(imported);
    expect(receiver.open(receiver.selectedCharacter, another.id).world.wood).toBe(99);
    expect(receiver.open(receiver.selectedCharacter, prior).world.wood).toBe(0);
    expect(sender.open(player.id, world.id).world.wood).toBe(99);
  });

  it("loads prior save codes into a fresh slot and never overwrites on invalid input", () => {
    const storage = new Browser();
    const library = new GardenLibrary(storage);
    const home = library.selectedWorld;
    const code = exportSave({ ...newSave(), metal: 123, sound: false });
    const slot = library.importWorld(code, "Before the update");
    const before = [...storage.items];
    for (const text of ["", "broken", "{}", '{"version":2,"residents":[]}', "FairyGardenAutomation2:not-a-save!"]) {
      expect(() => library.importWorld(text)).toThrow();
    }
    expect(() => library.createWorld("    ")).toThrow();
    expect(() => library.createCharacter("Mia", "no-such-animal")).toThrow();
    expect(() => library.open("bad-id", home)).toThrow();
    expect(() => library.shareWorld("unknown-world")).toThrow();
    expect([...storage.items]).toEqual(before);
    expect(library.worlds).toHaveLength(2);
    expect(library.selectedWorld).toBe(home);
    expect(library.open(library.selectedCharacter, slot.id)).toMatchObject({ sound: true, metal: 123 });
  });
});

describe("Storage safety", () => {
  it("protects a damaged original and allows playing in a separate slot", () => {
    const storage = new Browser();
    storage.setItem(SAVE_KEY, "broken");
    const library = new GardenLibrary(storage);
    expect(library.warning).toContain("untouched");
    const game = current(library);
    game.metal = 22;
    expect(library.save(game)).toBe(true);
    expect(storage.getItem(SAVE_KEY)).toBe("broken");
    expect(current(new GardenLibrary(storage)).metal).toBe(22);
  });

  it("blocks a delayed save after switching and detects another tab's more recent revision", () => {
    const storage = new Browser();
    const first = new GardenLibrary(storage);
    const old = current(first);
    const latest = current(first);
    old.metal = 101;
    expect(first.save(old)).toBe(false);
    const other = new GardenLibrary(storage);
    const data = current(other);
    latest.metal = 102;
    first.save(latest);
    data.metal = 103;
    expect(other.save(data)).toBe(false);
    expect(other.warning).toContain("Another tab");
    expect(current(new GardenLibrary(storage)).metal).toBe(102);
    expect(importSave(other.shareWorld(other.selectedWorld))!.metal).toBe(103);
  });

  it("keeps a playable, exportable copy in memory and reports storage failure", () => {
    const storage = new Browser();
    storage.full = true;
    const library = new GardenLibrary(storage);
    const game = current(library);
    game.metal = 44;
    expect(library.save(game)).toBe(false);
    expect(library.warning).toContain("only in this tab");
    expect(current(library).metal).toBe(44);
    expect(importSave(library.shareWorld(library.selectedWorld))!.metal).toBe(44);
    expect(storage.length).toBe(0);
  });
});

describe("One library for Automation and Sealed Trees", () => {
  const old = "truthasap.fairy-garden-automation.v2";
  const game = (metal: number) => JSON.stringify({ ...newSave(), title: "Harbour", metal });
  const profile = (avatar: string) => JSON.stringify({ name: "Pip", avatar, musicVolume: 0.28, deepest: 9 });

  it("continues the selected Automation world and character without creating an empty story world", () => {
    const storage = new Browser();
    storage.setItem(old, game(10));
    storage.setItem(old + ".world.island", game(25));
    storage.setItem(old + ".character.player", profile("piglet"));
    storage.setItem(old + ".character.visitor", profile("tinker"));
    storage.setItem(old + ".last", JSON.stringify({ world: "island", character: "visitor" }));
    const originals = [...storage.items];
    const library = new GardenLibrary(storage);
    expect([...storage.items]).toEqual(originals);
    expect(library.worlds).toHaveLength(2);
    expect(library.characters).toHaveLength(2);
    expect(library.characters.find(c => c.id === library.selectedCharacter)).toMatchObject({ avatar: "tinker", deepest: 9 });
    const data = current(library);
    expect(data).toMatchObject({ metal: 25, musicVolume: 0.28 });
    data.metal = 44;
    data.slice.friend.met = true;
    expect(library.save(data)).toBe(true);
    const restored = new GardenLibrary(storage);
    expect(restored.worlds).toHaveLength(2);
    expect(restored.characters).toHaveLength(2);
    expect(current(restored)).toMatchObject({ metal: 44, slice: { friend: { met: true } } });
    for (const [key, value] of originals) expect(storage.getItem(key)).toBe(value);
  });

  it("keeps matching names and IDs separate and remembers the new selection", () => {
    const storage = new Browser();
    for (const [root, metal] of [[SAVE_KEY, 1], [old, 2]] as const) {
      storage.setItem(root, game(metal));
      storage.setItem(root + ".world.same", game(metal + 10));
      storage.setItem(root + ".character.player", profile(metal === 1 ? "bunny" : "tinker"));
      storage.setItem(root + ".last", JSON.stringify({ world: "same", character: "player" }));
    }
    const source = storage.getItem(old);
    const library = new GardenLibrary(storage);
    expect(new Set(library.worlds.map(w => w.name)).size).toBe(4);
    expect(new Set(library.characters.map(c => c.name)).size).toBe(2);
    expect(current(library).metal).toBe(11);
    const alternate = library.open(library.characters[1]!.id, library.worlds[2]!.id);
    expect(alternate.metal).toBe(2);
    alternate.metal = 6;
    expect(library.save(alternate)).toBe(true);
    const reloaded = new GardenLibrary(storage);
    expect(current(reloaded).metal).toBe(6);
    expect(reloaded.characters.find(c => c.id === reloaded.selectedCharacter)?.avatar).toBe("tinker");
    expect(reloaded.worlds.map(w => JSON.parse(reloaded.shareWorld(w.id)).metal).sort((a, b) => a - b)).toEqual([1, 6, 11, 12]);
    expect(storage.getItem(old)).toBe(source);
  });

  it("keeps a damaged migrated slot intact without silently reverting to the older Automation copy", () => {
    const storage = new Browser();
    storage.setItem(old, game(10));
    const first = new GardenLibrary(storage);
    const data = current(first);
    data.metal = 22;
    expect(first.save(data)).toBe(true);
    const destination = SAVE_KEY + ".world." + first.selectedWorld;
    storage.setItem(destination, "broken");
    const recovered = new GardenLibrary(storage);
    expect(recovered.warning).toContain("untouched");
    expect(recovered.selectedWorld).not.toBe(first.selectedWorld);
    expect(recovered.save(current(recovered))).toBe(true);
    expect(storage.getItem(destination)).toBe("broken");
    expect(JSON.parse(storage.getItem(old)!).metal).toBe(10);
  });

  it("can export a v1 Automation save even with no space to migrate", () => {
    const storage = new Browser();
    const raw = JSON.stringify({ version: 1, residents: [{ id: 4, kind: "goatling", level: 2 }], sound: false });
    storage.setItem("truthasap.fairy-garden-automation.v1", raw);
    storage.full = true;
    const library = new GardenLibrary(storage);
    const data = current(library);
    expect(data.sound).toBe(false);
    expect(data.residents[0]?.kind).toBe("smelter");
    data.metal = 9;
    expect(library.save(data)).toBe(false);
    expect(JSON.parse(library.shareWorld(library.selectedWorld)).metal).toBe(9);
    expect(storage.length).toBe(1);
    expect(storage.getItem("truthasap.fairy-garden-automation.v1")).toBe(raw);
  });
});
