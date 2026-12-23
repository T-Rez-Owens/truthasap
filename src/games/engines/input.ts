/**
 * Keyboard and gamepad controls. Up to four players share one keyboard,
 * each on their own cluster of keys; any connected gamepads join too.
 */
import type { Input } from "./race";

export type Action = "up" | "down" | "left" | "right" | "jump" | "boost" | "power";
export const ACTIONS: { id: Action; label: string }[] = [
  { id: "up", label: "Gas" },
  { id: "down", label: "Brake" },
  { id: "left", label: "Steer left" },
  { id: "right", label: "Steer right" },
  { id: "jump", label: "Jump" },
  { id: "boost", label: "Boost" },
  { id: "power", label: "Power" },
];

export interface KeyScheme {
  label: string;
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  jump: string[];
  boost: string[];
  power: string[];
  /** What to show on screen for each action (worked out from the keys). */
  names: { drive: string; pick: string; jump: string; boost: string; power: string };
}

type Bindings = Record<Action, string[]>;

const DEFAULTS: Bindings[] = [
  { up: ["KeyW"], down: ["KeyS"], left: ["KeyA"], right: ["KeyD"], jump: ["KeyQ", "Space"], boost: ["KeyE", "ShiftLeft"], power: ["KeyR"] },
  {
    up: ["ArrowUp"], down: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"],
    jump: ["ShiftRight", "Delete"], boost: ["Enter", "End"], power: ["Slash", "PageDown"],
  },
  { up: ["KeyI"], down: ["KeyK"], left: ["KeyJ"], right: ["KeyL"], jump: ["KeyU"], boost: ["KeyO"], power: ["KeyP"] },
  {
    up: ["Numpad8"], down: ["Numpad5", "Numpad2"], left: ["Numpad4"], right: ["Numpad6"],
    jump: ["Numpad7"], boost: ["Numpad9"], power: ["NumpadAdd", "Numpad0"],
  },
];

/** A key's name as printed on the keyboard. */
export function keyName(code: string): string {
  const named: Record<string, string> = {
    Space: "Space", ShiftLeft: "Left Shift", ShiftRight: "Right Shift", ControlLeft: "Left Ctrl", ControlRight: "Right Ctrl",
    AltLeft: "Left Alt", AltRight: "Right Alt", Enter: "Enter", Backspace: "Backspace", Tab: "Tab", Delete: "Delete", End: "End",
    Home: "Home", PageUp: "Page Up", PageDown: "Page Down", Insert: "Insert", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←",
    ArrowRight: "→", Slash: "/", Backslash: "\\", Period: ".", Comma: ",", Semicolon: ";", Quote: "'", BracketLeft: "[",
    BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`", NumpadAdd: "Numpad +", NumpadSubtract: "Numpad -",
    NumpadMultiply: "Numpad *", NumpadDivide: "Numpad /", NumpadEnter: "Numpad Enter", NumpadDecimal: "Numpad .",
  };
  if (named[code]) return named[code]!;
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Numpad ${code.slice(6)}`;
  return code;
}

function names(b: Bindings): KeyScheme["names"] {
  const one = (a: Action) => (b[a].length ? keyName(b[a][0]!) : "(none)");
  const list = (a: Action) => (b[a].length ? b[a].map(keyName).join(" or ") : "(none)");
  const arrows = b.up[0] === "ArrowUp" && b.left[0] === "ArrowLeft" && b.down[0] === "ArrowDown" && b.right[0] === "ArrowRight";
  return {
    drive: arrows ? "Arrow keys" : [one("up"), one("left"), one("down"), one("right")].join(" "),
    pick: `${one("left")} / ${one("right")}`,
    jump: list("jump"),
    boost: list("boost"),
    power: list("power"),
  };
}

const STORE = "engines.keys.v1";
const copy = (b: Bindings): Bindings => ({ up: [...b.up], down: [...b.down], left: [...b.left], right: [...b.right], jump: [...b.jump], boost: [...b.boost], power: [...b.power] });
let bindings: Bindings[] = loadBindings();

function loadBindings(): Bindings[] {
  const fresh = DEFAULTS.map((d) => copy(d));
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "null") as Bindings[] | null;
    if (Array.isArray(raw)) {
      raw.slice(0, 4).forEach((b, k) => {
        for (const { id } of ACTIONS) if (Array.isArray(b?.[id]) && b[id].every((c) => typeof c === "string")) fresh[k]![id] = b[id];
      });
    }
  } catch {
    /* no saved keys, or storage not allowed */
  }
  return fresh;
}

