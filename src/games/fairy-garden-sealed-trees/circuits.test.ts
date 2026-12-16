import { describe, expect, it } from "vitest";
import { FILL_LIMIT, OPERATORS, RECIPES, SHARES, SIGNALS, circuitStatus, grindOne, readCircuits, routeBatch, routeGem } from "./circuits";
import { GEM_LADDER } from "./palette";

describe("Gem splitters", () => {
  it("keeps every color on the tray path until explicitly enabled", () => {
    const state = readCircuits();
    const tray = GEM_LADDER.map(() => 1);
    tray.forEach((_, level) => expect(routeGem(state, tray, level, 1)).toBe("tray"));
    expect(state.ground).toBe(0);
    expect(state.rules.every(r => r.share === 0 && r.sent === 1)).toBe(true);
    expect(tray).toEqual(GEM_LADDER.map(() => 1));
  });

  it("splits each color independently and resumes the same sequence across saves", () => {
    for (const share of SHARES) {
      let state = readCircuits();
      state.rules[1]!.share = share;
      for (let i = 0; i < 12; i++) {
        const preview = circuitStatus(state, [], 1, 2);
        expect(routeGem(state, [], 1, 2)).toBe(preview.next);
        expect(routeGem(state, [], 2, 2)).toBe("tray");
        if (i % 3 === 0) state = readCircuits(JSON.parse(JSON.stringify(state)));
      }
      expect(state.ground).toBe(12 * share / 100);
      expect(state.rules[1]!.sent).toBe(12 - state.ground);
      expect(state.rules[2]!.sent).toBe(12);
      expect(state.fill).toEqual({ grass: 0, field: state.ground, mud: 0 });
    }
  });

  it("never consumes a blocked load, switches destinations on retry or loses a partial recipe", () => {
    const state = readCircuits();
    const rule = state.rules[3]!;
    rule.share = 50;
    const before = structuredClone(state);
    expect(routeGem(state, [], 3, 0)).toBe("blocked");
    expect(state).toEqual(before);
    expect(routeGem(state, [], 3, 1)).toBe("tray");
    expect(routeGem(state, [], 3, 0)).toBe("ground");
    expect(state.fill.field).toBe(2);
    rule.share = 100;
    state.fill.field = FILL_LIMIT - 1;
    expect(routeGem(state, [], 3, 0)).toBe("blocked");
    expect(routeGem(state, [], 3, 1)).toBe("tray");
    expect(state.fill.field).toBe(FILL_LIMIT - 1);
    state.fill.field--;
    expect(routeGem(state, [], 3, 0)).toBe("ground");
    expect(state.fill.field).toBe(FILL_LIMIT);
  });

  it("checks the live signal per gem and pauses the split when a condition is false", () => {
    const state = readCircuits();
    const rule = state.rules[0]!;
    Object.assign(rule, { signal: "stock", op: ">=", threshold: 4, share: 50 });
    expect(routeGem(state, [4], 0, 1)).toBe("tray");
    expect(routeGem(state, [3], 0, 1)).toBe("tray");
    expect(routeGem(state, [4], 0, 1)).toBe("ground");
    Object.assign(rule, { signal: "room", op: "=", threshold: 0, share: 100 });
    expect(routeGem(state, [], 0, 1)).toBe("tray");
    expect(routeGem(state, [], 0, 0)).toBe("ground");
    Object.assign(rule, { signal: "fill", op: "<", threshold: 3 });
    expect(routeGem(state, [], 0, 0)).toBe("ground");
    expect(routeGem(state, [], 0, 0)).toBe("blocked");
    expect(state.fill.grass).toBe(3);
    state.fill.grass--;
    expect(routeGem(state, [], 0, 0)).toBe("ground");
  });

  it("manually grinds exactly one tray gem at a time and preserves the Auto cycle", () => {
    const state = readCircuits();
    const tray = GEM_LADDER.map(() => 1);
    expect(RECIPES).toHaveLength(tray.length);
    RECIPES.forEach((recipe, level) => {
      const before = state.fill[recipe.kind];
      expect(grindOne(state, tray, level)).toBe(true);
      expect(grindOne(state, tray, level)).toBe(false);
      expect(state.fill[recipe.kind]).toBe(before + recipe.yield);
      expect(state.rules[level]).toMatchObject({ phase: 0, ground: 1, sent: 0 });
    });
    expect(state.ground).toBe(7);
    expect(state.fill).toEqual({ grass: 3, field: 11, mud: 7 });
    tray[0] = 1;
    state.fill.grass = FILL_LIMIT;
    expect(grindOne(state, tray, 0)).toBe(false);
    expect(tray[0]).toBe(1);
  });

  it("disables damaged circuit orders and rejects invalid gem levels", () => {
    const state = readCircuits({ fill: { grass: -5, mud: Infinity, field: FILL_LIMIT + 5 }, ground: 800,
      rules: [null, { share: 101, signal: "always" }, { share: 100, signal: "missing" },
        { share: 100, signal: "stock", op: "<", threshold: NaN }, { share: 50, signal: "room", op: "??", threshold: 2 }] });
    expect(state.rules.every(rule => rule.share === 0)).toBe(true);
    expect(state.fill).toEqual({ grass: 0, field: FILL_LIMIT, mud: 0 });
    expect(state.ground).toBe(0);
    for (const level of [-1, 1.5, 7]) {
      expect(routeGem(state, [], level, 1)).toBe("blocked");
      expect(grindOne(state, [], level)).toBe(false);
    }
  });
});

