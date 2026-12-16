import { roadColors } from "./circuits";
import { mountCockpit } from "./cockpit";
import { DwarfBuilder } from "./dwarf";
import { drawDwarfView } from "./dwarf-view";
import { CAPACITY, dump, problem, scoop } from "./sandbox";
import { drawSandbox, sandboxPick, sandboxStep } from "./sandbox-view";
import { GEM_LADDER } from "./palette";
import { roadReach } from "./road-traffic";
import { driveStep, facingTile, indexOfTile, machineCanEnter, terrainAt, type Machine, type Pos, type World } from "./world";
import type { EffectId } from "./effects";
import type { SaveData } from "./save";
import type { mapViewport } from "./viewport";

type Mode = "scoop" | "dump";
type Motion = { kind: Mode; at: Pos; progress: number };
type Driver = { id: number; dwarf: DwarfBuilder } | { machine: Machine };
type Feedback = { finish: (at: Pos) => void; change: (sound: EffectId) => void };
const keys: Record<string, string> = {
  arrowup: "forward", w: "forward", arrowdown: "back", s: "back",
  a: "left", arrowleft: "left", d: "right", arrowright: "right",
  q: "turnLeft", "[": "turnLeft", e: "turnRight", "]": "turnRight",
  " ": "work", enter: "work", escape: "exit", "3": "remove", c: "color",
};

// The cab and dwarf inhabit the live garden. No temporary grid or
// second inventory is needed when the camera returns to the fairy.
export class Fieldwork {
  readonly dwarf?: DwarfBuilder;
  readonly dwarfId?: number;
  private readonly machine?: Machine;
  private readonly deck: ReturnType<typeof mountCockpit>;
  private mode: Mode = "scoop";
  private motion: Motion | null = null;
  private aim: Pos;
  private angle = .48;
  private dragDistance = 0;
  private notice = "";
  private noticeTime = 0;

  constructor(root: HTMLElement, private world: World, private save: SaveData, driver: Driver, private feedback: Feedback) {
    if ("dwarf" in driver) {
      if (!roadColors(save.circuits).includes(world.traffic.color)) world.traffic.color = -1;
      this.dwarf = driver.dwarf;
      this.dwarfId = driver.id;
      this.aim = this.dwarf.aim;
    } else {
      this.machine = driver.machine;
      this.aim = facingTile(driver.machine);
      this.aimNearby();
    }
    const mode = this.dwarf ? "dwarf" : "sandbox";
    root.dataset.cockpit = mode;
    this.deck = mountCockpit(root, mode, action => this.action(action));
    this.say(this.dwarf ? "WASD walk · Q/E turn · C color · Space build" : "Aim and tap soil · Q/E orbit · WASD drive", 4);
  }

  private aimNearby() {
    const m = this.machine!;
    this.aim = facingTile(m);
    if (!problem(this.world, m, this.aim, this.mode)) return;
    for (const [x, y] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const at = { x: Math.round(m.x) + x, y: Math.round(m.y) + y };
      if (!problem(this.world, m, at, this.mode)) {
        this.aim = at;
        break;
      }
    }
  }

  private get locked() { return !this.save.atlas.routes[1]?.trips; }
  private say(message: string, duration = 1.65) {
    this.noticeTime = duration;
    this.notice = message;
  }

  key(key: string, repeat: boolean) {
    const action = key === "1" ? this.dwarf ? "road" : "scoop" : key === "2" ? this.dwarf ? "rail" : "dump" : keys[key];
    if (action && !(repeat && ["turnLeft", "turnRight", "exit", "work", "color"].includes(action))) this.action(action);
  }

  point(screen: Pos, tap: boolean, secondary = false) {
    if (this.machine && !this.motion) {
      const at = sandboxPick(this.world, this.machine, this.angle, screen);
      if (!at) return;
      this.aim = at;
      if (tap && secondary) this.mode = "dump";
    }
    if (tap) this.action("work");
  }

  drag(dx: number) {
    if (this.machine) this.angle += dx * .009;
    else {
      this.dragDistance += dx;
      if (Math.abs(this.dragDistance) > 52) {
        this.dwarf!.turn(-Math.sign(this.dragDistance));
        this.dragDistance = 0;
      }
    }
  }

