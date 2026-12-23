import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { ANIMAL_SIZE, BIOME_ANIMALS, buildAnimal, type AnimalKind } from "./animals";
import { CARS } from "./cars";
import { ALL_TRACKS } from "./cups";
import { aimSun, raceSun } from "./lighting";
import { buildCarModel } from "./models";
import { MudSpray } from "./mud";
import { createRace } from "./race";
import { FLAG_MUD, FLAG_WATER, buildTrack } from "./track";

describe("race artwork", () => {
  it("places fire salamanders and dragonlings on the volcanic tracks with dragons as leapers", () => {
    expect(BIOME_ANIMALS.volcano.leap).toBe("dragon");
    const tracks = ALL_TRACKS.filter((track) => track.theme === "volcano");
    expect(tracks).toHaveLength(3);
    for (const track of tracks) {
      expect(track.rocks.map((a) => a.kind)).toContain("salamander");
      expect(track.rocks.map((a) => a.kind)).toContain("dragonling");
      for (const a of track.rocks) expect(a.kind).toBe(a.move === "cross" ? "dragonling" : "salamander");
    }
  });

  it("draws each species in one painted mesh with a separate pose per animal", () => {
    for (const id of Object.keys(ANIMAL_SIZE) as AnimalKind[]) {
      const model = buildAnimal(id);
      const other = buildAnimal(id);
      const mesh = model.children[0] as THREE.Mesh;
      expect(model.children).toHaveLength(1);
      expect(mesh.castShadow).toBe(true);
      expect(other.children[0]).not.toBe(mesh);
      expect((other.children[0] as THREE.Mesh).geometry).toBe(mesh.geometry);
      const pos = mesh.geometry.getAttribute("position");
      expect(pos.count).toBeGreaterThan(0);
      expect(pos.array.every(Number.isFinite)).toBe(true);
      expect(mesh.geometry.getAttribute("color").count).toBe(pos.count);
    }
  });

  it("keeps all nine sets of wheels and wings independent of the shell and ground contact", () => {
    for (const def of CARS) {
      const car = buildCarModel(def);
      expect(car.wheels).toHaveLength(4);
      expect(car.wings).toHaveLength(["dragon", "ladybug", "fairy"].includes(def.id) ? 2 : 0);
      expect(car.shadow.parent).toBe(car.root);
      for (const part of [...car.wheels, ...car.wings]) expect(part.castShadow).toBe(true);
      expect(new THREE.Box3().setFromObject(car.body).isEmpty()).toBe(false);
    }
  });

  it("keeps the shadow grid stable for sub-texel camera moves", () => {
    const sun = raceSun(1);
    const camera = new THREE.PerspectiveCamera();
    camera.position.z = 23;
    aimSun(sun, camera);
    const target = sun.target.position.clone();
    camera.position.x += 0.001;
    aimSun(sun, camera);
    const shift = sun.target.position.clone().sub(target);
    const ray = sun.position.clone().sub(sun.target.position).normalize();
    expect(shift.cross(ray).length()).toBeLessThan(1e-8);
  });
});

describe("mud spray", () => {
  const track = buildTrack(ALL_TRACKS[0]!);
  const car = createRace({ track, players: ["slug"], cpuCars: [] }).cars[0]!;
  const pos = new THREE.Vector3();

  it("requires moving tires touching a muddy road", () => {
    const fx = new MudSpray();
    const moving = { ...car, speed: 30 };
    for (const state of [car, { ...moving, offroad: true }, { ...moving, grounded: false }, { ...moving, flat: 1 }, { ...moving, exploded: 1 }]) {
      fx.emit(state, FLAG_MUD, 0.1, pos);
    }
    fx.emit(moving, 0, 0.1, pos);
    fx.emit(moving, FLAG_WATER, 0.1, pos);
    fx.update(0);
    expect(fx.mesh.count).toBe(0);
    fx.emit(moving, FLAG_MUD, 0.1, pos);
    fx.update(0);
    expect(fx.mesh.count).toBeGreaterThan(0);
    expect(fx.mesh.count % 2).toBe(0);
    fx.update(1);
    expect(fx.mesh.count).toBe(0);
  });

  it("emits the same number of clods at 30 and 120 Hz and reverses with the car", () => {
    for (const speed of [-22, 22]) {
      const counts = [30, 120].map((fps) => {
        const fx = new MudSpray();
        for (let frame = 0; frame < fps / 10; frame++) fx.emit({ ...car, speed, yaw: 0 }, FLAG_MUD, 1 / fps, pos);
        fx.update(0);
        const transform = new THREE.Matrix4();
        fx.mesh.getMatrixAt(0, transform);
        expect(transform.elements[14]! * speed).toBeLessThan(0);
        return fx.mesh.count;
      });
      expect(counts).toEqual([8, 8]);
    }
  });
});
