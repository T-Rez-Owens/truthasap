import { describe, expect, it } from "vitest";
import { findCreatureKind } from "./creatures";
import { exportSave, importSave, parseSave } from "./save";
import { costumePrizes, equipClothingItem, isWearing, clothingPrice, unlockClothingItem, wearOutfit, wearClothingItem } from "./clothes";

const bunny = findCreatureKind("bunny");
const legacy = (id: string) => parseSave(JSON.stringify({
  version: 2, skins: { bunny: [id] }, wearing: { bunny: id },
}));

describe("Friend book wardrobe", () => {
  it("migrates Classic, Candy cane and Holiday without changing the old look", () => {
    expect(wearOutfit(bunny, legacy("classic").wearing.bunny)).toEqual(bunny);
    const cane = wearOutfit(bunny, legacy("candycane").wearing.bunny);
    expect(cane).toEqual({ ...bunny, body: "#fff6f6", accent: "#e8364b", candyCane: true });
    expect(wearClothingItem(bunny, "candycane")).toEqual(cane);
    const holiday = legacy("jolly");
    const reloaded = importSave(exportSave(holiday))!;
    expect(reloaded.clothes).toEqual(holiday.clothes);
    expect(reloaded.wearing).toEqual(holiday.wearing);
    expect(holiday.clothes.bunny).toEqual(expect.arrayContaining(["jolly", "santa", "candycane"]));
    expect(wearOutfit(bunny, holiday.wearing.bunny)).toEqual({ ...bunny, santaHat: true, candyCane: true });
    expect(wearClothingItem(bunny, "jolly")).toEqual(wearOutfit(bunny, holiday.wearing.bunny));
  });

  it("equips only owned items, combines all three slots, and resets to Classic", () => {
    const save = legacy("moonlight");
    const owned = ["moonlight", "crown", "wand"];
    save.clothes.bunny = owned;
    const withHat = equipClothingItem(save.wearing.bunny!, owned, "crown");
    const complete = equipClothingItem(withHat, owned, "wand");
    expect(equipClothingItem(complete, owned, "santa")).toEqual(complete);
    expect(equipClothingItem(complete, owned, "jolly")).toEqual(complete);
    expect(wearOutfit(bunny, complete)).toMatchObject({ body: "#8f8ff0", starCrown: true, bloomWand: true });
    expect(owned.every(id => isWearing(complete, id))).toBe(true);
    save.wearing.bunny = complete;
    expect(importSave(exportSave(save))?.wearing.bunny).toEqual(complete);
    expect(equipClothingItem(complete, owned, "classic")).toEqual({});
    expect(owned).toEqual(["moonlight", "crown", "wand"]);
  });

  it("removes unowned items and invalid slot assignments on load", () => {
    const save = parseSave(JSON.stringify({
      version: 2, clothes: { bunny: ["crown", "wand", "bogus"] },
      wearing: { bunny: { hat: "wand", color: "golden", hand: "wand" }, piglet: "crown" },
    }));
    expect(save.wearing).toEqual({ bunny: { hand: "wand" } });
    expect(save.clothes).toEqual({ bunny: ["crown", "wand"] });
  });

  it("grants Holiday from its parts without extra payment or duplicate prizes", () => {
    const first = unlockClothingItem({}, "bunny", "santa", 3);
    expect(first.wishStars).toBe(1);
    expect(clothingPrice(first.owned.bunny!, "jolly")).toBe(1);
    const last = unlockClothingItem(first.owned, "bunny", "candycane", first.wishStars);
    expect(last.wishStars).toBe(0);
    expect(last.owned.bunny).toContain("jolly");
    const pieces = ["santa", "candycane"];
    expect(clothingPrice(pieces, "jolly")).toBe(0);
    expect(equipClothingItem({}, pieces, "jolly")).toEqual({ hat: "santa", hand: "candycane" });
    for (const owned of [pieces, ["jolly"]]) {
      const pool = costumePrizes(["bunny", "bunny"], { bunny: owned });
      expect(pool.some(p => [...pieces, "jolly"].includes(p.itemId))).toBe(false);
      expect(unlockClothingItem({ bunny: owned }, "bunny", "jolly", 5)).toMatchObject({ unlocked: false, wishStars: 5 });
    }
  });

  it("grants both pieces when the claw awards Holiday and leaves stars intact", () => {
    const win = unlockClothingItem({}, "bunny", "jolly", 4, "claw");
    expect(win.wishStars).toBe(4);
    expect(win.owned.bunny).toEqual(expect.arrayContaining(["santa", "candycane", "jolly"]));
    const dyed = equipClothingItem({ color: "golden" }, [...win.owned.bunny!, "golden"], "candycane");
    expect(dyed).toEqual({ color: "golden", hand: "candycane" });
  });
});
