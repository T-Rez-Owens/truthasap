import { MAX_TILE, MIN_TILE, type Pos } from "./world";

const SPEED = 6; // tiles per second
const ACCELERATION = 24;
const TRAIL_LENGTH = 16;
const SAMPLES_PER_SECOND = 60;

function bounded(x: number, y: number): Pos {
  return {
    x: Math.max(MIN_TILE, Math.min(MAX_TILE, x)),
    y: Math.max(MIN_TILE, Math.min(MAX_TILE, y)),
  };
}

function between(from: Pos, to: Pos, t: number): Pos {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

// The fairy flies over water and obstacles. Only the island bounds apply.
// All motion and trail samples use simulation time, independent of painting.
export class GardenFlight {
  pos: Pos = { x: 7, y: 8 };
  facing: 1 | -1 = 1;
  moving = false;
  readonly trail: Pos[] = [];
  target: Pos | null = null;
  private origin = this.pos;
  private elapsed = 0;
  private duration = 0;
  private arrived?: () => void;
  private speed = 0;
  private sampleClock = 0;

  fly(to: Pos, arrived: () => void): void {
    this.stop();
    if (!Number.isFinite(to.x) || !Number.isFinite(to.y)) return;
    const end = bounded(to.x, to.y);
    const distance = Math.hypot(end.x - this.pos.x, end.y - this.pos.y);
    if (distance === 0) {
      arrived();
      return;
    }
    this.origin = this.pos;
    this.target = end;
    this.duration = Math.min(1.1, 0.32 + distance * 0.028);
    this.elapsed = 0;
    this.arrived = arrived;
    this.moving = true;
  }

  stop(): void {
    this.target = null;
    this.arrived = undefined;
    this.moving = false;
    this.speed = 0;
  }

  step(dt: number, bearing: number, direction: Pos): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const previous = this.pos;
    const length = Math.hypot(direction.x, direction.y);
    if (length > 0) {
      if (this.target) this.stop();
      // Undo the current bearing continuously, including during a camera spin.
      const cos = Math.cos(bearing), sin = Math.sin(bearing);
      const dx = (direction.x * cos + direction.y * sin) / length;
      const dy = (direction.y * cos - direction.x * sin) / length;
      // Integrate the approach to cruising speed so small and large ticks agree.
      const gain = (SPEED - this.speed) * (1 - Math.exp(-ACCELERATION * dt));
      this.speed += gain;
      const distance = SPEED * dt - gain / ACCELERATION;
      this.pos = bounded(previous.x + dx * distance, previous.y + dy * distance);
    } else if (this.target) {
      this.elapsed += dt;
      const t = Math.min(1, this.elapsed / this.duration);
      this.pos = t === 1 ? this.target : between(this.origin, this.target, t * t * (3 - 2 * t));
    } else if (!this.moving && !this.trail.length) {
      return;
    }

    const dx = this.pos.x - previous.x, dy = this.pos.y - previous.y;
    const screenX = dx * Math.cos(bearing) - dy * Math.sin(bearing);
    if (Math.abs(screenX) > 1e-9) this.facing = screenX > 0 ? 1 : -1;
    this.moving = Math.hypot(dx, dy) > 1e-9;
    if (!this.moving) this.speed = 0;
    this.sampleTrail(previous, dt);

    if (this.target && this.elapsed >= this.duration) {
      // Clear the trip first. Interacting with a building can start another trip.
      const arrived = this.arrived;
      this.stop();
      arrived?.();
    }
  }

  private sampleTrail(previous: Pos, dt: number): void {
    this.sampleClock += dt * SAMPLES_PER_SECOND;
    const count = Math.floor(this.sampleClock);
    this.sampleClock -= count;
    if (!count) return;
    if (!this.moving) {
      this.trail.splice(0, count);
      return;
    }
    const samples = Math.min(count, TRAIL_LENGTH);
    const overflow = this.trail.length + samples - TRAIL_LENGTH;
    if (overflow > 0) this.trail.splice(0, overflow);
    for (let i = 0; i < samples; i++) {
      this.trail.push(between(previous, this.pos, 1 - (samples - i) / count));
    }
  }

  near(points: readonly Pos[], range: number): number {
    let nearest = -1;
    let best = range;
    for (const [index, p] of points.entries()) {
      const d = Math.hypot(p.x - this.pos.x, p.y - this.pos.y);
      if (d < best || (nearest === -1 && d === best)) {
        nearest = index;
        best = d;
      }
    }
    return nearest;
  }
}
