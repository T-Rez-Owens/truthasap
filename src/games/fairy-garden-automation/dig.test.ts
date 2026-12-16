import { describe, expect, it } from "vitest";
import { CREATURE_KINDS, findCreatureKind } from "./creatures";
import {
  DIRT, ORE, ROCK, SPARKLE, START_COL, TUNNEL, cellAt, cellIndex, createDigRound,
  findHoseTarget, moveRock, placeDirt, pumpDig, setDuo, stepDig,
  type DigInput, type DigState, type Mover,
} from "./dig";
import { MineInput } from "./mine-input";

const random = () => 0.5;
const shaft = START_COL;

function round(duo = true) {
  return createDigRound(1, random, 3, { duo, kinds: ["grumpling"] });
}

function at(mover: Mover, x: number, y: number) {
  Object.assign(mover, { x, y, tx: x, ty: y, facing: "down" });
}

function walk(state: DigState, input: DigInput) {
  for (let i = 0; i < 6; i++) stepDig(state, input, 0.05, random);
}

describe("the two-player mine", () => {
  it("keeps both players' directions independent, including key releases and blur", () => {
    const input = new MineInput();
    input.key("ArrowDown", true, true);
    input.key("D", true, true);
    input.key("s", true, true);
    input.key("S", false, true);
    const state = round();
    walk(state, input);
    expect(state.player).toMatchObject({ x: shaft, y: 1 });
    expect(state.fairy).toMatchObject({ x: shaft, y: 0 });
    input.key("ArrowDown", false, true);
    expect(input.dir).toBeNull();
    expect(input.fairyDir).toBe("right");
    input.reset();
    expect(input.fairyDir).toBeNull();
    input.key("w", true, false);
    expect(input.dir).toBe("up");
  });

  it("only the miner can excavate and collect resources", () => {
    const state = round();
    state.cells[cellIndex(shaft, 3)] = ORE;
    state.cells[cellIndex(shaft, 4)] = SPARKLE;
    for (let i = 0; i < 4; i++) walk(state, { dir: "down", fairyDir: "down" });
    expect(state.fairy?.y).toBe(0);
    expect(state.player.y).toBe(4);
    expect(state).toMatchObject({ ore: 1, sparkles: 1, dirt: 2 });
    expect(placeDirt(state)).toBe(true);
    expect(cellAt(state, shaft, 3)).toBe(DIRT);
    expect(placeDirt(state)).toBe(false);
    walk(state, { dir: "up" });
    expect(state).toMatchObject({ ore: 1, sparkles: 1, dirt: 2 });
  });

  it("uses the fairy's hose while the miner digs and breaks the line if sealed", () => {
    const state = round();
    const target = state.monsters[0]!;
    at(target, shaft, 3);
    state.cells[cellIndex(shaft, 3)] = TUNNEL;
    expect(findHoseTarget(state)).toBeUndefined();
    at(state.fairy!, shaft, 0);
    expect(pumpDig(state, 1, 0)[0]?.kind).toBe("noBalloon");
    expect(pumpDig(state)[0]?.kind).toBe("pump");
    walk(state, { dir: "down" });
    walk(state, { dir: "down" });
    expect(state.hoseTarget).toBe(target.id);
    state.dirt = 1;
    expect(placeDirt(state)).toBe(true);
    expect(state.hoseTarget).toBeNull();
    expect(pumpDig(state)[0]?.kind).toBe("miss");
  });

  it("reserves both ends of moving actors' steps and keeps the surface open", () => {
    const state = round();
    state.dirt = 1;
    at(state.player, shaft, 1);
    expect(placeDirt(state)).toBe(false);
    at(state.player, shaft, 2);
    Object.assign(state.fairy!, { x: shaft, tx: shaft, y: 0.1, ty: 1 });
    expect(placeDirt(state)).toBe(false);
    at(state.fairy!, shaft - 1, 0);
    Object.assign(state.monsters[0]!, { x: shaft, tx: shaft, y: 1.9, ty: 2 });
    expect(placeDirt(state)).toBe(false);
    expect(state.dirt).toBe(1);
  });

  it("shares one heart loss for a hit and respawns both players", () => {
    const state = round();
    at(state.fairy!, shaft, 2);
    at(state.monsters[0]!, shaft, 2);
    stepDig(state, { dir: null }, 0.05, random);
    expect(state.hearts).toBe(2);
    expect(state.fairy?.y).toBe(0);
    expect(state.player.y).toBe(0);
    expect(state.invulnerable).toBeGreaterThan(0);
  });

  it("preserves solo pump power, rewards, and a single level clear", () => {
    const state = round(false);
    at(state.monsters[0]!, shaft, 2);
    expect(pumpDig(state, 2)[0]?.kind).toBe("pump");
    setDuo(state, true);
    expect(state.hoseTarget).toBeNull();
    setDuo(state, false);
    expect(pumpDig(state, 2)[0]?.kind).toBe("inflated");
    const events = Array.from({ length: 40 }, () => stepDig(state, { dir: null }, 0.05, random)).flat();
    expect(events.map((event) => event.kind)).toEqual(["balloon", "cleared"]);
    expect(state.balloons).toEqual([{ kind: "grumpling", level: 1 }]);
    expect(placeDirt(state)).toBe(false);
  });
});

describe("garden miners", () => {
  it("accepts every garden friend, but only the Unicorn Foal lifts a boulder", () => {
    for (const miner of CREATURE_KINDS) {
      const state = createDigRound(1, random, 3, { miner, kinds: [] });
      walk(state, { dir: "down" });
      walk(state, { dir: "right" });
      expect(state.player.x).toBe(shaft);
      expect(state.miner).toBe(miner);
      expect(moveRock(state)).toBe(miner.id === "unicorn");
    }
  });

  it("carries one rock, preserving it on a blocked drop, then moves it to an open tunnel", () => {
    const state = round();
    state.miner = findCreatureKind("unicorn");
    walk(state, { dir: "down" });
    expect(moveRock(state)).toBe(true);
    expect(cellAt(state, shaft + 1, 1)).toBe(TUNNEL);
    walk(state, { dir: "down" });
    at(state.fairy!, shaft, 1);
    expect(moveRock(state)).toBe(false);
    expect(state.carryingRock).toBe(true);
    at(state.fairy!, shaft, 0);
    expect(moveRock(state)).toBe(true);
    expect(cellAt(state, shaft, 1)).toBe(ROCK);
    expect(state.carryingRock).toBe(false);
  });
});
