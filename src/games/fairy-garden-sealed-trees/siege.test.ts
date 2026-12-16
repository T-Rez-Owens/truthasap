import { stepProjects } from "./passages";
import { syncWalkers } from "./world";
import { recordPeaches } from "./meadow";
import { describe, expect, it } from "vitest";
import { BASE_ROOM, WIN_ROOM, townRoom } from "./abilities";
import { openRoute } from "./atlas";
import { exportSave, importSave, loadWorld, newSave, saveWorld } from "./save";
import { ship } from "./shipping";
import { MAX_HEAT, claimSiege, openHeat } from "./siege";

describe("Siege progress belongs to the world", () => {
  it("retains an older garden's win as Heat 1 without granting an extra town upgrade", () => {
    const legacy = { ...newSave(), defenseWon: true, siegeHeat: undefined };
    const restored = importSave(JSON.stringify(legacy))!;
    expect(restored.siegeHeat).toBe(1);
    expect(openHeat(restored)).toBe(2);
    expect(townRoom(restored)).toBe(BASE_ROOM + WIN_ROOM);
  });

  it("opens a new Heat for the first delivery from a port, without counting it as a win", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    recordPeaches(world.meadow!, 100);
    syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
    expect(openRoute(save.atlas, 0, world, save)).toBe(true);
    stepProjects(save.atlas, world, 60);
    expect(openHeat(save)).toBe(1);
    ship(save, world, save, 12);
    expect(openHeat(save)).toBe(2);
    ship(save, world, save, 12);
    expect(save.atlas.routes[0]!.trips).toBe(2);
    expect(openHeat(save)).toBe(2);
    expect(townRoom(save)).toBe(BASE_ROOM);
    expect(save.siegeHeat).toBe(0);
  });

  it("pays once per cleared run and persists the highest clear across replays and sharing", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    const { wood, plans } = world;
    const win = (heat: number) => ({ phase: "won", heat, claimed: false });
    expect(claimSiege(save, world, { ...win(1), phase: "lost" })).toBe(false);
    expect(claimSiege(save, world, win(2))).toBe(false);
    expect(world).toMatchObject({ wood, plans });
    const first = win(1);
    expect(claimSiege(save, world, first)).toBe(true);
    expect(claimSiege(save, world, first)).toBe(false);
    expect(world).toMatchObject({ wood: wood + 2, plans: plans + 1 });
    expect(claimSiege(save, world, win(2))).toBe(true);
    expect(claimSiege(save, world, win(1))).toBe(true);
    save.world = saveWorld(world);
    const restored = importSave(exportSave(save))!;
    expect(loadWorld(restored.world)).toMatchObject({ wood: wood + 8, plans: plans + 4 });
    expect(restored.siegeHeat).toBe(2);
    expect(townRoom(restored)).toBe(BASE_ROOM + WIN_ROOM);
    expect(openHeat(restored)).toBe(3);
    expect(openHeat({ ...restored, siegeHeat: MAX_HEAT })).toBe(MAX_HEAT);
  });
});
