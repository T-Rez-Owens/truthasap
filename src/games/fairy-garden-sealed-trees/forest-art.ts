import type { CreatureKind } from "./creatures";
import { circle, drawCreature, ellipse, roundRect, star } from "./draw";
import { RAINBOW_STOPS } from "./palette";

type Ctx = CanvasRenderingContext2D;

export function clearing(ctx: Ctx, dusk: boolean, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, dusk ? "#494183" : "#76ccce");
  sky.addColorStop(.72, dusk ? "#ffaea1" : "#fff6c7");
  sky.addColorStop(1, "#7dcfa8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 500, 220);
  circle(ctx, 319, 66, 37);
  ctx.fillStyle = "#fff7c7";
  ctx.fill();
  for (let i = 0; i < 17; i++) {
    const x = 32 * i, y = 105 + 22 * Math.sin(i * 7.7);
    ctx.fillStyle = dusk ? "#745487" : "#76bfa4";
    ellipse(ctx, x, y + 53, 48, 59);
    ctx.fill();
    ctx.fillStyle = dusk ? "#593e74" : "#469984";
    ellipse(ctx, x, 181 + 12 * Math.cos(i * 8), 57, 37);
    ctx.fill();
  }
  ctx.fillStyle = dusk ? "#8a80bb" : "#75d6cf";
  ctx.fillRect(0, 175, 500, 45);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = "#fffade88";
    ctx.fillRect(20 * i + 7 * Math.sin(t + i), 177 + i * 27 % 42, 21, 2);
  }
  for (const edge of [0, 500]) {
    ctx.fillStyle = dusk ? "#342953" : "#235f57";
    ellipse(ctx, edge, 91, 25, 158, edge ? .1 : -.1);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const x = edge + (edge ? -1 : 1) * i * 31;
      ellipse(ctx, x, -3 - i * 6 + 3 * Math.sin(i + t), 47, 57 - i * 4);
      ctx.fill();
    }
  }
  for (let i = 1; i < 17; i++) {
    star(ctx, 8 + i * 37 % 491, 30 + i * 37 % 158 + Math.sin(i + t) * 7, 3 + 2 * Math.sin(i + t * 2), 4);
    ctx.fillStyle = "#fffac3";
    ctx.fill();
  }
}

function surf(ctx: Ctx, friend: CreatureKind, steps: number[], t: number, ease: number) {
  const high = steps[0] === 0;
  const route = [[66, 160], [207, high ? 94 : 194], [356, 123], [433, 83]] as const;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#735147";
  for (const [from, to, y] of [[-10, 87, 160], [-10, 210, 94], [510, 350, 123], [510, 420, 83]] as const) {
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(from, y + 39);
    ctx.quadraticCurveTo((from + to) / 2, y + 7, to, y + 7);
    ctx.stroke();
  }
  for (const [x, y] of [[66, 160], [207, 94], [207, 194], [356, 123], [433, 83]] as const) {
    ctx.fillStyle = "#735147";
    roundRect(ctx, x - 52, y, 104, 12, 6);
    ctx.fill();
    ctx.fillStyle = "#a6d963";
    ellipse(ctx, x, y, 54, 5);
    ctx.fill();
  }
  const end = route[steps.length]!;
  const start = route[Math.max(0, steps.length - 1)]!;
  const x = start[0] + (end[0] - start[0]) * ease;
  const jump = steps.length ? Math.sin(Math.PI * ease) : 0;
  const y = start[1] + (end[1] - start[1]) * ease - 33 * jump;
  for (let i = 1; i < 6; i++) {
    circle(ctx, x - 25 - 9 * i, y - 7 + Math.sin(t * 6 - i) * 3, 5 - .7 * i);
    ctx.fillStyle = "#fffcbd";
    ctx.fill();
  }
  drawCreature(ctx, friend, x, y, 21, t, { facing: 1, hop: 0, happy: steps.length === 3 });
  ctx.save();
  ctx.translate(439, 47 - (steps.length === 3 ? ease * 76 : 0) + 3 * Math.sin(t * 3));
  ctx.rotate(.13);
  ctx.fillStyle = "#fff7e5";
  ctx.fillRect(-18, -12, 36, 24);
  ctx.strokeStyle = "#ab765b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(0, 1);
  ctx.lineTo(18, -12);
  ctx.stroke();
  circle(ctx, 0, 0, 5);
  ctx.fillStyle = "#e6616b";
  ctx.fill();
  ctx.restore();
}

