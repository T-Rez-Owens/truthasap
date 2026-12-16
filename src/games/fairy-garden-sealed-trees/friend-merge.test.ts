import { expect, it } from "vitest";
import { canMergeFriends, mergedLevel, driverLevels } from "./abilities";
import { newSave, parseSave } from "./save";

it("keeps merging the same kind past five, retaining the stronger level and driver speed on reload", () => {
  const a = { id: 1, kind: "bunny", level: 5 };
  const b = { id: 2, kind: "bunny", level: 5 };
  expect(canMergeFriends(a, b)).toBe(true);
  expect(canMergeFriends(a, a)).toBe(false);
  expect(canMergeFriends(a, { ...b, kind: "unicorn" })).toBe(false);
  a.level = mergedLevel(a.level, b.level);
  expect(a.level).toBe(6);
  expect(canMergeFriends(a, b)).toBe(true);
  expect(mergedLevel(b.level, a.level)).toBe(7);
  const save = parseSave(JSON.stringify({ ...newSave(), residents: [{ ...a, level: 25 }] }));
  expect(save.residents[0]?.level).toBe(25);
  expect(driverLevels([{ home: "emerald", level: 25 }])).toEqual([25]);
});
