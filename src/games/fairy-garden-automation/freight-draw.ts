import { TOP_GEM } from "./palette";
import { MAX_CHUTE } from "./chute";
import { drawGem, roundRect } from "./draw";

type Ctx = CanvasRenderingContext2D;
export function drawGemStack(ctx: Ctx, gems: number[], x: number, y: number, time: number) {
  const count = Math.min(10, gems.length);
  if (!count) return;
  ctx.save();
  ctx.fillStyle = "#41265b45";
  ctx.beginPath();
  ctx.ellipse(x, y, Math.min(13, count * 5), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  let i = 0;
  for (let row = 0; i < count; row++) {
    const width = Math.min(4 - row, count - i);
    for (let j = 0; j < width; j++) {
      drawGem(ctx, gems[i++]!, x + (j - (width - 1) / 2) * 6, y - row * 5 - 3, 4.2, time);
    }
  }
  ctx.restore();
}

type Shot = { at: number; level: number; merge: boolean; x: number };

// The feeder follows actual launches. The brass rings count upgrades,
// and the final crystal chamber shows three pieces joining into one.
export function drawChute(ctx: Ctx, x: number, y: number, rank: number, time: number,
  shot: Shot | null, waiting: number | undefined, enabled: boolean) {
  const age = shot ? Math.max(0, time - shot.at) : 1;
  const pulse = Math.max(0, 1 - age * 7);
  const color = ["#9b704e", "#429c92", "#347fc3", "#8956d8"][rank] ?? "#9b704e";
  ctx.save();
  ctx.translate(x, y - 2 * pulse);
  const body = (px: number, py: number, w: number, h: number, fill: string) => {
    roundRect(ctx, px, py, w, h, 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "#472958";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  // Tapered hopper with a dark inner lip and two metal side braces.
  ctx.beginPath();
  ctx.moveTo(-15, -11);
  ctx.lineTo(15, -11);
  ctx.lineTo(6, 1);
  ctx.lineTo(-6, 1);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#472958";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  body(-7, -4, 14, 13, color);
  ctx.fillStyle = "#ffffff70";
  ctx.fillRect(-5, -3, 3, 10);
  body(-9, 6, 18, 4, enabled ? "#ffdc70" : "#ac9bae");
  body(-16, -15, 32, 6, color);
  body(-12, -14, 24, 4, "#443453");
  for (let n = 0; n < rank; n++) body(-9, -5 + n * 3.5, 18, 2.5, "#ffdc70");
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#fff0b5";
    ctx.fillRect(side * 14 - 1, -13, 2, 2);
    if (rank >= 2) body(side * 12 - 2, -6, 4, 10, "#78c8fa");
    if (rank === MAX_CHUTE) {
      const closing = shot?.merge ? Math.max(0, 1 - age * 8) : 0;
      drawGem(ctx, closing ? shot!.level : waiting ?? 0, side * (13 + closing * 4), -1.5, 4, time);
    }
  }
  if (shot?.merge && pulse) drawGem(ctx, Math.min(TOP_GEM, shot.level + 1), 0, 3, 4 + 2 * pulse, time);
  else if (waiting !== undefined) drawGem(ctx, waiting, 0, -11, 4, time);
  if (pulse && !shot?.merge) {
    ctx.fillStyle = `rgba(255,240,124,${pulse})`;
    ctx.beginPath();
    ctx.ellipse(0, 10, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
