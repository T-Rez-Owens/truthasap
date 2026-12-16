import { findCreatureKind } from "./creatures";
import { drawCreature, drawFairy, drawGem, ellipse, star } from "./draw";
import "./pool-quest.css";

type Ctx = CanvasRenderingContext2D;
const WIDTH = 760, HEIGHT = 340;
const dwarf = findCreatureKind("lantern");
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const impact = .54;

function oval(c: Ctx, color: string, x: number, y: number, w: number, h: number, tilt = 0) {
  ellipse(c, x, y, w, h, tilt);
  c.fillStyle = color;
  c.fill();
}

function glint(c: Ctx, x: number, y: number, size: number, color = "#fffbd3") {
  star(c, x, y, size, 4, .28);
  c.fillStyle = color;
  c.fill();
}

// The valley is static. Paint it once at the illustration's full resolution.
function evening(c: Ctx) {
  const sky = c.createLinearGradient(0, 0, 0, 195);
  sky.addColorStop(0, "#4c4398");
  sky.addColorStop(.48, "#be90dd");
  sky.addColorStop(.9, "#ffd3ae");
  c.fillStyle = sky;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 1; i < 46; i++) glint(c, i * 113 % WIDTH, 5 + i * i % 110, 1 + i % 3);
  const halo = c.createRadialGradient(150, 59, 17, 150, 59, 86);
  halo.addColorStop(0, "#fff6bb88");
  halo.addColorStop(1, "#ffdeaf00");
  c.fillStyle = halo;
  c.fillRect(64, -26, 172, 172);
  oval(c, "#fff4c6", 150, 59, 26, 26);
  for (const [x, y] of [[109, 88], [247, 80], [459, 60], [660, 35]] as const) {
    oval(c, "#ffdeef69", x, y, 67, 4);
    oval(c, "#ffdeef69", x + 20, y - 8, 23, 2);
  }
  for (let i = 0; i < 12; i++) {
    oval(c, "#8768ac", i * 82 - 50, 192 + 32 * Math.sin(i * 2.4), 122, 53);
  }
  for (let i = 0; i < 63; i++) {
    const x = i * 13, y = 146 + 18 * Math.sin(x * .018) - 25 * Math.sin(x * .07) ** 2;
    c.fillStyle = "#4d4d85";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 23, 197);
    c.lineTo(x - 23, 197);
    c.fill();
  }
  // A little timber-framed mine in the hillside.
  for (const [x, y, r] of [[704, 64, 90], [644, 132, 91], [753, 126, 84]] as const) {
    oval(c, "#47406c", x, y, r, r);
    oval(c, "#726197", x, y - 9, r - 3, r - 6);
    oval(c, "#af92ba", x - 18, y - 38, r * .49, 17, -.48);
  }
  oval(c, "#342746", 675, 157, 52, 69);
  c.fillStyle = "#88517b";
  for (const x of [613, 720]) {
    c.fillRect(x, 88, 18, 103);
    c.fillStyle = "#d79472";
    c.fillRect(x, 88, 8, 103);
    c.fillStyle = "#88517b";
  }
  c.fillRect(597, 73, 155, 23);
  c.fillStyle = "#f6b981";
  c.fillRect(597, 73, 155, 9);
  for (const x of [621, 729]) oval(c, "#503151", x, 85, 4, 4);
  for (const x of [642, 704]) {
    c.fillStyle = "#ffc05a";
    c.fillRect(x, 106, 12, 20);
    oval(c, "#ffcc6244", x + 6, 116, 22, 26);
    oval(c, "#fff6af", x + 6, 116, 4, 7);
  }
  oval(c, "#427d77", 390, 306, 815, 142);
  oval(c, "#65aca0", 405, 260, 436, 76);
  for (let i = 0; i < 35; i++) {
    const x = (i * 79) % WIDTH, y = 168 + (i * 23) % 149;
    oval(c, "#34626e50", x, y, 3 + (i % 9), 2);
  }
  for (const side of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const x = (side < 0 ? WIDTH : 0) + side * i * 16;
      const y = 167 + i * 5;
      if (side < 0 && i > 2) continue;
      oval(c, "#244e67", x, y, 54, 45);
      oval(c, "#378778", x, y - 11, 47, 35);
      oval(c, "#65c59d", x - 15, y - 31, 18, 7, -.43);
    }
    for (let i = 0; i < 24; i++) {
      const x = (side < 0 ? WIDTH : 0) + side * ((i * 41) % 152);
      const y = 306 + 35 * Math.sin(i * 4) ** 2 - 45 * (1 - i / 24);
      oval(c, "#20546a", x, y + 54, 31, 68, side * .36);
      oval(c, "#2d8277", x, y + 32, 13, 50, -side * .47);
      if (i % 3 === 0) {
        for (let j = 0; j < 5; j++) {
          const a = j * Math.PI * .4;
          oval(c, i % 2 ? "#ffbadd" : "#ebe1ff", x + Math.cos(a) * 8, y + Math.sin(a) * 8, 7, 7);
        }
        oval(c, "#ffca59", x, y, 6, 6);
      }
    }
  }
}

