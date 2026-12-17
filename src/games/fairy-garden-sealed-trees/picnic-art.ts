import { findCreatureKind, type CreatureKind } from "./creatures";
import { circle, drawCreature, ellipse, heart, roundRect } from "./draw";
import { EAT_SECONDS, MEAL_INTERVAL, WALK_SECONDS, picnicParty } from "./picnic";
import type { Pos, World } from "./world";

type Ctx = CanvasRenderingContext2D;
type Project = (p: Pos) => Pos;

function cloth(ctx: Ctx, p: Pos, color: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-.12);
  roundRect(ctx, -10, -4, 20, 13, 2);
  ctx.fillStyle = "#532c4b44";
  ctx.fill();
  roundRect(ctx, -10, -6, 20, 13, 2);
  ctx.fillStyle = "#fff9da";
  ctx.fill();
  ctx.lineWidth = .8;
  ctx.strokeStyle = "#893354";
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.globalAlpha = .7;
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * 4 - .9, -5.5, 1.8, 12);
  for (let i = -1; i <= 1; i++) ctx.fillRect(-9.5, i * 4 - .45, 19, 1.9);
  for (const side of [-1, 1]) {
    for (let y = -4; y <= 4; y += 2) ctx.fillRect(side < 0 ? -12 : 10, y, 2, 1);
  }
  ctx.restore();
}

function basket(ctx: Ctx, p: Pos, food: boolean) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "#82452b";
  ellipse(ctx, 0, -3.2, 3.5, 4.5);
  ctx.stroke();
  if (food) {
    for (let i = -1; i <= 1; i++) {
      ellipse(ctx, i * 2, -4.7, 1.45, 3.1, i * .55);
      ctx.fillStyle = i ? "#51923a" : "#9bdf53";
      ctx.fill();
    }
    circle(ctx, 1, -4.2, 1.7);
    ctx.fillStyle = "#f36843";
    ctx.fill();
  }
  roundRect(ctx, -4.6, -3.6, 9.2, 5.3, 1.8);
  ctx.fillStyle = "#e99b4c";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffe29a";
  ctx.fillRect(-4, -2.9, 8, 1.2);
  ctx.fillRect(-2, -.5, 4, 1);
  ctx.restore();
}

// Keep the visitor on a walkable grid path as the world spins. Transfers
// between island stations leave the surface until the opposite landing.
function travelPose(path: Pos[], fraction: number, project: Project) {
  const progress = Math.min(path.length - 1, Math.max(0, fraction * (path.length - 1)));
  const index = Math.floor(progress);
  const from = path[index]!, to = path[index + 1] ?? from;
  const t = progress - index;
  const a = project(from), b = project(to);
  const transfer = Math.hypot(to.x - from.x, to.y - from.y) > 2;
  const k = transfer ? Math.round(t) : t;
  return {
    x: a.x + k * (b.x - a.x), y: a.y + k * (b.y - a.y),
    opacity: transfer ? (1 - Math.sin(Math.PI * t)) ** 2 : 1,
    facing: b.x >= a.x ? 1 as const : -1 as const,
  };
}

export type WelcomeStyle = "lanterns" | "flags";