function saveBindings(): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(bindings));
  } catch {
    /* storage not allowed: the keys last until the page closes */
  }
}

/** Each player's keys, kept up to date as players change them. */
export const SCHEMES: KeyScheme[] = [];
let GAME_KEYS = new Set<string>();
function rebuild(): void {
  SCHEMES.length = 0;
  bindings.forEach((b, k) => SCHEMES.push({ label: `Player ${k + 1}`, ...copy(b), names: names(b) }));
  GAME_KEYS = new Set(bindings.flatMap((b) => ACTIONS.flatMap(({ id }) => b[id])));
}
rebuild();

/** What a key is already used for, if anything. */
export function keyOwner(code: string): { player: number; action: Action } | null {
  for (let p = 0; p < bindings.length; p++) for (const { id } of ACTIONS) if (bindings[p]![id].includes(code)) return { player: p, action: id };
  return null;
}

/**
 * Give an action a new key. If another action (any player's) had that key,
 * the two swap, so nothing is left without a key; the swap is returned so it
 * can be shown.
 */
export function setKey(player: number, action: Action, code: string): { player: number; action: Action; gets: string | null } | null {
  const owner = keyOwner(code);
  const old = bindings[player]![action][0] ?? null;
  let swapped: { player: number; action: Action; gets: string | null } | null = null;
  if (owner && !(owner.player === player && owner.action === action)) {
    const list = bindings[owner.player]![owner.action].filter((c) => c !== code);
    if (old && !list.includes(old)) list.unshift(old);
    bindings[owner.player]![owner.action] = list;
    swapped = { ...owner, gets: list[0] ?? null };
  }
  bindings[player]![action] = [code];
  saveBindings();
  rebuild();
  return swapped;
}

/** Back to the keys the game came with, for one player or everyone. */
export function resetKeys(player?: number): void {
  if (player === undefined) bindings = DEFAULTS.map((d) => copy(d));
  else bindings[player] = copy(DEFAULTS[player]!);
  saveBindings();
  rebuild();
}

/** On-screen buttons for a phone or tablet; they drive player 1. */
export interface TouchState {
  active: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  jump: boolean;
  boost: boolean;
  power: boolean;
}

export type MenuAction = "left" | "right" | "up" | "down" | "confirm" | "back" | "start";