  action(key: string) {
    const d = this.dwarf;
    const m = this.machine;
    this.noticeTime = 0;
    if (key === "exit") {
      this.deck.destroy();
      this.feedback.finish(d ? d.pos : m!);
      return;
    }
    if (key === "turnLeft" || key === "turnRight") {
      const delta = key === "turnLeft" ? -1 : 1;
      if (d) d.turn(delta);
      else this.angle += delta * Math.PI / 4;
      return;
    }
    if (this.motion) return;
    if (key === "forward" || key === "back" || key === "left" || key === "right") {
      if (d) {
        if (d.busy) return;
        if (!d.move(key)) this.say("Try a clear tile.", .6);
      } else if (m && !m.path.length) {
        const dir = ({ forward: "ne", back: "sw", left: "nw", right: "se" } as const)[key];
        if (!driveStep(this.world, m, sandboxStep(this.angle, dir))) {
          const { x, y } = facingTile(m);
          this.say(this.world.traffic.manual && machineCanEnter(this.world, x, y)
            ? "Outside road reach. Drive toward a road or turn off manual road limits."
            : "Path blocked. Turn or try another tile.");
        }
        const next = m.path[0];
        this.aim = next ? { x: 2 * next.x - Math.round(m.x), y: 2 * next.y - Math.round(m.y) } : facingTile(m);
      }
      return;
    }
    if (d) {
      if (key === "color") {
        if (d.busy) return;
        if (!d.cycleColor(this.save.circuits)) return this.say("Grind gems to unlock their road colors.", 3);
        this.feedback.change("ready");
        return;
      }
      if (key === "rail" && this.locked) return this.say("First bring a train back from Copper Cay.", 3);
      if (key === "road" || key === "rail" || key === "remove") d.tool = key;
      if (key !== "work") return;
      const error = d.build(this.save);
      if (error) return this.say(error);
      this.feedback.change("road");
    } else if (m) {
      if (key === "scoop" || key === "dump") this.mode = key;
      if (key !== "work") return;
      const error = problem(this.world, m, this.aim, this.mode);
      if (error) return this.say(error);
      this.motion = { at: this.aim, kind: this.mode, progress: 0 };
    }
  }

  step(dt: number) {
    this.noticeTime -= dt;
    const d = this.dwarf;
    if (d) {
      d.step(dt);
      const issue = d.problem(this.save);
      const { x, y } = d.aim;
      const tile = indexOfTile(x, y);
      const traffic = this.world.traffic;
      let hint = "Tap or Space · 1 plan or 1 metal";
      if (d.tool === "remove") hint = "Tap or Space to remove for free";
      else if (d.tool === "rail" && this.world.paths.has(tile)) {
        const color = traffic.colors.get(tile) ?? -1;
        const reach = roadReach(color);
        hint = "Rail keeps " + (GEM_LADDER[color]?.name ?? "Plain") + " · " + reach + (reach === 1 ? " tile" : " tiles");
      }
      this.deck.refresh(d.tool, this.save.metal + " metal · " + this.world.plans + " plans",
        this.noticeTime > 0 ? this.notice : issue ?? hint, !issue, this.locked, traffic.color, d.upgrading);
      return;
    }
    const m = this.machine!;
    const motion = this.motion;
    if (motion) {
      const before = motion.progress;
      motion.progress = Math.min(1, before + dt / .9);
      if (before < .55 && motion.progress >= .55) {
        const terrain = terrainAt(this.world, motion.at.x, motion.at.y);
        const error = (motion.kind === "scoop" ? scoop : dump)(this.world, m, motion.at);
        if (error) this.say(error);
        else {
          if (motion.kind === "dump" && terrain === "rock") this.say("Mine open to depth " + this.world.meadow?.depth);
          if (motion.kind === "dump" && terrain === "water") this.say("New land above water!");
          this.feedback.change("dig");
        }
      }
      if (motion.progress >= 1) this.motion = null;
    }
    const issue = problem(this.world, m, this.aim, this.mode);
    this.deck.refresh(this.mode, "Bucket " + (m.bucket ?? 0) + " / " + CAPACITY,
      this.noticeTime > 0 ? this.notice : motion ? "Moving soil…" : issue ?? (this.mode === "scoop"
        ? "Scoop soil · The mud pit refills" : "Dump on land, shore water or mountain rock"), !issue && !motion, false);
  }

  draw(ctx: CanvasRenderingContext2D, time: number, bounds: ReturnType<typeof mapViewport>) {
    const d = this.dwarf;
    if (d) drawDwarfView(ctx, this.world, d.pose, d.aim, d.tool, !d.problem(this.save), d.progress, time, bounds);
    else drawSandbox(ctx, this.world, this.machine!, this.aim, this.mode, this.motion, this.angle, time, bounds);
  }
}
