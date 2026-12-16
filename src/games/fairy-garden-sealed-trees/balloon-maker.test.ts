import { expect, it } from "vitest";
import { BALLOON_COSTS, balloonYield, craftBalloons, MAX_EMPTY_BALLOONS } from "./monsters";
import { exportSave, importSave, newSave, parseSave } from "./save";

it("improves each three sparkles from one to four balloons and saves the rank", () => {
  expect(parseSave('{"version":2}').balloonRank).toBe(0);
  for (let rank = 0; rank <= BALLOON_COSTS.length; rank++) {
    const save = importSave(exportSave({ ...newSave(), balloonRank: rank }))!;
    let supply = { parts: 0, empty: 0, made: 0 };
    for (let i = 0; i < 3; i++) {
      supply = craftBalloons(supply.parts + balloonYield(save.balloonRank), supply.empty);
    }
    expect(supply).toMatchObject({ parts: 0, empty: rank + 1 });
  }
});

it("keeps overflow until a slot opens, with no double counting on reload", () => {
  const full = craftBalloons(2 + balloonYield(3), MAX_EMPTY_BALLOONS);
  expect(full.parts).toBe(6);
  const restored = importSave(exportSave({ ...newSave(), balloonRank: 3, emptyBalloons: full.empty, balloonParts: full.parts }))!;
  const refill = craftBalloons(restored.balloonParts, restored.emptyBalloons - 1);
  expect(refill).toEqual({ parts: 3, empty: MAX_EMPTY_BALLOONS, made: 1 });
});
