import { describe, expect, it } from "vitest";
import { freshMeadow } from "./meadow";
import { CAPACITY, dump, problem, relief, scoop } from "./sandbox";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, handWork, heightAt, indexOfTile, machineCanEnter, makeMachine, newWorld, plantTree,
  setLand, shapeLand, syncWalkers, terrainAt, type MachineKind,
} from "./world";

function driving(x = 7, y = 7, kind: MachineKind = "digger") {
  const world = newWorld(freshMeadow());
  const machine = makeMachine(world, kind, x, y);
  machine.auto = false;
  return { world, machine };
}

describe("Hand-driven excavators", () => {
  it("moves a real load per scoop or dump with identical preview and commit rules", () => {
    const { world, machine } = driving();
    const pit = { x: 8, y: 7 }, heap = { x: 7, y: 8 };
    expect(dump(world, machine, heap)).toBeTruthy();
    expect(problem(world, machine, pit, "scoop")).toBeNull();
    expect(relief(world, pit)).toBe(0);
    expect(machine.bucket).toBe(0);
    expect(scoop(world, machine, pit)).toBeNull();
    expect(scoop(world, machine, pit)).toBeNull();
    expect(relief(world, pit)).toBe(-2);
    expect(scoop(world, machine, pit)).toBe(problem(world, machine, pit, "scoop"));
    expect(machine.bucket).toBe(2);
    expect(dump(world, machine, heap)).toBeNull();
    expect(relief(world, heap)).toBe(1);
    expect(scoop(world, machine, heap)).toBeNull();
    expect(relief(world, heap)).toBe(0);
    expect(dump(world, machine, pit)).toBeNull();
    expect(dump(world, machine, pit)).toBeNull();
    expect(world.sculpt.size).toBe(0);
    expect(machine.bucket).toBe(0);
  });

  it("protects valuable grass and allows sculpting the dirt left after clipping", () => {
    const { world, machine } = driving();
    const bank = { x: 8, y: 7 };
    setLand(world, { ...bank, terrain: "grass", height: 0 });
    machine.bucket = 1;
    expect(scoop(world, machine, bank)).toMatch(/Clip the grass/);
    expect(dump(world, machine, bank)).toMatch(/Clip the grass/);
    expect(machine.bucket).toBe(1);
    const food = world.picnic.food;
    expect(handWork(world, bank.x, bank.y, 0).events[0]).toMatchObject({ kind: "harvest", food: 2 });
    expect(world.picnic.food).toBe(food + 2);
    expect(terrainAt(world, bank.x, bank.y)).toBe("dirt");
    expect(scoop(world, machine, bank)).toBeNull();
    expect(dump(world, machine, bank)).toBeNull();
    expect(terrainAt(world, bank.x, bank.y)).toBe("dirt");
  });

  it("shares mined dirt at the pit floor, caps mounds and keeps each driver's load separate", () => {
    const { world, machine } = driving(2, 9, "unicorn");
    const pit = { x: 2, y: 10 }, heap = { x: 3, y: 9 };
    for (let i = 0; i < CAPACITY - 1; i++) expect(scoop(world, machine, pit)).toBeNull();
    expect(relief(world, pit)).toBe(-2);
    expect(scoop(world, machine, pit)).toMatch(/Pit empty/);
    world.meadow!.dirt = 2;
    expect(scoop(world, machine, pit)).toBeNull();
    expect(world.meadow!.dirt).toBe(1);
    expect(scoop(world, machine, pit)).toBeTruthy();
    expect(machine.bucket).toBe(CAPACITY);
    for (let i = 0; i < CAPACITY; i++) expect(dump(world, machine, heap)).toBeNull();
    expect(scoop(world, machine, pit)).toBeNull();
    expect(world.meadow!.dirt).toBe(0);
    expect(scoop(world, machine, pit)).toMatch(/Pit empty/);
    expect(dump(world, machine, heap)).toBeTruthy();
    expect(relief(world, heap)).toBe(3);
    const other = makeMachine(world, "digger", 3, 8);
    other.auto = false;
    expect(dump(world, other, pit)).toBeTruthy();
    expect(scoop(world, other, heap)).toBeNull();
    const copy = loadWorld(parseWorld(saveWorld(world)));
    expect(copy.machines.map(m => m.bucket)).toEqual([1, 1]);
    expect(relief(copy, pit)).toBe(-2);
    expect(relief(copy, heap)).toBe(2);
    expect(dump(copy, copy.machines[0]!, heap)).toBeNull();
    expect(relief(world, heap)).toBe(2);
  });

  it("reclaims the shore without multiplying soil or building disconnected islands", () => {
    const { world, machine } = driving(15, 8);
    const beach = { x: 16, y: 8 };
    expect(scoop(world, machine, { x: 14, y: 8 })).toBeNull();
    expect(dump(world, machine, { x: 17, y: 8 })).toBeTruthy();
    expect(dump(world, machine, beach)).toBeNull();
    expect(terrainAt(world, 16, 8)).toBe("dirt");
    expect(machineCanEnter(world, 16, 8)).toBe(true);
    expect(scoop(world, machine, beach)).toBeNull();
    expect(scoop(world, machine, beach)).toBeTruthy();
    expect(machine.bucket).toBe(1);
    const copy = loadWorld(parseWorld(saveWorld(world)));
    expect(terrainAt(copy, 16, 8)).toBe("dirt");
    expect(machineCanEnter(copy, 16, 8)).toBe(true);
    expect(relief(copy, beach)).toBe(-1);
    expect(dump(copy, copy.machines[0]!, beach)).toBeNull();
    expect(terrainAt(copy, 16, 8)).toBe("dirt");
  });

  it("deepens the mine on bare rock without unlocking a blueprint or changing buildings", () => {
    const { world, machine } = driving(7, 4);
    const rock = { x: 6, y: 4 };
    expect(scoop(world, machine, { x: 7, y: 3 })).toBeNull();
    expect(dump(world, machine, BUILDINGS.workshop)).toBeTruthy();
    expect(dump(world, machine, rock)).toBeNull();
    expect(world.meadow!.depth).toBe(2);
    expect(world.pieces.spreader).toBe(0);
    expect([...world.land.values()].filter(t => t.terrain === "rock")).toHaveLength(1);
    expect(terrainAt(world, rock.x, rock.y)).toBe("rock");
    expect(dump(world, machine, rock)).toBeTruthy();
    expect(world.meadow!.depth).toBe(2);
  });

  it("cannot dump into the dark ocean or onto reserved growth tiles", () => {
    const { world, machine } = driving(31, 0);
    machine.bucket = 1;
    expect(dump(world, machine, { x: 32, y: 0 })).toMatch(/Dark ocean/);
    machine.x = 6;
    expect(dump(world, machine, { x: 5, y: -1 })).toMatch(/Reserved/);
    expect(machine.bucket).toBe(1);
  });

  it("cannot sculpt from Auto, out of reach, beneath actors or through infrastructure", () => {
    const { world, machine } = driving();
    const next = { x: 8, y: 7 };
    machine.bucket = 1;
    machine.auto = true;
    expect(scoop(world, machine, next)).toBeTruthy();
    machine.auto = false;
    machine.path.push(next);
    expect(scoop(world, machine, next)).toBeTruthy();
    machine.path = [];
    expect(scoop(world, { ...machine }, next)).toBeTruthy();
    const truck = makeMachine(world, "truck", 7, 6);
    truck.auto = false;
    expect(scoop(world, truck, next)).toBeTruthy();
    syncWalkers(world, [{ id: 1, home: "emerald", level: 1 }]);
    Object.assign(world.walkers[0]!, next);
    world.paths.add(indexOfTile(8, 8));
    world.belts.push({ x: 7, y: 8, kind: "gem", path: [{ x: 7, y: 8 }], loads: [], cooldown: 0, draining: false });
    expect(plantTree(world, 6, 8)).toBeNull();
    for (const p of [machine, truck, next, { x: 5, y: 7 }, { x: 6, y: 8 }, { x: 8, y: 8 },
      { x: 7, y: 8 }, { x: 9, y: 9 }, { x: 10, y: 7 }, { x: 8.5, y: 7 }]) {
      expect(scoop(world, machine, p)).toBeTruthy();
      expect(dump(world, machine, p)).toBeTruthy();
    }
    machine.x = 9;
    machine.y = 1;
    expect(scoop(world, machine, { x: 10, y: 1 })).toBeTruthy();
    expect(dump(world, machine, { x: 10, y: 1 })).toBeTruthy();
    expect(machine.bucket).toBe(1);
    expect(world.sculpt.size).toBe(0);
  });

  it("keeps shallow relief separate from terrace height and requires level seed beds", () => {
    const { world, machine } = driving();
    const p = { x: 8, y: 7 };
    expect(scoop(world, machine, p)).toBeNull();
    expect(shapeLand(world, machine, "raise", p.x, p.y)).toBeNull();
    expect(shapeLand(world, machine, "mud", p.x, p.y)).toBeNull();
    expect(heightAt(world, p.x, p.y)).toBe(1);
    expect(relief(world, p)).toBe(-1);
    expect(shapeLand(world, machine, "field", p.x, p.y)).toBeTruthy();
    expect(dump(world, machine, p)).toBeNull();
    expect(shapeLand(world, machine, "field", p.x, p.y)).toBeNull();
    expect(world.sculpt.size).toBe(0);
  });

  it("round-trips signed tiles, rejects corrupt relief and loads legacy machines empty", () => {
    const world = newWorld();
    setLand(world, { x: -1, y: 8, terrain: "grass", height: 0 });
    makeMachine(world, "digger", 7, 7);
    makeMachine(world, "dozer", 7, 6);
    const raw = saveWorld(world);
    const legacy = loadWorld(parseWorld({ ...raw, sculpt: undefined, machines: raw.machines.map(m => ({ ...m, bucket: undefined })) }));
    expect(legacy.sculpt.size).toBe(0);
    expect(legacy.machines[0]!.bucket).toBe(0);
    const restored = loadWorld(parseWorld({
      ...raw,
      sculpt: [null, {}, { x: -1, y: 8, level: 2 }, { x: 8, y: 7, level: -3 },
        { x: 9, y: 7, level: 4 }, { x: 7, y: 8, level: 0.3 }, { x: 12, y: 9, level: "2" },
        { x: -17, y: 8, level: 1 }, { x: 3, y: 2, level: 1 }, { x: 10, y: 1, level: 2 }],
      machines: raw.machines.map(m => ({ ...m, bucket: 99 })),
    }));
    expect([...restored.sculpt]).toEqual([[indexOfTile(-1, 8), 2]]);
    expect(restored.machines[0]!.bucket).toBe(CAPACITY);
    expect(restored.machines[1]!.bucket).toBeUndefined();
  });
});
