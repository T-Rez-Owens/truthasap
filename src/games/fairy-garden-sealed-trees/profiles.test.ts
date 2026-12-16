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
