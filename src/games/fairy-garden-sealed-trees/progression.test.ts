import { describe, expect, it } from "vitest";
import { driverLevels, townRoom } from "./abilities";
import { exportSave, importSave, loadWorld, newSave, parseSave } from "./save";
import { spyClue } from "./spy";
import { costumePrizes, CLOTHES, unlockClothingItem } from "./clothes";
import { DESIGNS, maxCopies, newWorld, makeMachine, NO_BOOSTS, stepWorld } from "./world";

describe("area games", () => {
  it("credits old mine clears once and saves both new wins", () => {
    expect(townRoom(newSave())).toBe(8);
    const save = parseSave(JSON.stringify({ version: 2, deepest: 1 }));
    expect(townRoom(save)).toBe(10);
    // A legacy clear opens the trail. Its footprints still need to be collected.
    const garden = loadWorld(save.world);
    expect(garden.pieces.tiller).toBe(0);
    expect(spyClue(garden, save.deepest)).toMatchObject({ step: 1, design: { kind: "tiller" } });
    save.deepest = 7;
    save.clawWon = true;
    expect(townRoom(save)).toBe(12);
    save.defenseWon = true;
    expect(townRoom(importSave(exportSave(save))!)).toBe(14);
    expect(townRoom(parseSave('{"version":2,"clawWon":"false","defenseWon":1}'))).toBe(8);
  });

  it("lets a full crew drive every possible machine at once", () => {
    const world = newWorld();
    for (const { kind } of DESIGNS) {
      for (let i = 0; i < maxCopies(kind); i++) makeMachine(world, kind, 9, 8);
    }
    const room = townRoom({ deepest: 1, defenseWon: true, clawWon: true });
    const drivers = driverLevels(Array.from({ length: room }, () => ({ home: "emerald", level: 1 })));
    const excavators = driverLevels([{ home: "muddy", level: 1 }, { home: "muddy", level: 1 }], "muddy");
    stepWorld(world, { drivers, excavators, dwarfs: 1 }, NO_BOOSTS, 0.1, 10);
    expect(world.machines).toHaveLength(14);
    expect(world.machines.every(m => m.driver === 1)).toBe(true);
  });

  it("gives unowned costumes without charging stars or replacing the worn one", () => {
    const save = newSave();
    save.clothes.bunny = ["candy"];
    save.wearing.bunny = { color: "candy" };
    const prizes = costumePrizes(["bunny"], save.clothes);
    expect(prizes).toHaveLength(6);
    expect(new Set(prizes.map(p => p.itemId)).size).toBe(prizes.length);
    for (let i = 0; i < CLOTHES.length; i++) {
      const prize = costumePrizes(["bunny"], save.clothes)[0];
      if (!prize) break;
      const { kindId, itemId } = prize;
      expect(kindId).toBe("bunny");
      expect(unlockClothingItem(save.clothes, kindId, itemId, 0).unlocked).toBe(false);
      const win = unlockClothingItem(save.clothes, kindId, itemId, 0, "claw");
      expect(win.unlocked).toBe(true);
      expect(win.wishStars).toBe(0);
      save.clothes = win.owned;
    }
    const restored = importSave(exportSave(save))!;
    expect(costumePrizes(["bunny"], restored.clothes)).toEqual([]);
    expect(restored.wearing.bunny).toEqual({ color: "candy" });
    expect(restored.clothes.bunny).toHaveLength(CLOTHES.length - 1);
  });
});
