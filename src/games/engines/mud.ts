import * as THREE from "three";
import type { Car } from "./race";
import { FLAG_MUD, FLAG_GAP, FLAG_WATER } from "./track";

const colors = [0x512e25, 0x84432a, 0xc87843, 0x9c5732, 0xe4a661];
const capacity = 384;
const gravity = 24;

/** A bounded, independent FX pool. Its random sequence never affects a race. */
export class MudSpray {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1),
    new THREE.MeshLambertMaterial({ flatShading: true }),
    capacity,
  );
  private drops = Array.from({ length: capacity }, () => ({
    pos: new THREE.Vector3(), velocity: new THREE.Vector3(), size: 0, age: 0, life: 0, color: 0,
  }));
  private carry: number[] = [];
  private cursor = 0;
  private seed = 107;
  private color = new THREE.Color();
  private stamp = new THREE.Object3D();

  constructor() {
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.color);
  }

  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  emit(car: Car, flags: number, dt: number, position: THREE.Vector3): void {
    const speed = Math.abs(car.speed);
    if (!(flags & FLAG_MUD) || flags & (FLAG_WATER | FLAG_GAP) || !car.grounded ||
        car.offroad || car.exploded > 0 || car.flat > 0 || speed < 2) {
      this.carry[car.index] = 0;
      return;
    }
    // Emit pairs per metre travelled, even on high-refresh screens.
    const count = (this.carry[car.index] ?? 0) + Math.min(0.1, dt) * Math.min(speed * 2.2, 56);
    this.carry[car.index] = count % 1;
    const fx = Math.sin(car.yaw) * Math.sign(car.speed);
    const fz = Math.cos(car.yaw) * Math.sign(car.speed);
    const strength = Math.min(1, speed / 24);
    for (let k = 1; k <= count; k++) {
      for (const side of [-1, 1]) {
        const drop = this.drops[this.cursor]!;
        this.cursor = (this.cursor + 1) % capacity;
        const back = 1.05 + this.random() * 0.34;
        const lateral = side * (0.9 + this.random() * 0.18);
        drop.pos.set(position.x - fx * back + fz * lateral, position.y + 0.2, position.z - fz * back - fx * lateral);
        const spread = side * (0.8 + this.random() * 3.8) * strength;
        const forward = speed * (0.38 + this.random() * 0.34) - 2;
        const up = 1.85 + (1.4 + this.random() * 6.2) * strength;
        drop.velocity.set(fx * forward + fz * spread, up, fz * forward - fx * spread);
        drop.age = 0;
        drop.life = up * 2 / gravity + 0.025;
        drop.size = (0.035 + this.random() ** 2 * 0.133) * (0.6 + strength * 0.4);
        drop.color = colors[Math.floor(this.random() * colors.length)]!;
      }
    }
  }

  update(dt: number): void {
    let count = 0;
    const stamp = this.stamp;
    for (const drop of this.drops) {
      if (drop.age >= drop.life) continue;
      drop.age += dt;
      if (drop.age >= drop.life) continue;
      drop.pos.addScaledVector(drop.velocity, dt);
      drop.pos.y -= gravity * dt * dt * 0.5;
      drop.velocity.y -= gravity * dt;
      const r = drop.size * Math.min(1, 4 * (1 - drop.age / drop.life));
      stamp.position.copy(drop.pos);
      stamp.scale.set(r, r * 1.55, r * 0.87);
      stamp.rotation.set(drop.age * 7, drop.size * 30, drop.age * 5 + drop.size * 35);
      stamp.updateMatrix();
      this.mesh.setMatrixAt(count, stamp.matrix);
      this.mesh.setColorAt(count++, this.color.setHex(drop.color));
    }
    this.mesh.count = count;
    if (count) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
  }
}
