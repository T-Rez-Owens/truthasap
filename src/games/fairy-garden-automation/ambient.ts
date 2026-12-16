import { THEMES, ThemeTrack, type Theme } from "./jukebox";

// Before the first friend is discovered, use the regional scores. They
// share a D major scale so a chord can ring underneath the next landscape.
export type Biome = "garden" | "emerald" | "muddy" | "mountain" | "mine";

interface Score {
  roots: string;
  gestures: string[];
  pace: number;
  register: number;
  // Attack, sustain time, overtone ratio, overtone level.
  tone: [number, number, number, number];
}

const scores: Record<Biome, Score> = {
  // Each region gravitates to its own home chord. The digits in a gesture
  // are scale degrees relative to the current chord, dots are breaths.
  garden:   { roots: "16415124", gestures: ["3.5..9", "85..3", "1..5.3"], pace: 6, register: 0, tone: [0.12, 3.2, 2, 0.24] },
  emerald:  { roots: "41645241", gestures: ["5..6.5", "3.1..8", "1...3"], pace: 7, register: 0, tone: [0.65, 4.5, 3, 0.085] },
  muddy:    { roots: "25126421", gestures: ["1..35", "5.3.1", "8.5..3"], pace: 5, register: -7, tone: [0.025, 1.7, 3, 0.35] },
  mountain: { roots: "51425615", gestures: ["5...9", "8.5...3", "3...5"], pace: 8, register: 0, tone: [0.045, 5.5, 2.998, 0.22] },
  mine:     { roots: "63642636", gestures: ["1....5", "8...3", "5..31"], pace: 9, register: -7, tone: [0.34, 5, 2.01, 0.18] },
};

const scale = [0, 2, 4, 5, 7, 9, 11];
function frequency(degree: number): number {
  const n = degree - 1;
  const midi = 62 + Math.floor(n / 7) * 12 + scale[((n % 7) + 7) % 7]!;
  return 440 * 2 ** ((midi - 69) / 12);
}

// One independent fade envelope per passage, separate from the player's
// volume. Schedule just one chord ahead, with no JavaScript playback timers.
class Passage {
  private readonly mix: GainNode;
  private readonly fade: GainNode;
  private readonly notes = new Set<OscillatorNode>();
  private readonly score: Score;
  private readonly pace: number;
  private bar = 0;
  private lastGesture = -1;
  private next: number;
  private ending = false;
  readonly end: number;

  constructor(readonly audio: AudioContext, readonly biome: Biome, volume: number, private random: () => number) {
    this.score = scores[biome];
    this.pace = this.score.pace * (0.9 + random() * 0.25);
    const now = audio.currentTime;
    this.next = now + 0.04;
    this.end = this.next + this.pace * (7 + Math.floor(random() * 4));
    this.mix = audio.createGain();
    this.mix.gain.value = volume;
    this.fade = audio.createGain();
    this.fade.gain.value = 0;
    this.fade.gain.setTargetAtTime(1, now, 1.5);
    this.fade.gain.setTargetAtTime(0, this.end - 6, 1.25);
    this.fade.connect(this.mix);
    this.mix.connect(audio.destination);
  }

  volume(value: number): void {
    this.mix.gain.setTargetAtTime(value, this.audio.currentTime, 0.025);
  }

  private sound(hz: number, at: number, duration: number, attack: number, level: number, pan: number, pad = false): void {
    const source = this.audio.createOscillator();
    const envelope = this.audio.createGain();
    const stereo = this.audio.createStereoPanner();
    stereo.pan.value = pan;
    source.frequency.value = hz;
    // The two sides of the pad breathe against one another by a few cents.
    source.frequency.setValueAtTime(hz, at);
    source.frequency.linearRampToValueAtTime(hz * (1 + (this.random() - 0.5) * 0.003), at + duration);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + attack);
    if (pad) envelope.gain.linearRampToValueAtTime(0, at + duration);
    else envelope.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    source.connect(envelope);
    envelope.connect(stereo);
    stereo.connect(this.fade);
    this.notes.add(source);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
      stereo.disconnect();
      this.notes.delete(source);
      if (this.ending && !this.notes.size) this.disconnect();
    };
    source.start(at);
    source.stop(at + duration);
  }

  update(): void {
    const now = this.audio.currentTime;
    if (this.next > now + 0.4 || this.next >= this.end - 1) return;
    // Returning from a background tab must not play all the missed bars.
    const at = Math.max(this.next, now + 0.025);
    const { roots, gestures, register, tone } = this.score;
    const home = this.bar === 0 || at + this.pace >= this.end - 1;
    const root = Number(roots[home ? 0 : this.random() < 0.35 ? Math.floor(this.random() * roots.length) : this.bar % roots.length]);
    const duration = this.pace * 1.65;
    const low = frequency(root - 14);
    this.sound(low, at, duration, 2.1, 0.055, -0.3, true);
    this.sound(low * 1.002, at + 0.25, duration, 2.4, 0.045, 0.3, true);
    this.sound(frequency(root - 10), at + 0.5, duration, 2.6, 0.043, 0.08, true);
    this.sound(frequency(root - 5), at + 0.8, duration, 2.8, 0.037, -0.16, true);

    // Leave some chords unadorned. A small, softer reflection answers
    // each motif from across the stereo field, especially underground.
    if (this.bar === 0 || this.random() > 0.3) {
      let index = Math.floor(this.random() * gestures.length);
      if (index === this.lastGesture) index = (index + 1) % gestures.length;
      this.lastGesture = index;
      const gesture = gestures[index]!;
      const side = this.random() * 1.1 - 0.55;
      const [attack, length, ratio, shimmer] = tone;
      const octave = this.random() < 0.25 ? -7 : 0;
      for (let i = 0; i < gesture.length; i++) {
        const degree = Number(gesture[i]);
        if (!degree) continue;
        const hz = frequency(root + degree - 1 + register + octave);
        const onset = at + this.pace * (0.15 + 0.1 * i) + this.random() * 0.12;
        const level = 0.064 + this.random() * 0.036;
        this.sound(hz, onset, length, attack, level, side);
        this.sound(hz * ratio, onset, length * 0.7, attack, level * shimmer, side);
        this.sound(hz, onset + (this.biome === "mine" ? 0.93 : 0.46), length, attack, level * 0.2, -side);
      }
    }
    this.bar++;
    this.next = at + this.pace;
  }

  private disconnect(): void {
    this.fade.disconnect();
    this.mix.disconnect();
  }

  finish(seconds: number): void {
    this.ending = true;
    const now = this.audio.currentTime;
    this.fade.gain.cancelScheduledValues(now);
    this.fade.gain.setTargetAtTime(0, now, seconds / 5);
    for (const note of this.notes) note.stop(now + seconds);
    if (!this.notes.size || this.audio.state !== "running") this.disconnect();
  }
}

