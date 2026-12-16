// Both gameplay and the mixer use these notes. Dynamic cues (e.g. the pump)
// supply their current frequency in play and a representative one in preview.
type Tone = [hz: number, seconds?: number, wave?: OscillatorType, gain?: number];
export const GROUPS = ["Gems", "Garden", "Machines", "Friends", "Mine", "Balloons"] as const;
export type EffectGroup = typeof GROUPS[number];

function cue(group: EffectGroup, name: string, ...notes: Tone[]) {
  return { group, name, notes };
}

export const EFFECTS = {
  drop: cue("Gems", "Chute launch", [520, 0.1, "triangle", 0.04]),
  merge: cue("Gems", "Gem merge", [440, 0.2, "sine", 0.05]),
  stir: cue("Gems", "Stir pool", [330, 0.2, "triangle"], [262, 0.3, "sine"]),
  rainbow: cue("Gems", "Rainbow star", [784, 0.3], [1047, 0.4], [1319, 0.5]),
  milestone: cue("Gems", "Merge reward", [1047, 0.3], [1568, 0.4]),
  win: cue("Gems", "Area game win", [784, 0.35]),

  harvest: cue("Garden", "Harvest", [990, 0.1, "sine", 0.035]),
  cursor: cue("Garden", "Move cursor", [1200, 0.03, "square", 0.015]),
  till: cue("Garden", "Till soil", [330, 0.1, "triangle", 0.05]),
  plant: cue("Garden", "Plant seeds", [520, 0.1, "triangle", 0.05]),
  dig: cue("Garden", "Dig for parts", [220, 0.08, "triangle", 0.05]),
  terraform: cue("Garden", "Terraform", [523]),
  sapling: cue("Garden", "Plant tree", [587, 0.12, "triangle", 0.04]),
  chop: cue("Garden", "Cut tree", [196, 0.12, "triangle", 0.04]),
  clear: cue("Garden", "Clear land", [196, 0.2, "triangle", 0.05]),

  select: cue("Machines", "Select machine", [880, 0.08, "triangle", 0.04]),
  send: cue("Machines", "Send machine", [660, 0.1, "triangle", 0.05]),
  drive: cue("Machines", "Start driving", [392, 0.1, "square", 0.03], [523, 0.15, "square", 0.03]),
  tool: cue("Machines", "Use tool", [440, 0.12, "square", 0.03]),
  noTool: cue("Machines", "No work here", [180, 0.08, "triangle", 0.03]),
  blocked: cue("Machines", "Road blocked", [150, 0.06, "triangle", 0.03]),
  print: cue("Machines", "Start printing", [523, 0.15, "square", 0.03], [784, 0.2, "square", 0.03]),
  ready: cue("Machines", "Machine ready", [659, 0.25], [988, 0.3], [1319, 0.4]),
  part: cue("Machines", "Blueprint piece", [1175, 0.12, "triangle", 0.04]),
  blueprint: cue("Machines", "Blueprint ready", [784, 0.3], [1047, 0.35]),
  road: cue("Machines", "Pave road", [523, 0.15, "square", 0.03], [659, 0.2, "square", 0.03]),

  pet: cue("Friends", "Pet friend", [760, 0.15, "triangle"]),
  recruit: cue("Friends", "Recruit", [784, 0.25], [988, 0.3]),
  upgrade: cue("Friends", "Level up", [880, 0.2], [1175, 0.3]),
  combine: cue("Friends", "Merge friends", [660, 0.2], [880, 0.25], [1175, 0.35]),
  rock: cue("Friends", "Move boulder", [660]),
  book: cue("Friends", "Pick friend", [880, 0.12, "triangle"]),
  wear: cue("Friends", "Wear costume", [880, 0.12, "triangle"]),
  unlock: cue("Friends", "Unlock reward", [784, 0.25], [1047, 0.3], [1319, 0.4]),

  pump: cue("Mine", "Pump", [480, 0.12, "triangle"]),
  miss: cue("Mine", "Missed pump", [180, 0.06, "sawtooth", 0.02]),
  bonk: cue("Mine", "Critter bump", [160, 0.3, "triangle"]),
  ore: cue("Mine", "Collect metal", [1320, 0.08, "square", 0.03]),
  sparkle: cue("Mine", "Collect sparkle", [1568, 0.1, "triangle", 0.04]),
  dirt: cue("Mine", "Place dirt", [240, 0.08, "triangle"]),
  lift: cue("Mine", "Lift rock", [990, 0.18]),
  lower: cue("Mine", "Put rock down", [440, 0.18]),
  crabby: cue("Mine", "First Crabby win", [784, 0.3], [988, 0.3], [1319, 0.5]),
  boss: cue("Mine", "Catch boss", [1047, 0.4]),

  made: cue("Balloons", "Make balloon", [1976, 0.15, "triangle", 0.04]),
  empty: cue("Balloons", "Out of balloons", [220, 0.12, "triangle", 0.03]),
  inflated: cue("Balloons", "Fill balloon", [880, 0.2], [1175, 0.3]),
  maker: cue("Balloons", "Upgrade maker", [988, 0.25]),
  tie: cue("Balloons", "Tie balloon", [990, 0.2]),
  cap: cue("Balloons", "Raise town level", [1320, 0.3]),
  triple: cue("Balloons", "Merge balloons", [660, 0.2], [990, 0.3]),
  release: cue("Balloons", "Release balloons", [523, 0.2, "triangle"], [784, 0.3, "triangle"]),
};