export class Controls {
  private down = new Set<string>();
  /** Keys pressed since the last poll, for menus. */
  private pressed: string[] = [];
  private padPrev: boolean[][] = [];
  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.down.has(e.code)) this.pressed.push(e.code);
    this.down.add(e.code);
    if (this.capture && (GAME_KEYS.has(e.code) || e.code === "Escape")) e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.down.delete(e.code);
  };
  private onBlur = () => this.down.clear();
  /** Stop the page scrolling with the game keys while racing or in menus. */
  capture = true;
  /** Touch buttons; while active, player 1's car accelerates by itself. */
  readonly touch: TouchState = { active: false, left: false, right: false, brake: false, jump: false, boost: false, power: false };

  constructor(private target: Window = window) {
    target.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("keyup", this.onKeyUp);
    target.addEventListener("blur", this.onBlur);
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("keyup", this.onKeyUp);
    this.target.removeEventListener("blur", this.onBlur);
  }

  private any(codes: string[]): boolean {
    return codes.some((c) => this.down.has(c));
  }

  private pads(): (Gamepad | null)[] {
    try {
      return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter((p) => p && p.connected);
    } catch {
      return [];
    }
  }

  padCount(): number {
    return this.pads().length;
  }

  /**
   * Input for one player. With a single player both WASD and the arrow keys
   * drive, so either hand works.
   */
  read(player: number, players: number): Input {
    const schemes = players === 1 ? [SCHEMES[0]!, SCHEMES[1]!] : [SCHEMES[player]!];
    let throttle = 0;
    let steer = 0;
    let jump = false;
    let boost = false;
    let power = false;
    for (const s of schemes) {
      if (this.any(s.up)) throttle = 1;
      if (this.any(s.down)) throttle = throttle > 0 ? 0 : -1;
      if (this.any(s.left)) steer -= 1;
      if (this.any(s.right)) steer += 1;
      jump ||= this.any(s.jump);
      boost ||= this.any(s.boost);
      power ||= this.any(s.power);
    }
    const t = this.touch;
    if (player === 0 && t.active) {
      if (t.left) steer -= 1;
      if (t.right) steer += 1;
      throttle = t.brake ? -1 : Math.max(throttle, 1);
      jump ||= t.jump;
      boost ||= t.boost;
      power ||= t.power;
    }
    const pad = this.pads()[player];
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      if (Math.abs(ax) > 0.18) steer += ax;
      const b = (i: number) => pad.buttons[i]?.pressed ?? false;
      const val = (i: number) => pad.buttons[i]?.value ?? 0;
      if (b(14)) steer -= 1;
      if (b(15)) steer += 1;
      const gas = Math.max(val(7), b(12) ? 1 : 0);
      const brake = Math.max(val(6), b(13) ? 1 : 0);
      if (gas > 0.1) throttle = Math.max(throttle, gas);
      if (brake > 0.1) throttle = throttle > 0 && gas > 0.1 ? 0 : -brake;
      jump ||= b(0);
      boost ||= b(2) || b(5);
      power ||= b(1) || b(4) || b(3);
    }
    return { throttle, steer: Math.max(-1, Math.min(1, steer)), jump, boost, power };
  }

  /**
   * Menu presses since the last call, for one player (or anyone, with -1).
   * Each player's own keys move their own cursor in the car picker.
   */
  menu(player: number): MenuAction[] {
    const out: MenuAction[] = [];
    const schemes = player < 0 ? SCHEMES : [SCHEMES[player]!];
    for (const code of this.pressed) {
      for (const s of schemes) {
        if (s.left.includes(code)) out.push("left");
        else if (s.right.includes(code)) out.push("right");
        else if (s.up.includes(code)) out.push("up");
        else if (s.down.includes(code)) out.push("down");
        else if (s.jump.includes(code) || s.boost.includes(code)) out.push("confirm");
        else if (s.power.includes(code)) out.push("back");
      }
      if (player <= 0 && (code === "Escape" || code === "Backspace")) out.push("back");
      if (player <= 0 && code === "Enter" && !schemes.some((s) => s.boost.includes(code))) out.push("confirm");
    }
    out.push(...this.padMenu(Math.max(0, player)));
    return out;
  }

  /** Menu presses on one gamepad since the last call (d-pad or stick, A to pick, B to go back). */
  padMenu(slot: number): MenuAction[] {
    const out: MenuAction[] = [];
    const pad = this.pads()[slot];
    if (!pad) return out;
    const prev = this.padPrev[slot] ?? [];
    const now = pad.buttons.map((b) => b.pressed);
    const edge = (i: number) => now[i] && !prev[i];
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    const axPrev = prev[99] ?? false;
    const ayPrev = prev[98] ?? false;
    const axNow = Math.abs(ax) > 0.6;
    const ayNow = Math.abs(ay) > 0.6;
    if (edge(14) || (axNow && !axPrev && ax < 0)) out.push("left");
    if (edge(15) || (axNow && !axPrev && ax > 0)) out.push("right");
    if (edge(12) || (ayNow && !ayPrev && ay < 0)) out.push("up");
    if (edge(13) || (ayNow && !ayPrev && ay > 0)) out.push("down");
    if (edge(0)) out.push("confirm");
    if (edge(1)) out.push("back");
    if (edge(9)) out.push("start");
    now[99] = axNow;
    now[98] = ayNow;
    this.padPrev[slot] = now;
    return out;
  }

  /** Forget menu presses (call once per frame after every player has read theirs). */
  endFrame(): void {
    this.pressed = [];
  }

  wasPressed(code: string): boolean {
    return this.pressed.includes(code);
  }
}
