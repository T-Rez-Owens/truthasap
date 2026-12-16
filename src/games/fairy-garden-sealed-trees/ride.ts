// A trip is a view of the fairy's journey. It owns no game state. The same
// frame is drawn for an elapsed time regardless of refresh rate or direction.
import { PORTS } from "./atlas";
import { cloud, drawIslet, passengerCraft } from "./atlas-art";
import { drawGem, ellipse, roundRect, star } from "./draw";
import { fairy } from "./landmark-art";
import { RAINBOW_STOPS } from "./palette";

export const RIDE_SECONDS = 3.6;
type Ctx = CanvasRenderingContext2D;
type Bounds = { left: number; top: number; right: number; bottom: number };
const TAU = Math.PI * 2;
const ink = "#392658";

const unit = (v: number) => Math.max(0, Math.min(1, v));
function ease(v: number) {
  const t = unit(v);
  return t * t * (3 - 2 * t);
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string, tilt = 0) {
  ellipse(c, x, y, rx, ry, tilt);
  c.fillStyle = color;
  c.fill();
}

function glint(c: Ctx, x: number, y: number, r: number, color = "#fff6c3") {
  star(c, x, y, r, 4, .28);
  c.fillStyle = color;
  c.fill();
}

function halo(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

const skies = [
  ["#29589e", "#6cddff", "#ffe3a1"], ["#28183f", "#463267", "#925476"],
  ["#2864aa", "#74e4ff", "#fff4c7"], ["#31236c", "#9452bd", "#ffab93"],
  ["#263077", "#8865cc", "#ffd9cf"],
];

function backdrop(c: Ctx, i: number, w: number, h: number, t: number) {
  const color = c.createLinearGradient(0, -h, 0, 80);
  skies[i]!.forEach((stop, n) => color.addColorStop(n * .5, stop));
  c.fillStyle = color;
  c.fillRect(-w, -h, 2 * w, h * 2);
  if (i !== 1) {
    const sx = 201 - t * 19;
    halo(c, sx, -92, 122, "#fff3a778");
    oval(c, sx, -92, 31, 31, "#fff4c9");
    for (let j = 0; j < 10; j++) {
      const x = w + 75 - (j * 163 + 36 * t) % (2 * w + 150);
      cloud(c, x, -136 + (j * 107) % 181, .49 + (j % 3) * .21);
    }
  }
  if (i === 1 || i >= 3) {
    for (let j = 0; j < 92; j++) {
      const x = (j * 173.3 % (2 * w)) - w;
      glint(c, x, j * 63.8 % (h + 128) - h, 2.2 + 1.9 * Math.sin(t * 3 + j));
    }
  }
}

// Alternating rows at increasing speeds give the wake a sense of depth.
function water(c: Ctx, w: number, h: number, t: number, mud: boolean) {
  const y = mud ? 117 : 20;
  const g = c.createLinearGradient(0, y, 0, y + 240);
  g.addColorStop(0, mud ? "#ffc287" : "#5ddbdd");
  g.addColorStop(.34, mud ? "#b87546" : "#2178ae");
  g.addColorStop(1, mud ? "#713950" : "#1c236b");
  c.fillStyle = g;
  c.fillRect(-w, y, 2 * w, h);
  for (let j = 0; j < 10; j++) {
    const dy = y + j * 11 + j * j * 2;
    const interval = 48 + j * 14;
    const speed = 67 + j * j * 4;
    for (let x = -w - (speed * t + j * 27) % interval; x < w + interval; x += interval) {
      const bob = Math.sin(x * .03 + t * 8) * (j + 1) * .36;
      oval(c, x, dy + bob, interval * .33, .9 + j * .51, mud ? "#753c4779" : "#a6f7ff54");
      oval(c, x + 4, dy + bob - j * .8, interval * .18, 1 + j * .16, mud ? "#ffda99b5" : "#d0ffffb3");
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = w - (i * 187 + t * 115) % (w * 2);
    const dy = y + 15 + (i * 59 % 160);
    if (mud) {
      const r = 3 + 8 * Math.abs(Math.sin(t * 2 + i));
      oval(c, x, dy, r, .8 * r, "#995344");
      oval(c, x - 2, dy - 3, .45 * r, .22 * r, "#faca87");
    } else glint(c, x, dy, 4 + 3.9 * Math.sin(t * 6 + i));
  }
}

function tunnel(c: Ctx, w: number, h: number, t: number) {
  // Faceted rock, lamps, and the rail deck each scroll at a different rate.
  for (let x = -w - (t * 125) % 211; x < w + 220; x += 211) {
    for (const [side, height] of [[-1, 122], [1, 73]] as const) {
      c.beginPath();
      c.moveTo(x - 75, side * h);
      c.lineTo(x - 51, side * 174);
      c.lineTo(x + 6, side * height);
      c.lineTo(x + 40, side * (height + 32));
      c.lineTo(x + 105, side * height);
      c.lineTo(x + 160, side * h);
      c.fillStyle = "#261b47";
      c.fill();
    }
    halo(c, x + 90, 87, 65, "#53efbc93");
    for (let k = -1; k <= 1; k++) {
      const u = x + 90 + k * 14;
      c.save();
      c.translate(u, 87);
      c.rotate(k * .42);
      const tall = k ? 45 : 69;
      c.beginPath();
      c.moveTo(-10, 7);
      c.lineTo(-14, 20 - tall);
      c.lineTo(0, -tall);
      c.lineTo(14, 20 - tall);
      c.lineTo(10, 7);
      c.fillStyle = "#2d9d99";
      c.fill();
      c.lineTo(0, 20 - tall);
      c.lineTo(0, -tall);
      c.lineTo(-14, 20 - tall);
      c.fillStyle = "#94ffcf";
      c.fill();
      glint(c, -6, 12 - tall, 6);
      c.restore();
    }
  }
  for (let x = -w - (t * 275) % 192; x < w + 48; x += 192) {
    c.fillStyle = ink;
    c.fillRect(x - 2, -h, 4, h - 86);
    halo(c, x, -79, 90, "#ffa569cc");
    oval(c, x, -79, 10, 15, "#f89b39");
    oval(c, x, -81, 7, 12, "#fff7b7");
  }
  c.fillStyle = "#251937";
  c.fillRect(-w, 106, w * 2, h);
  for (let x = -w - (t * 397) % 59; x < w + 59; x += 59) {
    c.fillStyle = "#9f5849";
    c.fillRect(x, 109, 51, 20);
    c.fillStyle = "#de9453";
    c.fillRect(x + 1, 109, 47, 5);
    oval(c, x + 25, 120, 3, 3, "#603547");
  }
  c.fillStyle = "#edd3cc";
  c.fillRect(-w, 103, 2 * w, 5);
}

function fly(c: Ctx, i: number, w: number, h: number, t: number, p: number, returning: boolean) {
  if (i === 1) tunnel(c, w, h, t);
  if (i === 0 || i === 2) water(c, w, h, t, i === 2);
  const destination = returning ? PORTS.length : i;
  const approach = ease((p - .47) / .53);
  if (i === 1) {
    // The destination appears beyond the tunnel mouth as the train exits.
    const radius = 194 * approach;
    if (radius > 0) {
      c.save();
      c.beginPath();
      c.arc(w - 100, 18, radius, 0, TAU);
      c.clip();
      c.fillStyle = "#94d9f8";
      c.fillRect(-w, -h, 2 * w, h + 103);
      drawIslet(c, destination, w - 106, 39, .98, t, undefined, false);
      c.restore();
    }
  } else {
    const height = [24, 0, 112, -88][i]!;
    drawIslet(c, destination, w + 90 - (w - 101) * approach, height, .59 + .45 * approach, t, undefined, false);
  }
  if (i === 3) {
    for (let j = 0; j < 12; j++) {
      const y = (j * 137 + (returning ? -1 : 1) * t * 107 + h * 4) % (2 * h + 180) - h - 90;
      cloud(c, -w + j * 177 % (w * 2), y, 1.33);
    }
  }
  const scale = [3.4, 3.1, 3.3, 2.76][i]!;
  const x = -Math.min(w * .28, 142) * (1 - ease(p)) + 50 * ease(p);
  let y = [88, 98, -14, 27][i]!;
  if (i === 2) y -= Math.sin(p * Math.PI) * 34;
  if (i === 3) y += (returning ? -1 : 1) * (1 - 2 * p) * 38;
  c.save();
  c.translate(x, y);
  if (i === 0) {
    for (let j = 0; j < 30; j++) {
      const a = (t * 2 + j / 30) % 1;
      const dx = j % 3 ? -84 - a * 225 : 94 - a * 51;
      oval(c, dx, 23 - 85 * a * (1 - a) + j % 7 * 2, (1 - a) * 9, 4, "#dcffffc9");
    }
    c.rotate(.036 * Math.sin(t * 6));
  } else if (i === 2) c.rotate(.16 * Math.sin(t * 2) - .08);
  else if (i === 1) c.translate(0, Math.sin(t * 28) * .8);
  c.scale(scale, scale);
  passengerCraft(c, i, t, (u, v, s) => {
    c.save();
    c.translate(u, v);
    c.scale(s, s);
    fairy(c, t, false);
    c.restore();
  });
  c.restore();
}

function gemPool(c: Ctx, x: number, t: number) {
  halo(c, x, 89, 161, "#fde4ffb8");
  oval(c, x, 109, 108, 30, "#854986");
  oval(c, x, 101, 108, 30, "#f8bdff");
  oval(c, x, 101, 90, 21, "#7044c9");
  oval(c, x, 101, 72 + Math.sin(t * 7) * 5, 15, "#58efff");
  oval(c, x, 101, 49, 10, "#fff4fe");
  for (let i = 0; i < RAINBOW_STOPS.length; i++) {
    const a = i * TAU / RAINBOW_STOPS.length + .29 * Math.sin(t * 1.5);
    drawGem(c, i, x + Math.cos(a) * 102, 90 + Math.sin(a) * 26, 14, t);
  }
}

function bunny(c: Ctx, x: number, y: number, size: number, t: number, leap: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(.19 * leap);
  // The hood, soft ears, and paws surround the same fairy seen on the map.
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 6, -16);
    c.rotate(.17 * side - .19 * leap + .08 * Math.sin(t * 9));
    oval(c, 0, -10, 5.9, 15, ink);
    oval(c, 0, -10, 4.8, 14, "white");
    oval(c, 0, -12, 2.7, 8.9, "#ff9ebb");
    c.restore();
  }
  oval(c, -1, -10, 14.6, 13.5, ink);
  oval(c, -1, -10, 13.3, 12.4, "#fffbfe");
  fairy(c, t, false);
  oval(c, -6.5, 7, 4.8, 4.8, ink);
  oval(c, -6.5, 7, 4, 4, "white");
  for (const side of [-1, 1]) {
    oval(c, side * 4, 14, 5.6, 3.7, ink);
    oval(c, side * 4, 14, 4.6, 2.8, "white");
    oval(c, side * 5.4, 14.5, 1.7, 1.3, "#ffadca");
  }
  c.restore();
}

