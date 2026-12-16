import { describe, expect, it } from "vitest";
import {
  delivered, newQuarries, parseQuarries, quarryRates, QUARRIES, recordShift, SHIFT, stepQuarries, survey,
} from "./quarry";

// Achievable 4-load routes, including shared trunks, avoiding every rock.
const gold = [
  [".......", "Gdbbbbb", "..##..L", "..#...r", "...Gdrr"],
  ["GdbbbdG", ".##b##.", "...b...", "..#b#..", "...L..."],
  ["G..bbdG", "d.#b#..", "Lbbb#..", "r##....", "rrdG..."],
  ["bbLbbbb", "b###.#b", "b...#.b", "bbbd#.d", "Gd.G..G"],
  ["G..Gd..", "dbbbb#.", ".##.bbL", "dbbbb#.", "G..Gd.."],
].map(rows => rows.join(""));
const partial = [".......", "Gdrrrrr", "..##..L", "..#....", "...G..."].join("");

describe("Machine mining shifts", () => {
  it("allows the full advertised rate at every depth", () => {
    const state = newQuarries();
    for (const [index, q] of QUARRIES.entries()) {
      const layout = gold[index]!;
      const result = survey(q, layout);
      expect(result.rank, q.name).toBe("Gold");
      expect(result.trips.every(t => delivered(t, SHIFT) === 4)).toBe(true);
      expect(recordShift(state, index, layout, q.depth, SHIFT)).toBe(true);
    }
    const rates = quarryRates(state);
    const minute = stepQuarries(state, 120);
    expect(minute.gems.length).toBe(rates.gems * 2);
    expect(minute.helium).toBe(rates.helium * 2);
    for (const q of QUARRIES) expect(minute.gems.filter(level => level === q.color)).toHaveLength(2 * q.rates.gems);
  });

  it("starts with no imports and pays the first map progressively up to its cap", () => {
    const state = newQuarries();
    expect(stepQuarries(state, 7200)).toEqual({ gems: [], metal: 0, helium: 0, dirt: 0 });
    expect(recordShift(state, 0, partial, 0, SHIFT)).toBe(true);
    expect(quarryRates(state).gems).toBe(4.5);
    expect(recordShift(state, 0, gold[0]!, 1, SHIFT)).toBe(true);
    expect(recordShift(state, 0, partial, 1, SHIFT)).toBe(false);
    expect(stepQuarries(state, 60)).toEqual({ gems: Array(12).fill(1), metal: 3, helium: 1, dirt: 6 });
  });

  it("rejects unfinished, locked, unproductive and incompatible shifts", () => {
    const state = newQuarries();
    const q = QUARRIES[0]!;
    expect(recordShift(state, 0, gold[0]!, 1, SHIFT - .01)).toBe(false);
    expect(recordShift(state, 1, gold[1]!, 1, SHIFT)).toBe(false);
    for (const board of [q.board, partial.replace("r", "."), partial.replace("r", "b"),
        partial.replace("#", "."), partial.replace("...", "..d"), gold[0]!.replace("r", "b")]) {
      expect(recordShift(state, 0, board, 1, SHIFT)).toBe(false);
    }
    expect(state).toEqual(newQuarries());
  });

  it("preserves fractional imports through upgrades and reloads, recalculating submitted scores", () => {
    const state = newQuarries();
    recordShift(state, 0, partial, 1, SHIFT);
    expect(stepQuarries(state, 10).gems).toEqual([]);
    state.best[0]!.loads = 500;
    const restored = parseQuarries(JSON.parse(JSON.stringify(state)));
    expect(restored.best[0]!.loads).toBe(3);
    expect(recordShift(restored, 0, gold[0]!, 1, SHIFT)).toBe(true);
    expect(stepQuarries(restored, 1.25).gems).toEqual([1]);
    expect(stepQuarries(restored, -1).gems).toEqual([]);
    expect(stepQuarries(restored, Infinity).gems).toEqual([]);
    expect(parseQuarries({ best: [{ board: "?" }] })).toEqual(newQuarries());
  });
});