// The decorations chosen with the forest friends remain on every blanket.
export function garland(ctx: Ctx, x: number, y: number, scale: number, style: WelcomeStyle, t: number) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.strokeStyle = "#62404a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-16, 14);
  ctx.lineTo(-16, -4);
  ctx.quadraticCurveTo(0, 6, 16, -4);
  ctx.lineTo(16, 14);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(i * 6, 1 - .7 * i * i);
    ctx.rotate(Math.sin(t * 2.2 + i) * .14);
    if (style === "flags") {
      ctx.fillStyle = i % 2 ? "#ff685c" : "#ffe774";
      ctx.beginPath();
      ctx.moveTo(-2.6,0);
      ctx.lineTo(2.6,0);
      ctx.lineTo(0,5.3);
      ctx.fill();
    } else {
      circle(ctx, 0, 2, 4.1 + .5 * Math.sin(t * 3 + i));
      ctx.fillStyle = "#fadb655e";
      ctx.fill();
      ellipse(ctx, 0, 2, 2.2, 2.7);
      ctx.fillStyle = "#ffad43";
      ctx.fill();
      ellipse(ctx, 0, 2, 1, 2);
      ctx.fillStyle = "#fff6ab";
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawPicnics(
  ctx: Ctx, world: World, time: number, orient: Project, wear?: (kind: CreatureKind) => CreatureKind, style?: WelcomeStyle,
): void {
  const { blankets, food, next } = world.picnic;
  const party = picnicParty(world);
  const colors = ["#ff476c", "#9b61e4", "#24ad9b"];
  ctx.save();
  const view = ctx.getTransform();
  for (let i = 0; i < blankets.length; i++) {
    const mat = blankets[i]!, point = orient(mat);
    const sx = view.a * point.x + view.c * point.y + view.e;
    const sy = view.b * point.x + view.d * point.y + view.f;
    const pad = 20 * Math.hypot(view.a, view.b);
    if (sx < -pad || sy < -pad || sx > ctx.canvas.width + pad || sy > ctx.canvas.height + pad) continue;
    cloth(ctx, point, colors[i % colors.length]!);
    if (style) garland(ctx, point.x, point.y - 14, .85, style, time);
    if (mat !== party?.mat) basket(ctx, point, food > 0);
  }
  if (party) {
    const table = orient(party.mat);
    const since = MEAL_INTERVAL - next;
    const coming = next <= WALK_SECONDS;
    const going = !coming && since >= EAT_SECONDS;
    const progress = coming ? 1 - next / WALK_SECONDS : going ? (since - EAT_SECONDS) / WALK_SECONDS : 1;
    const seated = !coming && !going;
    for (let i = 0; i < party.visitors.length; i++) {
      const guest = party.visitors[i]!;
      const side = i ? 1 : -1;
      const wiggle = Math.sin(time * 5 + i * 2);
      const walk = travelPose(guest.path, progress, orient);
      const offset = Math.min(1, 4 * (going ? 1 - progress : progress));
      const x = walk.x + side * 7.25 * offset;
      const y = walk.y + 2 + (seated ? .65 * wiggle : 0);
      ctx.save();
      ctx.globalAlpha *= walk.opacity;
      const kind = findCreatureKind(guest.kind);
      drawCreature(ctx, wear ? wear(kind) : kind, x, y, 6.4, time, {
        happy: seated, shades: guest.spy, facing: seated ? (i ? -1 : 1) : walk.facing,
        hop: seated ? 0 : .11 * Math.abs(Math.sin(time * 11 + i)),
      });
      if (seated) {
        const bite = .5 + .5 * wiggle;
        const bx = x - side * (5 - 2 * bite), by = y - 2 - 5.5 * bite;
        ellipse(ctx, bx + side, by - 2, .9, 2.1, -side * .8);
        ctx.fillStyle = "#3eaa47";
        ctx.fill();
        circle(ctx, bx, by, 2.2 - bite * .65);
        ctx.fillStyle = i ? "#ffac39" : "#ff5279";
        ctx.fill();
        ctx.strokeStyle = "#96353c";
        ctx.lineWidth = .5;
        ctx.stroke();
        const rise = (since * .5 + i / 2) % 1;
        heart(ctx, x, y - 19 - rise * 9, 4);
        ctx.globalAlpha *= Math.sin(Math.PI * rise);
        ctx.fillStyle = "#ff4679";
        ctx.fill();
        ctx.strokeStyle = "#fff7e1";
        ctx.lineWidth = .9;
        ctx.stroke();
      }
      ctx.restore();
    }
    basket(ctx, { x: table.x, y: table.y + 4 }, seated || food > 0);
  }
  ctx.restore();
}
