import * as THREE from "three";

import type { Theme } from "./themes";
import { FLAG_ASH, FLAG_ICE, FLAG_MUD, FLAG_ROUGH, FLAG_WATER } from "./track";

/** A single painted surface, including the kerbs. Hardware mipmaps reduce
 * distant markings together instead of letting them fight the road for depth. */
export function pavement(flags: number, theme: Theme, finish: boolean): THREE.MeshLambertMaterial {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  const mud = flags & FLAG_MUD;
  const [base, light] = flags & FLAG_WATER ? [0x377eba, 0x56a8d1]
    : flags & FLAG_ROUGH ? [0xc29a5e, 0xe3bf7b]
    : flags & FLAG_ICE ? [0xc2e2fa, 0xe3faff]
    : mud ? [0x74462e, 0xb97c4a]
    : flags & FLAG_ASH ? [0x514d51, 0x807777] : theme.road;
  const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
  g.fillStyle = hex(base);
  g.fillRect(0, 0, c.width, c.height);

  // Tileable brush marks, laid down once per surface type, never per frame.
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (mud ? 740 : 2600); i++) {
    const x = random() * 1024;
    const y = random() * 512;
    const w = 1 + random() ** 3 * (mud ? 38 : 5);
    const h = w * (mud ? 0.5 + random() * 2 : 1.3);
    g.globalAlpha = (mud ? 0.32 : 0.14) * random();
    g.fillStyle = i % 2 ? hex(light) : "#1f1322";
    for (const top of [y, y - 512]) {
      if (top + h < 0) continue;
      g.beginPath();
      g.moveTo(x, top + h * 0.25);
      g.lineTo(x + w * 0.8, top);
      g.lineTo(x + w, top + h * 0.7);
      g.lineTo(x + w * 0.3, top + h);
      g.fill();
    }
  }
  // Shallow wheel ruts and broken highlights on the wet edges.
  for (const x of [215, 343, 681, 809]) {
    g.globalAlpha = mud ? 0.26 : 0.055;
    g.fillStyle = "#211526";
    g.fillRect(x - 16, 0, 32, 512);
    if (mud) {
      for (let k = 0; k < 24; k++) {
        g.fillStyle = k % 2 ? "#2c1721" : "#ffbf74";
        g.fillRect(x + (k % 2 ? -17 : 16), k * 21, 3 + random() * 5, 9 + random() * 11);
      }
    }
  }
  g.globalAlpha = 1;
  for (const x of [0, 972]) {
    g.fillStyle = "#242536";
    g.fillRect(x === 0 ? 0 : x - 7, 0, 59, 512);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#fff7df" : "#ee3d36";
      g.fillRect(x, i * 128, 52, 128);
    }
  }
  g.fillStyle = "#ffebaa";
  g.fillRect(501, 128, 22, 256);
  if (finish) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 16; i++) {
      g.fillStyle = (i + j) % 2 ? "#181726" : "#ffffff";
      g.fillRect(i * 64, 384 + j * 64, 64, 64);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, flatShading: true });
}
