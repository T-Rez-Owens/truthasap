import type { DigInput, Dir } from "./dig";

const directions = new Map<string, Dir>([
  ["arrowup", "up"], ["arrowdown", "down"], ["arrowleft", "left"], ["arrowright", "right"],
  ["w", "up"], ["s", "down"], ["a", "left"], ["d", "right"],
]);

// Keys and pointers have independent lifetimes. Releasing the most recent
// direction restores the previous one, without interrupting the other player.
export class MineInput implements DigInput {
  dir: Dir | null = null;
  fairyDir: Dir | null = null;
  private held = new Map<string, { dir: Dir; fairy: boolean }>();

  key(key: string, down: boolean, duo: boolean): boolean {
    const id = key.toLowerCase();
    const dir = directions.get(id);
    if (!dir) return false;
    this.hold(id, down ? dir : null, duo && !id.startsWith("arrow"));
    return true;
  }

  hold(id: string, dir: Dir | null, fairy: boolean): void {
    if (dir) this.held.set(id, { dir, fairy });
    else this.held.delete(id);
    this.dir = this.fairyDir = null;
    for (const move of this.held.values()) {
      if (move.fairy) this.fairyDir = move.dir;
      else this.dir = move.dir;
    }
  }

  reset = (): void => {
    this.held.clear();
    this.dir = this.fairyDir = null;
  };
}
