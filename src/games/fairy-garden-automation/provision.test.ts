import { describe, expect, it } from "vitest";
import { freshMeadow } from "./meadow";
import { minerRate, minerStatus, newProvision, parseProvision, stepMiners } from "./provision";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { newWorld } from "./world";

function supplied(count = 50) {
  const meadow = freshMeadow();
  meadow.dirt = count;
  const world = newWorld(meadow);
  world.picnic.food = count;
  return world;
}

const empty = { gems: [], metal: 0, helium: 0 };

describe("Provisioned dwarf mining", () => {
  it("only delivers a load when grass and mined dirt are both available", () => {
    const world = supplied(0);
    world.picnic.food = 3;
    expect(stepMiners(world, 600, 1)).toEqual(empty);
    expect(world.picnic.food).toBe(3);
    expect(minerStatus(world, 1)).toContain("Dig");
    world.meadow!.dirt = 3;
    expect(stepMiners(world, 5, 1)).toEqual(empty);
    expect(minerStatus(world, 1)).toBe("6 loads/min · 50% to Pink");
    expect(stepMiners(world, 5, 1)).toEqual({ gems: [0], metal: 1, helium: 0 });
    expect(world.picnic.food).toBe(2);
    expect(world.meadow!.dirt).toBe(2);
    expect(stepMiners(world, 10, 1)).toEqual({ gems: [1], metal: 1, helium: 0 });
    expect(minerStatus(world, 1)).toContain("Emerald + helium");
    expect(stepMiners(world, 10, 1)).toEqual({ gems: [3], metal: 1, helium: 1 });
    expect(world.picnic.food).toBe(0);
    expect(world.meadow!.dirt).toBe(0);
    world.meadow!.dirt = 8;
    expect(stepMiners(world, 600, 12)).toEqual(empty);
    expect(world.meadow!.dirt).toBe(8);
    expect(minerStatus(world, 1)).toContain("Harvest grass");
  });

  it("preserves partial work and dirt while paused or assigned to construction", () => {
    const world = supplied();
    stepMiners(world, 4, 1);
    expect(stepMiners(world, 60, 0)).toEqual(empty);
    expect(minerStatus(world, 0)).toContain("free dwarf");
    world.provision.enabled = false;
    expect(stepMiners(world, 60, 2)).toEqual(empty);
    expect(minerStatus(world, 2)).toContain("paused");
    expect(world.provision.progress).toBeCloseTo(.4);
    expect(world.meadow!.dirt).toBe(50);
    expect(world.picnic.food).toBe(50);
    world.provision.enabled = true;
    expect(stepMiners(world, 3, 2).metal).toBe(1);
  });

  it("stops spending at the tray or supply limit without crediting idle time", () => {
    const world = supplied(4);
    expect(stepMiners(world, 1000, 5, 2)).toEqual({ gems: [0, 1], metal: 2, helium: 0 });
    expect(stepMiners(world, 1000, 5, 0)).toEqual(empty);
    expect(minerStatus(world, 5, 0)).toContain("Tray full");
    expect(world.picnic.food).toBe(2);
    expect(world.meadow!.dirt).toBe(2);
    expect(stepMiners(world, 9, 1)).toEqual(empty);
    world.picnic.food = 9;
    expect(stepMiners(world, 30, 1)).toEqual({ gems: [3, 0], metal: 2, helium: 1 });
    expect(world.provision.progress).toBe(0);
    expect(world.picnic.food).toBe(7);
    expect(world.meadow!.dirt).toBe(0);
  });

  it("adds native seams after crossing and uses depth to boost displayed and actual rates", () => {
    const world = supplied();
    world.meadow!.depth = 6;
    expect(minerRate(world, 2)).toBe(18);
    expect(minerStatus(world, 2)).toContain("18 loads/min");
    expect(stepMiners(world, 60, 2).gems).toEqual(Array(6).fill([0, 1, 3]).flat());
    world.opened = 1;
    expect(stepMiners(world, 40, 1).gems).toEqual([3, 4, 0, 1, 3, 4]);
    world.opened = 31;
    expect(stepMiners(world, 80, 1, 8).gems).toEqual([0, 1, 3, 4, 3, 2, 5, 6]);
  });

  it("delivers the same gems and helium after a mid-cycle save or a single elapsed step", () => {
    const fast = supplied();
    let frames = supplied();
    const expected = stepMiners(fast, 103, 2);
    const results = { gems: [] as number[], metal: 0, helium: 0 };
    for (let i = 0; i < 1030; i++) {
      if (i === 145) frames = loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(frames)))));
      const reward = stepMiners(frames, .1, 2);
      results.gems.push(...reward.gems);
      results.metal += reward.metal;
      results.helium += reward.helium;
    }
    expect(results).toEqual(expected);
    expect(results.helium).toBe(6);
    expect(frames.provision.progress).toBeCloseTo(fast.provision.progress);
    expect(frames.provision.cycles).toBe(20);
    expect(frames.picnic.food).toBe(fast.picnic.food);
    expect(frames.meadow!.dirt).toBe(fast.meadow!.dirt);
  });

  it("restores safe defaults on older or malformed saves and retains a disabled toggle", () => {
    for (const raw of [undefined, null, [], { cycles: Infinity, progress: 1 }, { cycles: -1, progress: NaN }]) {
      expect(parseProvision(raw)).toEqual(newProvision());
    }
    expect(parseProvision({ enabled: false, cycles: 7, progress: .33 }))
      .toEqual({ enabled: false, cycles: 7, progress: .33 });
    const old = loadWorld(parseWorld({ metalT: .45 }));
    expect(old.provision).toEqual({ enabled: true, progress: .45, cycles: 0 });
  });
});
