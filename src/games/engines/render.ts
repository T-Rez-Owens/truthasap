/**
 * Draws a race: one chase camera per player in split screen, car models,
 * peels, slime, explosions and splashes.
 */
import * as THREE from "three";

import { type CarModel, buildCarModel, mat } from "./models";
import { type Race, type RaceEvent, stomperHeight } from "./race";
import { roadBelow } from "./track";
import { type World, buildWorld } from "./world";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Screen areas for each player's view (top-left origin), plus the spare quarter in 3-player games. */
export function splitLayout(players: number, w: number, h: number): { views: Rect[]; spare: Rect | null } {
  const hw = Math.floor(w / 2);
  const hh = Math.floor(h / 2);
  if (players <= 1) return { views: [{ x: 0, y: 0, w, h }], spare: null };
  if (players === 2) return { views: [{ x: 0, y: 0, w, h: hh }, { x: 0, y: hh, w, h: h - hh }], spare: null };
  const quads: Rect[] = [
    { x: 0, y: 0, w: hw, h: hh },
    { x: hw, y: 0, w: w - hw, h: hh },
    { x: 0, y: hh, w: hw, h: h - hh },
    { x: hw, y: hh, w: w - hw, h: h - hh },
  ];
  if (players === 3) return { views: quads.slice(0, 3), spare: quads[3]! };
  return { views: quads, spare: null };
}

export const PLAYER_COLORS = [0xff4d4d, 0x4da6ff, 0x5ee35e, 0xffd23d];

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

const MAX_PARTICLES = 900;
const MAX_SLIME = 400;

export class RaceRenderer {
  readonly scene = new THREE.Scene();
  readonly cameras: THREE.PerspectiveCamera[] = [];
  private world: World;
  private models: CarModel[] = [];
  private markers: THREE.Object3D[] = [];
  private peelPool: THREE.Object3D[] = [];
  private slime: THREE.InstancedMesh;
  private parts: Particle[] = [];
  private partMesh: THREE.InstancedMesh;
  private camPos: THREE.Vector3[] = [];
  private camLook: THREE.Vector3[] = [];
  private shake: number[] = [];
  private wheelSpin: number[] = [];
  private tmpM = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpS = new THREE.Vector3();
  private tmpP = new THREE.Vector3();
  private time = 0;

