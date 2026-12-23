import * as THREE from "three";
import type { Track } from "./track";

const direction = new THREE.Vector3(0.78, 1.45, 0.53).normalize();
const right = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
const up = new THREE.Vector3().crossVectors(direction, right);
const extent = 38;

export function raceSun(players: number): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(0xffefd1, 2.27);
  sun.castShadow = true;
  const resolution = players === 1 ? 1536 : 1024;
  sun.shadow.mapSize.set(resolution, resolution);
  const cam = sun.shadow.camera;
  Object.assign(cam, { left: -extent, right: extent, bottom: -extent, top: extent, near: 1, far: 155 });
  cam.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.intensity = 0.82;
  sun.shadow.radius = 1.15;
  return sun;
}

/** Keep the shadow grid fixed in light space while each camera follows its car. */
export function aimSun(sun: THREE.DirectionalLight, camera: THREE.Camera): void {
  const center = sun.target.position;
  camera.getWorldDirection(center).multiplyScalar(23).add(camera.position);
  const texel = 2 * extent / sun.shadow.mapSize.x;
  for (const axis of [right, up]) {
    const d = center.dot(axis);
    center.addScaledVector(axis, Math.round(d / texel) * texel - d);
  }
  sun.position.copy(center).addScaledVector(direction, 78);
}

/** A short ambient contact patch, separate from the directional cast shadow. */
export function contact(width: number, length: number, opacity: number) {
  const geometry = new THREE.CircleGeometry(1, 18);
  geometry.rotateX(-Math.PI / 2);
  geometry.scale(width, 1, length);
  const alpha = new Float32Array(geometry.attributes.position!.count * 4).fill(1);
  for (let i = 1; i < alpha.length / 4; i++) alpha[4 * i + 3] = 0;
  geometry.setAttribute("color", new THREE.BufferAttribute(alpha, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: 0x140e27, transparent: true, vertexColors: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  mesh.name = "shadow";
  mesh.position.y = 0.045;
  return mesh;
}

const vertical = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
/** Align the contact plane to the track grade, including across a bridge. */
export function alignContact(mesh: THREE.Object3D, track: Track, i: number, yaw: number): void {
  const a = track.prev[i]!, b = track.next[i]!;
  const run = Math.hypot(track.px[b]! - track.px[a]!, track.pz[b]! - track.pz[a]!);
  const grade = (track.py[b]! - track.py[a]!) / Math.max(0.01, run);
  normal.set(-grade * track.tx[i]!, 1, -grade * track.tz[i]!).normalize();
  mesh.quaternion.setFromUnitVectors(vertical, normal);
  mesh.rotateY(yaw);
}
