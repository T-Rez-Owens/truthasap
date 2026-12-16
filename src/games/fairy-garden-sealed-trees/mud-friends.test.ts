import { describe, expect, it } from "vitest";
import { CREATURE_KINDS, findCreatureKind, mudFriend, pickCreatureKind, recruitKind } from "./creatures";
import { availableHauler } from "./delivery";
import { freshMeadow, tapMud } from "./meadow";
import { BALLOON_SPOTS } from "./palette";
import { parseSave } from "./save";
import { newWorld, syncWalkers } from "./world";

describe("Mud Valley friends", () => {
  it("reserves the pit for mud and wetland species even when an old town label is wrong", () => {
    expect(CREATURE_KINDS.filter(kind => mudFriend(kind.id)).map(kind => kind.id)).toEqual([
      "piglet", "duckling", "hippo", "turtle", "otter", "odney",
    ]);
    expect(mudFriend(undefined)).toBe(false);
    expect(mudFriend("mystery")).toBe(false);
    const old = parseSave(JSON.stringify({
      version: 2, residents: [{ id: 1, kind: "hedgehog", level: 4, home: "muddy", spy: true }],
      found: ["hedgehog", "otter"],
    }));
    expect(old.residents).toEqual([{ id: 1, kind: "hedgehog", level: 4, spy: true }]);
    expect(old.found).toEqual(["hedgehog", "otter"]);
    expect(findCreatureKind(old.residents[0]!.kind).home).toBe("emerald");
  });

  it("refuses stale, unknown and locked recruits before purchase", () => {
    expect(recruitKind("muddy", "hedgehog", 6)).toBeUndefined();
    expect(recruitKind("emerald", "hedgehog", 1)?.id).toBe("hedgehog");
    expect(recruitKind("muddy", "hippo", 0)).toBeUndefined();
    expect(recruitKind("muddy", "hippo", 1)?.id).toBe("hippo");
    expect(recruitKind("emerald", "unknown", 6)).toBeUndefined();
  });

  it("lets a Hippo roll and haul mud while excluding a mislabeled Hedgehog", () => {
    const meadow = freshMeadow();
    meadow.dirt = 2;
    const world = newWorld(meadow);
    syncWalkers(world, [
      { id: 1, kind: "hedgehog", home: "muddy", level: 4 },
      { id: 2, kind: "hippo", home: "muddy", level: 1 },
    ], () => 0);
    expect(availableHauler(world)?.kind).toBe("hippo");
    expect(tapMud(world, 1, [])).toBe(false);
    expect(tapMud(world, 2, [])).toBe(true);
    expect([meadow.dirt, meadow.mud]).toEqual([1, 1]);
  });

  it("keeps every stall in its own town even with damaged gem progress or an old portrait", () => {
    for (const town of BALLOON_SPOTS) {
      for (const best of [NaN, Infinity, -1, 0, 1, 6]) {
        for (const roll of [0, .2, .4, .6, .8, 1]) {
          const offer = pickCreatureKind(town, best, ["hedgehog"], () => roll, "hedgehog");
          expect(offer.home).toBe(town);
          expect(offer.unlockGem).toBeLessThanOrEqual(Number.isFinite(best) ? Math.max(best, 0) : 0);
          expect(recruitKind(town, offer.id, best)).toBe(offer);
        }
      }
    }
  });
});