function sandwich(ctx: Ctx, steps: number[], ease: number) {
  function layer(y: number, height: number, color: string, w = 128) {
    roundRect(ctx, -w / 2, y, w, height, height / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  layer(-16, 16, "#ce7646");
  layer(-19, 12, "#ffcf79");
  steps.forEach((pair, i) => {
    const offset = i === steps.length - 1 ? (1 - ease) * 60 : 0;
    layer(-25 - i * 15 - offset, 9, RAINBOW_STOPS[pair * 2 + 1]!, 140);
    layer(-32 - i * 15 - offset, 9, RAINBOW_STOPS[pair * 2]!, 133);
  });
  if (steps.length === 3) {
    const top = -86 - (1 - ease) * 73;
    layer(top, 26, "#db8445");
    layer(top, 21, "#ffcc76");
    ctx.fillStyle = "#fff2bb";
    for (let i = 0; i < 8; i++) {
      ellipse(ctx, -45 + i * 13, top + 7 + (i * 5 % 8), 3, 1.4, -.3);
      ctx.fill();
    }
  }
}

export function drawVisit(ctx: Ctx, kind: CreatureKind, steps: number[], t: number, progress: number, firstFlavor?: number) {
  const ease = progress * progress * (3 - 2 * progress);
  ctx.save();
  ctx.scale(ctx.canvas.width / 500, ctx.canvas.height / 220);
  const portal = kind.id === "danger";
  clearing(ctx, portal, t);
  if (kind.id === "leafy") surf(ctx, kind, steps, t, ease);
  else {
    const n = steps.length;
    drawCreature(ctx, kind, 110, 168, 44, t, { facing: 1, hop: 0, happy: n === 3 });
    ctx.fillStyle = "#fff1ca";
    ctx.fillRect(0, 169, 500, 52);
    ctx.fillStyle = "#ee7e7d77";
    for (let i = 0; i < 500; i += 32) ctx.fillRect(i, 169, 16, 52);
    for (let y = 173; y < 220; y += 32) ctx.fillRect(0, y, 500, 16);
    ellipse(ctx, 284, 178, 103, 16);
    ctx.fillStyle = "#fffdfa";
    ctx.fill();
    if (portal) {
      const radius = 47 + 4 * Math.sin(3 * t);
      ellipse(ctx, 410, 98, radius, 71);
      ctx.fillStyle = "#312557";
      ctx.fill();
      ctx.strokeStyle = "#efb7ff";
      ctx.lineWidth = 9;
      ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const a = t + i * Math.PI * 2 / 9;
        star(ctx, 410 + radius * Math.cos(a), 98 + 70 * Math.sin(a), 7, 4);
        ctx.fillStyle = "#fff2a7";
        ctx.fill();
      }
      if (n === 3) {
        star(ctx, 410 - 128 * ease, 98 - 30 * Math.sin(ease * Math.PI), 26, 5, .61);
        ctx.fillStyle = "#ffe457";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#fff4cd";
        ctx.stroke();
      }
    }
    if (!portal || n < 2 || (n === 2 && ease < 1)) {
      const sent = portal && n === 2 ? ease : 0;
      ctx.save();
      ctx.translate(284 + 126 * sent, 175 - 77 * sent);
      const scale = (1 - sent) * (portal && n && steps[0] === 0 ? .7 : 1);
      ctx.scale(scale, scale);
      const base = firstFlavor ?? 2;
      sandwich(ctx, portal ? [base, ...[1, 0, 2].filter(i => i !== base)] : steps, portal ? 1 : ease);
      ctx.restore();
    }
  }
  ctx.restore();
}