function pool(c: Ctx, t: number, magic: number) {
  const w = 183 + magic * 102, h = 45 + magic * 24;
  const x = WIDTH / 2, y = 238;
  oval(c, "#15365266", x, y + 22, w + 21, h + 15);
  oval(c, "#523e8a", x, y + 18, w + 14, h + 12);
  oval(c, "#ac91ed", x, y + 12, w + 14, h + 12);
  oval(c, "#fff1cf", x, y, w + 16, h + 11);
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20;
    oval(c, i % 2 ? "#7bbada" : "#ee9cbf", x + (w + 8) * Math.cos(a), y + (h + 5) * Math.sin(a), 4, 4);
  }
  c.save();
  ellipse(c, x, y, w, h);
  c.clip();
  const water = c.createLinearGradient(0, y - h, 0, y + h);
  water.addColorStop(0, "#185794");
  water.addColorStop(.38, "#269ed0");
  water.addColorStop(1, "#88f8ef");
  c.fillStyle = water;
  c.fillRect(x - w, y - h, w * 2, h * 2);
  for (let i = 0; i < 48; i++) {
    const u = (i * 71 % 97) / 48 - 1, v = (i * 13 % 51) / 25 - 1;
    oval(c, "#e9fffe72", x + u * w + 7 * Math.sin(t * 2 + i), y + v * h, 4 + i % 16, 1.3);
  }
  c.restore();
  // A pool ladder stays on the lip as the magic widens the basin.
  const ladder = x - w * .78;
  c.lineCap = "round";
  for (const d of [-17, 17]) {
    c.beginPath();
    c.moveTo(ladder + d, y + h * .62);
    c.lineTo(ladder + d, y - 10);
    c.bezierCurveTo(ladder + d, y - 31, ladder + d + 11, y - 31, ladder + d + 11, y);
    c.strokeStyle = "#534c84";
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = "#e7f8fe";
    c.lineWidth = 5;
    c.stroke();
  }
  for (const dy of [1, 13]) {
    c.fillStyle = "#d2f6ff";
    c.fillRect(ladder - 17, y + dy, 34, 6);
  }
  for (let i = 0; i < 18 && magic > 0; i++) {
    const a = i * Math.PI / 9 + .29 * t;
    glint(c, x + (w + 18) * Math.cos(a), y + (h + 3) * Math.sin(a) - (i * 23 % 80), magic * (6 + 4 * Math.sin(t * 3 + i)));
  }
}

function splash(c: Ctx, age: number, force: number) {
  if (age < 0 || age > 1) return;
  c.save();
  c.globalAlpha = 1 - age;
  for (let i = 0; i < 2; i++) {
    const radius = (22 + 138 * age) * force * (1 - i * .29);
    ellipse(c, 380, 238, radius, radius * .24);
    c.strokeStyle = "#e6ffff";
    c.lineWidth = 4 - age * 2;
    c.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const dx = (1 + i % 9) * age * 16 * force * (i % 2 ? 1 : -1);
    const dy = ((295 + i * 37 % 118) * age - 510 * age * age) * force;
    if (dy < 0) continue;
    if (i % 4 === 0) glint(c, 380 + dx, 238 - dy, 9);
    else oval(c, i % 3 ? "#d6ffff" : "#7be9ff", 380 + dx, 238 - dy, 4, 8, Math.sign(dx) * .38);
  }
  c.restore();
}

function scene(c: Ctx, backdrop: HTMLCanvasElement, step: number, age: number, t: number) {
  c.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
  const magic = step === 3 ? ease(age / 1.1) : 0;
  pool(c, t, magic);
  const flight = step === 0 ? ease(age / 1.45) : 1;
  const pass = step ? step === 1 ? ease(age / .65) : 1 : 0;
  const x = 28 + flight * 308 - magic * 91, y = 177 - 50 * flight - 62 * Math.sin(flight * Math.PI) + magic * 72;
  for (let i = 0; i < 15; i++) {
    const delay = i * 9;
    const height = Math.sin(i + t * 3);
    glint(c, x - 25 - delay, y + height * 14 + delay * .22, (1 - i / 15) * (6 + 2 * height));
  }
  c.save();
  c.translate(x, y);
  c.scale(2.9, 2.9);
  drawFairy(c, 0, 0, t, 1);
  c.restore();
  drawCreature(c, dwarf, 590, 184, 44, t, { facing: -1, hop: 0, happy: true });
  const drop = step === 2 ? age - impact : step === 3 ? 5 : -impact;
  const bounce = (since: number, duration: number, height: number) => {
    const f = clamp(since / duration);
    return 4 * height * f * (1 - f);
  };
  const lift = drop < 0 ? 123 * (1 - (1 + drop / impact) ** 2)
    : bounce(drop, .75, 91) + bounce(drop - .75, .44, 32);
  const gemX = 542 - 162 * pass;
  const gemY = 220 - lift + (1 - pass) * 34 - 40 * Math.sin(pass * Math.PI) + 4 * Math.sin(t * 3) * Number(drop > 1.2);
  if (step >= 2) oval(c, "#3254a87d", 380, 239, 26, 5);
  drawGem(c, 0, gemX, gemY, 23, t);
  glint(c, gemX - 15, gemY - 16, 7 + 2 * Math.sin(t * 4));
  for (const [start, force] of [[0, 1], [.75, .58], [1.19, .34]] as const) splash(c, drop - start, force);
  if (drop >= 0) {
    for (let i = 0; i < 12; i++) {
      const f = (drop * .45 + i * .41) % 1;
      glint(c, 380 + Math.sin(13 * i + f) * (44 + f * 84), 231 - f * 144, 8 * Math.sin(f * Math.PI), "#fff18c");
    }
  }
}

