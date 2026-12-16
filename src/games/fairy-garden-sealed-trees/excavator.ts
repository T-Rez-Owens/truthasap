import { STEP, type Facing, type ScreenPoint } from "./iso";

// The leading tooth is seven pixels behind and five below the bucket pivot.
const OPEN = -Math.atan2(7, 5);
const TOOTH_REACH = Math.hypot(7, 5);

// One scoop, timed by the job so pausing or boosting work also affects the arm.
export function excavatorPose(base: ScreenPoint, facing: Facing, scale: number, phase = 0, target?: ScreenPoint) {
  const { dx, dy } = STEP[facing];
  const side = dx - dy;
  const depth = dx + dy;
  const point = (x: number, y: number) => ({ x: base.x + side * x * scale, y: base.y + y * scale });
  const ease = (from: number, to: number) => {
    const t = Math.max(0, Math.min(1, (phase - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const reach = ease(0, 0.3) - ease(0.81, 1);
  const windUp = ease(0, 0.16) - ease(0.16, 0.3);
  const curl = ease(0.32, 0.48) - ease(0.64, 0.75);
  const lift = ease(0.4, 0.62) - ease(0.81, 1);
  const tip = ease(0.66, 0.75) - ease(0.81, 1);
  const angle = OPEN * reach + (0.7 - OPEN) * curl - 0.55 * tip;
  const soil = ease(0.32, 0.44) - ease(0.7, 0.77);

  // Mud pits are under the tracks, so dig at their forward rim. For landscaping
  // use the projected tile center, including the height of a raised terrace.
  const ground = target && side * (target.x - base.x) > 0 ? target : point(12, 5 * depth);
  const x = side * (ground.x - base.x) / scale;
  const y = (ground.y - base.y) / scale;
  const rise = Math.max(0, depth * x / 2 - y);

  // Swing the boom about a fixed pin. The hydraulic stick extends to meet the
  // ground, curls in under load, then lifts the bucket clear before tipping.
  const sx = -1.92 * side * depth;
  const sy = 0.96 * side - 16;
  const shoulder = point(sx, sy);
  const boom = 1.145 - 0.59 * (reach - lift) + 0.12 * (windUp + lift);
  const forward = 16.25 * Math.cos(boom);
  const elbow = point(sx + forward, sy + depth * forward / 2 - 16.25 * Math.sin(boom) - rise * reach);
  const restX = sx + 11.52;
  const restY = sy + depth * 5.76 + 7.2;
  const pin = point(
    restX + (x - restX) * reach + 3 * windUp - 2 * curl,
    restY + (y - TOOTH_REACH - restY) * reach - 8 * windUp - 14 * lift,
  );
  return { side, shoulder, elbow, pin, ground, angle, soil };
}