export type EffectId = keyof typeof EFFECTS;
export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];
export const DEFAULT_LEVEL = { volume: 1, pitch: 0 } as const;
export interface EffectMix {
  volume: number;
  levels: Partial<Record<EffectId, { volume: number; pitch: number }>>;
}

function bounded(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function readMix(raw?: unknown): EffectMix {
  const mix: EffectMix = { volume: 1, levels: {} };
  if (!raw || typeof raw !== "object") return mix;
  if ("volume" in raw) mix.volume = bounded(raw.volume, 0, 1, 1);
  if (!("levels" in raw) || !raw.levels || typeof raw.levels !== "object") return mix;
  const levels = raw.levels as Record<string, unknown>;
  for (const id of EFFECT_IDS) {
    const level = levels[id];
    if (!level || typeof level !== "object") continue;
    const volume = "volume" in level ? bounded(level.volume, 0, 2, 1) : 1;
    const pitch = "pitch" in level ? Math.round(bounded(level.pitch, -12, 12, 0)) : 0;
    if (volume !== 1 || pitch !== 0) mix.levels[id] = { volume, pitch };
  }
  return mix;
}

export class SoundEffects {
  private active = new Set<OscillatorNode>();

  play(audio: AudioContext | null, mix: EffectMix, id: EffectId, frequency?: number): boolean {
    const { volume, pitch } = mix.levels[id] ?? DEFAULT_LEVEL;
    const level = mix.volume * volume;
    if (!audio || audio.state === "closed" || !level) return false;
    const now = audio.currentTime;
    const ratio = 2 ** (pitch / 12);
    try {
      for (const [hz, duration = 0.18, wave = "sine", amplitude = 0.07] of EFFECTS[id].notes) {
        const source = audio.createOscillator();
        const gain = audio.createGain();
        source.type = wave;
        source.frequency.setValueAtTime((frequency ?? hz) * ratio, now);
        gain.gain.setValueAtTime(amplitude * level, now);
        gain.gain.exponentialRampToValueAtTime(0.0001 * level, now + duration);
        source.connect(gain);
        gain.connect(audio.destination);
        source.onended = () => {
          this.active.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        source.start(now);
        this.active.add(source);
        source.stop(now + duration + 0.02);
      }
      return true;
    } catch {
      // Unavailable Web Audio must never interrupt the simulation.
      return false;
    }
  }

  stop(): void {
    for (const source of this.active) source.stop();
    this.active.clear();
  }
}
