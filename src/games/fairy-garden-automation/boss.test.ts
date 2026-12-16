import { describe, expect, it } from "vitest";
import { ROCK, SPARKLE, START_COL, TUNNEL, cellAt, createDigRound, pumpDig, stepDig } from "./dig";
import {
  BOSSES, BOSS_LEVEL, PARTS_PER_BALLOON, bossAtDepth, bossPumps, findMonsterKind,
  findTriples, mergeTriple, nextBossDepth, nextCrabbyDepth, readBalloon, releaseTriple,
} from "./monsters";

function arena(depth: number) {
  const state = createDigRound(depth, () => 0.5, 3, { kinds: [], bossPumps: bossPumps(depth, 0) });
  const boss = state.monsters[0]!;
  Object.assign(state.player, { x: boss.x - 2, tx: boss.x - 2, y: boss.y, ty: boss.y, facing: "right" });
  return { state, boss };
}

describe("the mine boss rotation", () => {
  it("previews strictly later encounters, including the next crab rematch", () => {
    expect(bossAtDepth(0)).toBeNull();
    expect(bossAtDepth(4)).toBeNull();
    expect([1, 2, 3, 6, 11, 12, 20].map(nextBossDepth)).toEqual([3, 3, 6, 9, 12, 15, 21]);
    expect([1, 2, 3, 6, 11, 12, 20].map(nextCrabbyDepth)).toEqual([3, 3, 12, 12, 12, 21, 21]);
    expect([3, 6, 9, 12].map((depth) => bossPumps(depth, 2))).toEqual([14, 12, 16, 14]);
  });

  it.each([
    [3, "crabby", 10], [6, "flutterquartz", 12], [9, "mossback", 16],
    [12, "crabby", 10], [15, "flutterquartz", 12], [18, "mossback", 16],
  ] as const)("lets you catch and clear depth %i", (depth, kind, pumps) => {
    const { state, boss } = arena(depth);
    expect(boss).toMatchObject({ kind, boss: true, needed: pumps, level: BOSS_LEVEL });
    expect(boss.y).toBeGreaterThanOrEqual(5);
    for (let x = boss.x - 2; x <= boss.x + 2; x++) expect(cellAt(state, x, boss.y)).toBe(TUNNEL);
    for (let i = 1; i < pumps; i++) expect(pumpDig(state, 1, 1)[0]?.kind).toBe("pump");
    expect(pumpDig(state, 1, 1)[0]?.kind).toBe("inflated");
    const events = Array.from({ length: 150 }, () => stepDig(state, { dir: null }, 0.05)).flat();
    expect(events.map((event) => event.kind)).toEqual(["balloon", "cleared"]);
    expect(events[0]).toMatchObject({ boss: true, balloon: { kind, level: BOSS_LEVEL } });
    expect(state.phase).toBe("cleared");
  });

  it("lets the moth dart faster while the turtle squeezes air out when pumping stops", () => {
    const { state, boss } = arena(6);
    const start = boss.x;
    for (let tick = 0; tick < 8; tick++) stepDig(state, { dir: null }, 0.05);
    expect(start - boss.x).toBeCloseTo(1);
    const turtle = arena(9);
    pumpDig(turtle.state, 4);
    for (let tick = 0; tick < 18; tick++) stepDig(turtle.state, { dir: null }, 0.05);
    expect(turtle.boss.inflate).toBe(2);
  });

  it("keeps repeat catches as boss trophies through reload and excludes them from triples", () => {
    for (const kind of BOSSES) {
      const item = { kind: kind.id, level: BOSS_LEVEL };
      expect(findMonsterKind(kind.id)).toEqual(kind);
      expect(readBalloon({ kind: kind.id, level: 1 })).toEqual(item);
      expect(readBalloon(kind.body)).toEqual(item);
      const basket = [item, item, item];
      expect(findTriples(basket)).toEqual([]);
      expect(mergeTriple(basket, item)).toBeNull();
      expect(releaseTriple(basket, item, {})).toBeNull();
    }
  });

  it("guarantees parts for every spawned critter even after digging pockets in solid ore", () => {
    let seed = 7;
    const seeded = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const random of [() => 0, () => 0.5, seeded]) {
      for (const depth of [1, 3, 6, 9, 12, 244, 999]) {
        const state = createDigRound(depth, random, 3, { bossPumps: bossPumps(depth, 0) });
        const parts = state.cells.filter((cell) => cell === SPARKLE).length;
        expect(parts).toBeGreaterThanOrEqual(state.monsters.length * PARTS_PER_BALLOON);
        expect(cellAt(state, START_COL + 1, 1)).toBe(ROCK);
        expect(state.monsters.filter((m) => m.boss)).toHaveLength(bossAtDepth(depth) ? 1 : 0);
      }
    }
  });
});