export class AmbientMusic {
  private track?: ThemeTrack;
  private library: Theme[] = [];
  private heard = new Set<Theme>();
  private last?: Theme;
  private audio?: AudioContext;
  private active?: Passage;
  private retiring?: Passage;
  private volume = 0.55;
  private candidate?: Biome;
  private since = 0;
  private next = 0;

  constructor(private random: () => number = Math.random) {}

  get playing(): string | null {
    return this.track?.theme.id ?? null;
  }

  setVolume(value: number): void {
    if (!Number.isFinite(value)) return;
    this.volume = Math.max(0, Math.min(1, value));
    this.track?.setVolume(this.volume);
    this.active?.volume(this.volume);
    this.retiring?.volume(this.volume);
  }

  // A new friend gets the next turn without restarting the shuffle.
  // Recheck permanent discoveries at every draw, including after a save load.
  private draw(unlocked: Theme[]): Theme {
    let choices = unlocked.filter((theme) => !this.heard.has(theme));
    if (!choices.length) {
      this.heard.clear();
      choices = unlocked.length === 1 ? unlocked : unlocked.filter((theme) => theme !== this.last);
    }
    const fresh = choices.filter((theme) => !this.library.includes(theme));
    if (fresh.length) choices = fresh;
    this.library = unlocked;
    return choices[Math.floor(this.random() * choices.length)]!;
  }

  update(audio: AudioContext, biome: Biome, found: readonly string[]): void {
    if (audio.state !== "running") return;
    const now = audio.currentTime;
    if (this.audio !== audio) {
      this.stop();
      this.audio = audio;
    }
    if (this.track && !found.includes(this.track.theme.id)) this.skip();
    if (this.track && now >= this.track.end) this.track = undefined;
    if (this.track) return;
    if (this.library.length && now < this.next) return;
    const unlocked = THEMES.filter((theme) => found.includes(theme.id));
    if (unlocked.length) {
      if (this.candidate) this.skip();
      const theme = this.draw(unlocked);
      try {
        const track = new ThemeTrack(audio, theme, this.volume, "auto", () => {
          if (this.track === track) this.track = undefined;
        });
        this.track = track;
        this.last = theme;
        this.heard.add(theme);
        this.next = track.end + 4 + this.random() * 6;
      } catch {
        // Keep the game running if a device can't start this buffer.
        this.next = now + 5;
      }
      return;
    }
    this.library = [];
    if (this.candidate !== biome) {
      this.candidate = biome;
      this.since = now;
    }
    if (this.active && now >= this.active.end) {
      this.active.finish(0.2);
      this.active = undefined;
      this.next = now + 12 + this.random() * 24;
    }
    // Ignore brief cursor crossings. Wait for a stable change of scenery.
    if (this.active && this.active.biome !== biome && now - this.since >= 2.5) {
      this.retiring?.finish(0.2);
      this.retiring = this.active;
      this.retiring.finish(5);
      this.active = undefined;
      this.next = now;
    }
    if (!this.active && now >= this.next) this.active = new Passage(audio, biome, this.volume, this.random);
    this.active?.update();
  }

  skip(): void {
    this.track?.stop();
    this.track = undefined;
    this.active?.finish(0.09);
    this.retiring?.finish(0.09);
    this.active = this.retiring = undefined;
    this.candidate = undefined;
    this.next = 0;
  }

  stop(): void {
    this.skip();
    this.audio = undefined;
  }
}