function hop(c: Ctx, w: number, h: number, t: number, p: number, returning: boolean) {
  const arriving = p > .5;
  const at = arriving !== returning ? 4 : PORTS.length;
  const x = arriving ? -92 : 92;
  c.fillStyle = at === 4 ? "#f9abde" : "#92df9a";
  c.fillRect(-w, 55, w * 2, h);
  drawIslet(c, at, 135, 33, .94, t, undefined, false);
  for (let j = 0; j < 38; j++) {
    const u = -w + j * 137 % (2 * w), v = 69 + j * 83 % (h - 69);
    glint(c, u, v, 4 + 2 * Math.sin(t * 4 + j), "#ffffedb9");
  }
  gemPool(c, x, t);
  // Leap down past the near lip. The same arc plays in reverse on exit.
  const k = unit(((arriving ? 1 - p : p) - .075) / .305);
  const leap = 4 * k * (1 - k);
  const u = (arriving ? -1 : 1) * (-130 + 222 * k);
  const y = 65 - 104 * leap + 161 * k ** 5;
  const size = 2.7 - Math.pow(k, 5) * 1.36;
  c.save();
  c.beginPath();
  c.rect(-w, -h, 2 * w, h + 103);
  c.clip();
  bunny(c, u, y, size, t, leap);
  c.restore();
  const portal = ease((.205 - Math.abs(p - .5)) / .088);
  if (portal > 0) {
    c.save();
    c.globalAlpha = portal;
    const field = c.createRadialGradient(0, -10, 0, 0, -10, Math.hypot(w,h));
    field.addColorStop(0, "#954aba");
    field.addColorStop(.5, "#422883");
    field.addColorStop(1, "#1a2356");
    c.fillStyle = field;
    c.fillRect(-w, -h, 2 * w, 2 * h);
    for (let j = 0; j < 93; j++) {
      const a = j * 2.4 + t * .44;
      const r = ((j * .048 + t * .84) % 1) ** 2 * Math.hypot(w, h);
      const xx = Math.cos(a) * r, yy = Math.sin(a) * r;
      glint(c, xx, yy, 1 + r * .021, RAINBOW_STOPS[j % 6]!);
      if (j % 12 === 1) drawGem(c, j % 7, xx, yy, 6 + r * .052, t);
    }
    c.rotate(.34 * Math.sin((p - .5) * 16));
    bunny(c, 0, 32, 3.4 * portal, t, 0);
    c.restore();
  }
}