describe("Bulk splitter", () => {
  it("matches ordered gem routing across every comparison, signal, split, phase and overflow policy", () => {
    for (const signal of SIGNALS) for (const op of OPERATORS) for (const share of SHARES) {
      for (const phase of [0, 1, 2, 3]) for (const overflow of [false, true]) {
        const level = phase + 3;
        const recipe = RECIPES[level]!;
        const start = readCircuits();
        const rule = start.rules[level]!;
        const tray = GEM_LADDER.map(() => 0);
        tray[level] = 3;
        const fill = FILL_LIMIT - 37;
        start.fill[recipe.kind] = fill;
        const threshold = signal === "fill" ? fill + 15 : 12;
        Object.assign(rule, { signal, op, share, threshold, phase });
        const bulk = structuredClone(start);
        const result = routeBatch(bulk, tray, level, 19, 1031, overflow);
        let room = 19;
        let left = 1031;
        while (left) {
          const output = routeGem(start, tray, level, room);
          if (output === "blocked") {
            if (!overflow) break;
            // The condenser accepts this tray output without occupying a slot.
            rule.phase = circuitStatus(start, tray, level, room).phase;
            rule.sent++;
          } else if (output === "tray") {
            tray[level]!++;
            room--;
          }
          left--;
        }
        expect(result).toEqual({ ground: rule.ground, tray: rule.sent, blocked: left });
        expect(bulk).toEqual(start);
      }
    }
  });

  it("stops at the bin cap even for a billion gems, then condenses overflow", () => {
    const state = readCircuits();
    state.rules[4]!.share = 75;
    const quantity = 1_000_000_000;
    const ground = Math.floor(FILL_LIMIT / RECIPES[4]!.yield);
    expect(routeBatch(state, [], 4, 0, quantity, true)).toEqual({ ground, tray: quantity - ground, blocked: 0 });
    expect(state.fill.mud).toBe(ground * RECIPES[4]!.yield);
    expect(state.ground).toBe(ground);
  });

  it("supports a room-sensitive circuit during discharge to the condenser", () => {
    const state = readCircuits();
    Object.assign(state.rules[1]!, { signal: "room", op: "=", threshold: 0, share: 50 });
    const tray = [34];
    const result = routeBatch(state, tray, 1, 6, 100_006, true);
    expect(result).toEqual({ ground: 50_000, tray: 50_006, blocked: 0 });
    expect(tray).toEqual([34]);
  });
});
