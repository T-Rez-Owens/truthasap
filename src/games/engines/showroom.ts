/** The car picker's backdrop: each player's chosen car on a turntable. */
import * as THREE from "three";

import type { CarId } from "./cars";
import { findCar } from "./cars";
import { type CarModel, buildCarModel, mat } from "./models";
import { PLAYER_COLORS } from "./render";

export class Showroom {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  private slots: { id: CarId | null; model: CarModel | null; pad: THREE.Mesh }[] = [];
  private t = 0;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.scene.background = new THREE.Color(0x14223f);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1.8));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(5, 10, 8);
    this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40), mat(0x1d2f55));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
  }

  setCars(ids: CarId[]): void {
    while (this.slots.length < ids.length) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.3, 32), mat(PLAYER_COLORS[this.slots.length]!));
      this.scene.add(pad);
      this.slots.push({ id: null, model: null, pad });
    }
    while (this.slots.length > ids.length) {
      const s = this.slots.pop()!;
      this.scene.remove(s.pad);
      if (s.model) this.scene.remove(s.model.root);
    }
    const n = ids.length;
    ids.forEach((id, k) => {
      const slot = this.slots[k]!;
      const x = (k - (n - 1) / 2) * 6;
      slot.pad.position.set(x, 0.15, 0);
      if (slot.id !== id) {
        if (slot.model) this.scene.remove(slot.model.root);
        slot.model = buildCarModel(findCar(id));
        slot.model.root.position.set(x, 0.3, 0);
        this.scene.add(slot.model.root);
        slot.id = id;
      }
    });
    const width = Math.max(1, n) * 6;
    this.camera.position.set(0, 4.5 + n * 0.4, 7 + width * 0.75);
    this.camera.lookAt(0, 1.2, 0);
  }

  render(width: number, height: number, dt: number): void {
    this.t += dt;
    this.slots.forEach((s, k) => {
      if (s.model) s.model.root.rotation.y = this.t * 0.8 + k;
    });
    const r = this.renderer;
    const size = r.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) r.setSize(width, height, false);
    r.setViewport(0, 0, width, height);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    r.render(this.scene, this.camera);
  }
}