function title(c: Ctx, i: number, p: number, returning: boolean, h: number) {
  const lead = ["Sailing to", "Through the mountain to", "Flying over Mud Valley to", "Balloon ride to", "Through the gem portal to"][i]!;
  const name = returning ? "Garden Isle" : PORTS[i]!.name;
  // Tall phones have spare sky above and below the passenger. Enlarge both
  // captions there, without pushing them into the action in landscape.
  const captionScale = Math.min(1.5, h / 275);
  h /= captionScale;
  c.scale(captionScale, captionScale);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = "#fff8da";
  c.font = "750 17px ui-rounded, system-ui, sans-serif";
  c.strokeStyle = "#2c1d59a8";
  c.lineWidth = 4;
  const y = -Math.min(h - 49, 311);
  c.strokeText(lead, 0, y);
  c.fillText(lead, 0, y);
  c.font = "900 38px ui-rounded, system-ui, sans-serif";
  c.lineWidth = 6;
  c.strokeText(name, 0, y + 40);
  c.fillText(name, 0, y + 40);
  const bottom = Math.min(h - 33, 327);
  roundRect(c, -81, bottom - 28, 162, 45, 21);
  c.fillStyle = "#2d1e54d9";
  c.fill();
  c.fillStyle = "#fffaf2";
  c.font = "750 15px ui-rounded, system-ui, sans-serif";
  c.fillText("Tap to skip", 0, bottom - 8);
  roundRect(c, -53, bottom, 106, 4, 2);
  c.fillStyle = "#9e8fc5";
  c.fill();
  if (p > 0) {
    roundRect(c, -53, bottom, 106 * p, 4, 2);
    c.fillStyle = "#ffe68b";
    c.fill();
  }
}

export function drawRide(c: Ctx, index: number, elapsed: number, returning: boolean, viewport: Bounds): void {
  const t = Math.min(Math.max(0, elapsed), RIDE_SECONDS);
  const p = t / RIDE_SECONDS;
  const width = viewport.right - viewport.left, height = viewport.bottom - viewport.top;
  const scale = Math.min(width / 640, height / 550);
  if (!(scale > 0) || !Number.isFinite(t) || !Number.isInteger(index) || !skies[index]) return;
  const w = width / scale / 2, h = height / scale / 2;
  c.save();
  c.translate(viewport.left + width / 2, viewport.top + height / 2);
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = "round";
  c.save();
  if (returning) c.scale(-1, 1);
  backdrop(c, index, w, h, t);
  if (index === 4) hop(c, w, h, t, p, returning);
  else fly(c, index, w, h, t, p, returning);
  c.restore();
  title(c, index, p, returning, h);
  c.restore();
}
