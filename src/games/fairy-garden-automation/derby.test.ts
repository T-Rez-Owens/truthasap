import { describe, it, expect } from "vitest";
import { brief, judge, readDerby, runner, record, singers, roster, step, tap, type Car } from "./derby";
import { newSave, parseSave, exportSave, importSave } from "./save";

const initial = readDerby(null);
function drive(c: Car, skill?: number, manual = false) {
  const r = runner(c);
  if (manual) tap(r, 0);
  for (let i = 0; i < 3000 && !r.finish; i++) {
    if (manual && ((r.marks.length === 1 && r.x >= 48) || (r.marks.length === 2 && r.x >= 108)))
      tap(r, r.time);
    step(r, 1 / 120, skill);
  }
  return r;
}
describe("Petrified Wood Derby", () => {
  it("migrates old and damaged saves", () => {
    const { derby, ...old } = newSave();
    expect(parseSave(JSON.stringify(old)).derby).toEqual(initial);
    expect(readDerby({ year: -1, wins: ["bogus"], car: { body: 88 }, arch: { inlay: "oops" } })).toEqual(
      initial,
    );
  });
  it("judges each year's gate and keeps symmetry meaningful", () => {
    for (let i = 1; i <= 12; i++) expect(judge(brief(i), i).score).toBe(100);
    const a = brief(1);
    a.inlay[0] = 2;
    a.shape = 0;
    expect(judge(a, 1).won).toBe(false);
  });
  it("supports five distinct friends without duplicate parts", () => {
    const d = readDerby({ friends: ["lantern", "tinker", "lantern"] });
    expect(singers(d, ["tinker", "bunny"])).toHaveLength(2);
    expect(
      singers(
        d,
        roster.map((r) => r.id),
      ),
    ).toHaveLength(5);
  });
  it("grants friendship even on defeat, never on abandonment", () => {
    const r = runner(initial.car),
      bot = drive(roster[0]!, 1);
    expect(record(initial, "tinker", r, bot)).toBe(initial);
    const d = record(initial, "tinker", drive(initial.car), bot);
    expect(d.wins).toEqual([]);
    expect(d.friends).toEqual(["tinker"]);
  });
  it("rejects spam and early starts", () => {
    const r = runner(initial.car);
    tap(r, -2);
    expect(r.marks).toHaveLength(0);
    tap(r, 0);
    tap(r, 0);
    expect(r.marks).toEqual([1]);
  });
  it("each build rolls to the finish and a tuned car can beat all five rivals", () => {
    const times = new Set();
    for (let body = 0; body < 3; body++)
      for (let wheels = 0; wheels < 3; wheels++)
        for (let weight = 0; weight < 3; weight++) {
          const r = drive({ body, wheels, weight, paint: 0 }, undefined, true);
          expect(r.split).toHaveLength(3);
          expect(r.finish).toBeGreaterThan(0);
          times.add(r.finish);
        }
    expect(times.size).toBeGreaterThan(20);
    const tuned = drive({ body: 1, wheels: 1, weight: 2, paint: 4 }, undefined, true);
    let d = initial;
    for (const rival of roster) {
      const bot = drive(rival, rival.skill);
      expect(tuned.finish).toBeLessThan(bot.finish);
      d = record(d, rival.id, tuned, bot);
    }
    expect(d.wins).toHaveLength(5);
    const save = newSave();
    save.derby = d;
    expect(importSave(exportSave(save))?.derby).toEqual(d);
  });
});