const pages = [
  { who: "Fairy", words: "May I play with just one gem? I’ll be ever so careful!", action: "Ask the dwarf",
    scene: "A fairy flies over a little swimming pool to a dwarf holding a pink gem." },
  { who: "Dwarf", words: "Here, take my pink one. Just mind the swimming pool…", action: "Drop it",
    scene: "The dwarf offers one pink gem. It floats to the tip of the fairy’s wand." },
  { who: "Fairy", words: "It bounced! And look at all that sparkle! Let’s build a gigantic magical pit.", action: "Build the pit",
    scene: "The gem falls into the pool, splashes and bounces in a shower of golden stars." },
  { who: "Fairy", words: "There’s room for everyone! Swim, splash and bounce gems for sparkle.", action: "Dive in",
    scene: "The pool grows into a great sparkling pit. The pink gem floats in the middle." },
] as const;

export function openPoolQuest(root: HTMLElement, finish: () => void, later: () => void): void {
  if (root.querySelector(".fgst-pool-quest[open]")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-pool-quest";
  dialog.setAttribute("aria-label", "One little gem");
  const header = document.createElement("header");
  const title = document.createElement("strong");
  title.textContent = "One little gem";
  const button = (label: string, run: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = run;
    return b;
  };
  const close = button("×", () => leave(false));
  close.setAttribute("aria-label", "Close and play later");
  header.append(title, close);
  const canvas = document.createElement("canvas");
  const backdrop = document.createElement("canvas");
  for (const layer of [canvas, backdrop]) {
    layer.width = WIDTH * 2;
    layer.height = HEIGHT * 2;
    layer.getContext("2d")!.scale(2, 2);
  }
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d")!;
  evening(backdrop.getContext("2d")!);
  const message = document.createElement("div");
  message.setAttribute("aria-live", "polite");
  message.setAttribute("aria-atomic", "true");
  const speaker = document.createElement("strong");
  const dialogue = document.createElement("p");
  message.append(speaker, dialogue);
  const footer = document.createElement("footer");
  const skip = button("Skip story", () => leave(true));
  const progress = document.createElement("span");
  const dots = pages.map(() => document.createElement("i"));
  progress.append(...dots);
  const next = button("", () => {
    if (waiting || done) return;
    if (step === pages.length - 1) return leave(true);
    step++;
    started = performance.now();
    display();
  });
  footer.append(skip, progress, next);
  dialog.append(header, canvas, message, footer);
  root.append(dialog);
  let step = 0, started = performance.now(), frame = 0;
  let waiting = false, done = false;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const age = () => still ? 4 : Math.max(0, (performance.now() - started) / 1000);

  function display() {
    const page = pages[step]!;
    canvas.setAttribute("aria-label", page.scene);
    dots.forEach((dot, i) => dot.classList.toggle("lit", i <= step));
    progress.setAttribute("aria-label", "Page " + (step + 1) + " of " + pages.length);
    waiting = !still && step === 2 && age() < impact + .36;
    speaker.textContent = page.who;
    dialogue.textContent = waiting ? "Oops…" : page.words;
    next.textContent = waiting ? "Splash!" : page.action;
    next.setAttribute("aria-disabled", String(waiting));
    if (still) scene(ctx, backdrop, step, 4, 0);
  }
  function animate(now: number) {
    if (done || !dialog.open || !dialog.isConnected) return;
    const elapsed = age();
    if (waiting && elapsed >= impact + .36) display();
    scene(ctx, backdrop, step, elapsed, now / 1000);
    frame = requestAnimationFrame(animate);
  }
  function leave(completed: boolean) {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    if (dialog.open) dialog.close();
    dialog.remove();
    if (completed) finish();
    else later();
  }
  dialog.onkeydown = event => {
    event.stopPropagation();
    if (event.repeat && [" ", "Enter"].includes(event.key)) event.preventDefault();
  };
  dialog.onkeyup = event => event.stopPropagation();
  dialog.oncancel = event => {
    event.preventDefault();
    leave(false);
  };
  dialog.onclose = () => leave(false);
  display();
  dialog.showModal();
  next.focus({ preventScroll: true });
  if (!still) animate(started);
}
