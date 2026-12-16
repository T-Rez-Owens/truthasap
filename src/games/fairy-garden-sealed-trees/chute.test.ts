import { describe, expect, it } from "vitest";
import { MAX_CHUTE, chuteAction, chuteSetting, mergeInChute } from "./chute";
import { sparkleOf } from "./economy";
import { TOP_GEM } from "./palette";
import { exportSave, importSave, newSave, parseSave } from "./save";

describe("gem chute", () => {
  it("speeds up twice before it learns to merge", () => {
    expect(chuteSetting(0).interval).toBe(0.9);
    expect(chuteSetting(1).interval).toBe(1 / 4);
    expect(chuteSetting(2).interval).toBe(1 / 12);
    for (const rank of [0, 1, 2]) {
      expect(chuteAction([3], rank, 2)).toEqual({ kind: "launch", level: 0 });
    }
    expect(chuteAction([3], MAX_CHUTE, 0)).toEqual({ kind: "launch", level: 0 });
  });

  it("merges triples first without consuming spare gems or losing sparkle", () => {
    const tray = [11, 0, 0];
    for (const level of [0, 0, 0, 1]) {
      expect(chuteAction(tray, MAX_CHUTE, -1)).toEqual({ kind: "merge", level });
      expect(mergeInChute(tray, level)).toBe("merge");
    }
    expect(tray).toEqual([2, 0, 1]);
    expect(sparkleOf([0, 0, 2])).toBe(11);
    expect(chuteAction(tray, MAX_CHUTE, -1)).toEqual({ kind: "launch", level: 0 });
    expect(chuteAction(tray, MAX_CHUTE, 2)).toEqual({ kind: "launch", level: 2 });
    expect(chuteAction(tray, MAX_CHUTE, 3)).toBeNull();
    expect(mergeInChute(tray, 0)).toBeNull();
  });

  it("can hold for rainbows or use exactly three for a wish", () => {
    const tray = newSave().gemsToPlace.map(() => 0);
    tray[TOP_GEM] = 4;
    expect(chuteAction(tray, MAX_CHUTE, TOP_GEM)?.kind).toBe("launch");
    expect(chuteAction(tray, MAX_CHUTE, TOP_GEM + 1)?.kind).toBe("merge");
    expect(mergeInChute(tray, TOP_GEM)).toBe("wish");
    expect(tray[TOP_GEM]).toBe(1);
    expect(tray).toHaveLength(TOP_GEM + 1);
  });

  it("defaults old saves to the starter chute and preserves earned upgrades", () => {
    expect(parseSave('{"version":2}').chuteRank).toBe(0);
    expect(parseSave('{"version":2,"chuteRank":99}').chuteRank).toBe(0);
    const save = { ...newSave(), chuteRank: MAX_CHUTE, chuteTarget: 4 };
    expect(importSave(exportSave(save))).toMatchObject({ chuteRank: MAX_CHUTE, chuteTarget: 4 });
  });
});