  constructor(
    readonly renderer: THREE.WebGLRenderer,
    readonly race: Race,
    readonly players: number,
  ) {
    this.world = buildWorld(race);
    this.scene.add(this.world.group);
    const theme = this.world.theme;
    const sky = new THREE.Color(theme.sky);
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, theme.fogNear, theme.fogFar);
    this.scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x4f6b3a, 1.6));
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.9);
    sun.position.set(80, 140, 40);
    this.scene.add(sun);

    for (const car of race.cars) {
      const m = buildCarModel(car.def);
      this.scene.add(m.root);
      this.models.push(m);
      this.wheelSpin.push(0);
      const marker = new THREE.Group();
      if (car.player >= 0) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), new THREE.MeshBasicMaterial({ color: PLAYER_COLORS[car.player]! }));
        cone.rotation.x = Math.PI;
        marker.add(cone);
      }
      this.scene.add(marker);
      this.markers.push(marker);
    }

    for (let k = 0; k < 16; k++) {
      const peel = new THREE.Group();
      for (let a = 0; a < 3; a++) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 1.1), mat(0xf6d743));
        leaf.rotation.y = (a / 3) * Math.PI * 2;
        leaf.position.set(Math.sin((a / 3) * Math.PI * 2) * 0.45, 0.1, Math.cos((a / 3) * Math.PI * 2) * 0.45);
        peel.add(leaf);
      }
      peel.visible = false;
      this.scene.add(peel);
      this.peelPool.push(peel);
    }
    this.slime = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1.3, 6),
      new THREE.MeshLambertMaterial({ color: 0x9be05a, transparent: true, opacity: 0.75, depthWrite: false, flatShading: true }),
      MAX_SLIME,
    );
    this.slime.count = 0;
    this.slime.frustumCulled = false;
    this.scene.add(this.slime);

    this.partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PARTICLES);
    this.partMesh.count = 0;
    this.partMesh.frustumCulled = false;
    this.partMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.scene.add(this.partMesh);

    for (let p = 0; p < players; p++) {
      const cam = new THREE.PerspectiveCamera(68, 16 / 9, 0.3, 900);
      this.cameras.push(cam);
      this.camPos.push(new THREE.Vector3());
      this.camLook.push(new THREE.Vector3());
      this.shake.push(0);
    }
    this.snapCameras();
  }

  /** The car each player drives. */
  playerCar(p: number) {
    return this.race.cars.find((c) => c.player === p)!;
  }

  snapCameras(): void {
    for (let p = 0; p < this.players; p++) {
      const car = this.playerCar(p);
      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);
      this.camPos[p]!.set(car.x - fx * 8, car.y + 3.6, car.z - fz * 8);
      this.camLook[p]!.set(car.x + fx * 5, car.y + 1.2, car.z + fz * 5);
    }
  }

  handleEvents(events: RaceEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case "explode":
          this.burst(e.x, e.y + 1, e.z, 90, [0xff5a1f, 0xffb21f, 0xffe066, 0x555555, 0x333333], 22, 1.4, 1.2);
          this.burst(e.x, e.y + 1, e.z, 25, [0x222222, 0x777777], 8, 2.2, 2.4);
          this.addShake(e.x, e.y, e.z, 1.2);
          break;
        case "squash":
          this.burst(e.x, e.y + 0.4, e.z, 18, [0xfff3c4, 0xf2d27a], 7, 0.6, 0.5);
          break;
        case "splash":
          this.burst(e.x, e.y + 1, e.z, 40, [0xffffff, 0xbfe6ff, 0x8fd0ff], 9, 0.9, 0.5);
          break;
        case "land":
          this.burst(e.x, e.y + 0.2, e.z, 12, [0xc9b38a, 0xa89270], 5, 0.5, 0.45);
          break;
        case "bonk":
          // A clear bump: stars, dust and a jolt.
          this.burst(e.x, e.y + 1.2, e.z, 22, [0xffe066, 0xffffff, 0xffb21f], 7, 0.45, 0.4);
          this.burst(e.x, e.y + 0.3, e.z, 10, [0xc9b38a, 0xa89270], 4, 0.5, 0.5);
          this.addShake(e.x, e.y, e.z, 0.5);
          break;
        case "boing":
          this.burst(e.x, e.y + 0.5, e.z, 16, [0xffffff, 0xffe066], 6, 0.4, 0.35);
          break;
        case "reset":
          this.burst(e.x, e.y + 1, e.z, 30, [0xffffff, 0xe8f0ff], 6, 0.8, 0.8);
          break;
        case "wall":
          this.burst(e.x, e.y + 0.8, e.z, 10, [0xffe066, 0xffffff], 6, 0.35, 0.3);
          this.addShake(e.x, e.y, e.z, 0.25);
          break;
        case "stomp":
          this.burst(e.x, e.y + 0.3, e.z, 30, [0xb9a88a, 0x8a7a60], 9, 0.7, 0.6);
          this.addShake(e.x, e.y, e.z, 0.6);
          break;
        case "chomp": {
          const car = this.race.cars[e.car]!;
          const fx = Math.sin(car.yaw);
          const fz = Math.cos(car.yaw);
          this.burst(e.x + fx * 2.5, e.y + 1.2, e.z + fz * 2.5, 12, [0xffffff, 0xf2b8c6], 5, 0.4, 0.4);
          break;
        }
        case "fire": {
          const car = this.race.cars[e.car]!;
          const fx = Math.sin(car.yaw);
          const fz = Math.cos(car.yaw);
          for (let k = 0; k < 70; k++) {
            const sp = 18 + Math.random() * 14;
            const spread = (Math.random() - 0.5) * 0.5;
            const dx = fx * Math.cos(spread) - fz * Math.sin(spread);
            const dz = fz * Math.cos(spread) + fx * Math.sin(spread);
            this.spawn(e.x + fx * 2, e.y + 1.4, e.z + fz * 2, dx * sp + fx * car.speed, (Math.random() - 0.3) * 3, dz * sp + fz * car.speed, 0.5 + Math.random() * 0.3, 0.7, [0xff3b1f, 0xff9a1f, 0xffe066][k % 3]!, -2);
          }
          break;
        }
        case "pop":
        case "hop":
          this.burst(e.x, e.y + 0.4, e.z, 8, [0xffffff], 4, 0.3, 0.3);
          break;
        default:
          break;
      }
    }
  }

  private addShake(x: number, y: number, z: number, amount: number): void {
    for (let p = 0; p < this.players; p++) {
      const c = this.playerCar(p);
      const d = Math.hypot(c.x - x, c.y - y, c.z - z);
      if (d < 40) this.shake[p] = Math.max(this.shake[p]!, amount * (1 - d / 40));
    }
  }

  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, gravity: number): void {
    if (this.parts.length >= MAX_PARTICLES) this.parts.shift();
    this.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, color: new THREE.Color(color), gravity });
  }

  private burst(x: number, y: number, z: number, count: number, colors: number[], speed: number, life: number, size: number): void {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      const sp = speed * (0.4 + Math.random() * 0.8);
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * sp * (1 - up * 0.5),
        up * sp * 1.1 + 2,
        Math.sin(a) * sp * (1 - up * 0.5),
        life * (0.6 + Math.random() * 0.7),
        size * (0.5 + Math.random()),
        colors[k % colors.length]!,
        18,
      );
    }
  }

  update(dt: number): void {
    this.time += dt;
    const race = this.race;
    const t = race.track;
    for (const tex of this.world.waterTextures) tex.offset.y = (tex.offset.y + dt * 1.6) % 1;
    race.stompers.forEach((s, k) => {
      const hgt = stomperHeight(race, s);
      const m = this.world.stomperMeshes[k]!;
      m.position.y = s.y + hgt;
      // Tuck up in the air, stretch out to land.
      const air = Math.min(1, hgt / 7);
      m.scale.set(1 - 0.1 * air, 1 + 0.25 * air, 1 - 0.1 * air);
      const sh = m.getObjectByName("shadow");
      if (sh) sh.position.y = 0.05 - hgt;
      const warn = this.world.stomperShadows[k]!;
      const near = 1 - air;
      warn.scale.setScalar(0.4 + 0.6 * near);
      (warn.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.3 * near;
    });
    race.animals.forEach((a, k) => {
      const m = this.world.animalMeshes[k]!;
      const walking = a.move === "cross" ? Math.abs(Math.sin(this.time * 9 + k)) * 0.12 : 0;
      const jump = a.startle > 0 ? Math.sin((a.startle / 0.6) * Math.PI) * 1.2 : 0;
      m.position.set(a.x, a.y + walking + jump, a.z);
      m.rotation.y = a.yaw;
      // Resting animals breathe and look about a little.
      if (a.move === "rest") m.scale.set(1, 1 + Math.sin(this.time * 2 + k) * 0.03, 1);
    });

    race.cars.forEach((car, k) => {
      const m = this.models[k]!;
      const marker = this.markers[k]!;
      const visible = car.exploded <= 0 && !(car.ghost > 0 && Math.floor(car.ghost * 12) % 2 === 0);
      m.root.visible = visible;
      marker.visible = car.exploded <= 0;
      m.root.position.set(car.x, car.y, car.z);
      m.root.rotation.y = car.yaw;
      // Lean into turns and tilt with the jump arc.
      m.body.rotation.z = car.grounded ? -car.steerIn * Math.min(1, Math.abs(car.speed) / 30) * 0.08 : 0;
      m.body.rotation.x = car.grounded ? 0 : THREE.MathUtils.clamp(-car.vy * 0.02, -0.35, 0.35);
      if (car.flat > 0) {
        const squish = car.flat > 2.0 ? 0.18 + (car.flat - 2.0) * 3 : 0.18;
        m.body.scale.set(1.35, squish, 1.25);
      } else {
        m.body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-14 * dt));
      }
      this.wheelSpin[k]! += car.speed * dt * 1.4;
      for (const w of m.wheels) w.rotation.x = this.wheelSpin[k]!;
      m.flame.visible = car.boosting;
      if (car.boosting) {
        const f = 0.8 + Math.random() * 0.5;
        m.flame.scale.set(0.7 * f, 1.6 * f, 0.7 * f);
      }
      for (const wing of m.wings) {
        if (car.def.id === "ladybug") {
          wing.visible = car.gliding;
          wing.rotation.z = car.gliding ? Math.sin(this.time * 30) * 0.25 : 0;
        } else {
          wing.rotation.z = Math.sin(this.time * (car.grounded ? 6 : 22) + k) * 0.2;
        }
      }
      const shadow = m.root.getObjectByName("shadow")!;
      const ground = car.grounded ? car.y : roadBelow(t, car.x, car.z, car.y + 0.2);
      shadow.visible = ground !== null && car.flat <= 0;
      if (ground !== null) {
        shadow.position.y = ground - car.y + 0.05;
        const s = Math.max(0.3, 1 - (car.y - ground) / 14);
        shadow.scale.set(s, s, s);
      }
      marker.position.set(car.x, car.y + 3.4 + Math.sin(this.time * 4) * 0.15, car.z);
      marker.rotation.y += dt * 2;
      if (car.boosting && Math.random() < 0.7) {
        const fx = Math.sin(car.yaw);
        const fz = Math.cos(car.yaw);
        this.spawn(car.x - fx * 2.4, car.y + 1, car.z - fz * 2.4, -fx * 6 + (Math.random() - 0.5) * 2, 1, -fz * 6 + (Math.random() - 0.5) * 2, 0.3, 0.45, Math.random() < 0.5 ? 0xffa21f : 0xfff1a0, 0);
      }
      if (car.trail > 0 && Math.random() < 0.3) {
        this.spawn(car.x, car.y + 0.3, car.z, 0, 1, 0, 0.4, 0.3, 0x9be05a, 4);
      }
    });

    this.peelPool.forEach((p, k) => {
      const peel = race.peels[k];
      p.visible = !!peel;
      if (peel) {
        p.position.set(peel.x, peel.y, peel.z);
        p.rotation.y = k * 1.3;
      }
    });
    const ns = Math.min(MAX_SLIME, race.slimes.length);
    const off = race.slimes.length - ns;
    for (let k = 0; k < ns; k++) {
      const s = race.slimes[off + k]!;
      const fade = s.age > 8 ? (10 - s.age) / 2 : 1;
      this.tmpQ.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      this.tmpM.compose(this.tmpP.set(s.x, s.y + 0.08, s.z), this.tmpQ, this.tmpS.set(fade, fade, fade));
      this.slime.setMatrixAt(k, this.tmpM);
    }
    this.slime.count = ns;
    this.slime.instanceMatrix.needsUpdate = true;

    // Particles
    const keep: Particle[] = [];
    for (const p of this.parts) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      keep.push(p);
    }
    this.parts = keep;
    this.tmpQ.identity();
    keep.forEach((p, k) => {
      const s = p.size * (0.4 + 0.6 * (p.life / p.max));
      this.tmpM.compose(this.tmpP.set(p.x, p.y, p.z), this.tmpQ, this.tmpS.set(s, s, s));
      this.partMesh.setMatrixAt(k, this.tmpM);
      this.partMesh.setColorAt(k, p.color);
    });
    this.partMesh.count = keep.length;
    this.partMesh.instanceMatrix.needsUpdate = true;
    if (this.partMesh.instanceColor) this.partMesh.instanceColor.needsUpdate = true;

    // Chase cameras
    for (let p = 0; p < this.players; p++) {
      const car = this.playerCar(p);
      const cam = this.cameras[p]!;
      if (car.exploded <= 0) {
        const fx = Math.sin(car.yaw);
        const fz = Math.cos(car.yaw);
        const back = 7.5 + Math.max(0, car.speed - 30) * 0.06;
        const want = this.tmpP.set(car.x - fx * back, car.y + 3.3, car.z - fz * back);
        const k = 1 - Math.exp(-(car.grounded ? 7 : 4) * dt);
        this.camPos[p]!.lerp(want, k);
        this.camLook[p]!.lerp(new THREE.Vector3(car.x + fx * 5, car.y + 1.2, car.z + fz * 5), 1 - Math.exp(-12 * dt));
      }
      const sh = this.shake[p]!;
      this.shake[p] = Math.max(0, sh - dt * 1.5);
      cam.position.copy(this.camPos[p]!);
      if (sh > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
      cam.lookAt(this.camLook[p]!);
      const fov = car.boosting ? 80 : 68;
      cam.fov += (fov - cam.fov) * (1 - Math.exp(-5 * dt));
      cam.updateProjectionMatrix();
    }
  }

  render(width: number, height: number): void {
    const r = this.renderer;
    const size = r.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) r.setSize(width, height, false);
    const { views } = splitLayout(this.players, width, height);
    r.setScissorTest(true);
    r.setClearColor(0x000000);
    r.setViewport(0, 0, width, height);
    r.setScissor(0, 0, width, height);
    r.clear();
    views.forEach((v, p) => {
      const cam = this.cameras[p]!;
      cam.aspect = v.w / Math.max(1, v.h);
      cam.updateProjectionMatrix();
      const y = height - v.y - v.h;
      r.setViewport(v.x, y, v.w, v.h);
      r.setScissor(v.x, y, v.w, v.h);
      r.render(this.scene, cam);
    });
    r.setScissorTest(false);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
  }
}
