// A song for the friend book. Each bar is a row of eighth notes:
// 1–9 are scale degrees (8 starts the next octave), "-" holds, "." rests.
// One chord root per bar. Six slots make a waltz, eight make a march.
type Vowel = "ooh" | "aah";

export interface Theme {
  id: string;
  title: string;
  bpm: number;
  tonic: number; // MIDI, middle C = 60
  vowel: Vowel; // Opening phrase. The answering phrase uses the other vowel.
  swing?: boolean;
  minor?: boolean;
  chords: string;
  melody: string;
}

export const THEMES: readonly Theme[] = [
  // Emerald Valley
  { id: "bunny", title: "Clover Hop", bpm: 93, tonic: 62, vowel: "aah", chords: "14651451",
    melody: "3.5.3.21 4-6.8-6. 3.6.3.21 2-5.7-5. 3.5.8.53 4-6.8-9. 7.5.2.57 8---.5.." },
  { id: "froggy", title: "Lily Pad Swing", bpm: 78, tonic: 60, vowel: "ooh", swing: true, chords: "14511451",
    melody: "1..35.3. 4..64.1. 2.25.72. 3---.21. 1..35.8. 6..86.4. 5.57.92. 1---..5." },
  { id: "hedgehog", title: "Button Boots", bpm: 82, tonic: 60, vowel: "aah", minor: true, chords: "14651451",
    melody: ".1235- .4564- .1368- 7-52.. .1235- .4686- .5427- 1---.." },
  { id: "fawn", title: "Fernlight Waltz", bpm: 75, tonic: 65, vowel: "ooh", chords: "16451251",
    melody: "5--321 6---3. 4--568 7---2. 3--578 6---4. 5-7-9- 8----." },
  { id: "unicorn", title: "Thread of Starlight", bpm: 66, tonic: 63, vowel: "aah", chords: "16451451",
    melody: "135-8--- 6--5313. 4-6-8-9- 7---5-2. 358-9-8- 6--4864. 2-5-7-9- 8-----5." },
  { id: "dragonling", title: "Ember Wings", bpm: 101, tonic: 62, vowel: "aah", minor: true, chords: "16731651",
    melody: "1-35.58- 6-13.34- 2-47.79- 8-75.53- 1-35.58- 6-89.86- 7-54.32- 1---5-3." },

  // Muddy Meadows
  { id: "piglet", title: "Puddle Parade", bpm: 86, tonic: 59, vowel: "ooh", swing: true, chords: "14154151",
    melody: "5.33.51. 6.44.61. 5.33.58. 7-5-2... 4.66.48. 5.33.51. 2.57.92. 3-1-1..." },
  { id: "duckling", title: "In a Little Row", bpm: 94, tonic: 64, vowel: "ooh", chords: "15154651",
    melody: "33.5-3 22.7-5 33.5-8 9---7. 66.4-6 88.6-3 5-7-9- 8-5-3." },
  { id: "hippo", title: "Wallow Waltz", bpm: 67, tonic: 57, vowel: "ooh", swing: true, chords: "14651451",
    melody: "1-.3.5 6--4.1 3-.5.8 7--5.. 3-.5.8 6--4.6 5-.2.7 1---.." },
  { id: "turtle", title: "Mossy Stone", bpm: 54, tonic: 60, vowel: "ooh", chords: "16453451",
    melody: "3---2-1- 6-----3. 4---6-4- 2-----5. 7---5-3- 6-----4. 5---2--- 1------." },
  { id: "otter", title: "River Run", bpm: 99, tonic: 65, vowel: "aah", chords: "12651451",
    melody: "3-532135 4-642124 6-863568 7-975-2. 3-532135 6-864568 9-757542 3-1-5..." },

  // Dwarf Metal Mountain
  { id: "tinker", title: "Copper Clockwork", bpm: 90, tonic: 64, vowel: "aah", chords: "15154651",
    melody: "1.35.3 2.57.5 3.58.5 7.59.7 4.68.6 3.68.3 2.57.9 8--5.." },
  { id: "smelter", title: "Sparks at Dawn", bpm: 82, tonic: 57, vowel: "ooh", swing: true, minor: true, chords: "11736451",
    melody: "1-1.5-3. 1-1.8-5. 7-7.4-2. 3---5... 6-6.8-3. 4-4.8-6. 5-5.7-9. 8---1..." },
  { id: "lantern", title: "Glowworm Trail", bpm: 62, tonic: 62, vowel: "ooh", minor: true, chords: "14736151",
    melody: "1--235 4---1. 2--457 5---3. 6--789 8---5. 7--542 1----." },
  { id: "gearbeard", title: "The Turning Wheel", bpm: 96, tonic: 60, vowel: "ooh", swing: true, chords: "13251651",
    melody: "1353.531 3575.753 2464.642 2575.752 3585.853 3686.863 5797.975 8-5-3-1." },
  { id: "crystal", title: "Quartz Cathedral", bpm: 59, tonic: 64, vowel: "aah", minor: true, chords: "16457351",
    melody: "8---.531 6---.318 4---.864 5---.752 7---.429 5---.357 9---7--- 8------." },

  // Sealed Forest. The same little rising call passes from one friend to the next.
  { id: "leafy", title: "Catch the Updraft", bpm: 76, tonic: 55, vowel: "aah", chords: "16451451",
    melody: "1-35-8 6---53 4-68-6 5---.. 1-35-8 9-86-4 5-72-3 1----." },
  { id: "odney", title: "Sunlight in a Jar", bpm: 68, tonic: 57, vowel: "ooh", chords: "14651251",
    melody: "1--35--- 6---4-3. 1-3-6--- 5---2--- 1--35-8- 6-42---- 5--32--- 1------." },
  { id: "danger", title: "A Door for Two", bpm: 74, tonic: 56, vowel: "ooh", swing: true, chords: "16451451",
    melody: ".135-.3. 6---.53. 4--6-8.. 7--5-2.. .135-.8. 6--4-3.. 2--57-2. 1-----.." },
];

const sampleRate = 24000;
const major = [0, 2, 4, 5, 7, 9, 11];
const minor = [0, 2, 3, 5, 7, 8, 10];
const cycle = 1024;
const sine = Float32Array.from({ length: cycle }, (_, i) => Math.sin(2 * Math.PI * i / cycle));
const waves = new Map<string, Float32Array>();

// Shape the harmonics of each pitch around vowel formants or the resonances
// of a cello body. Cache just one cycle per pitch, never a whole recording.
function wave(tone: Vowel | "cello", hz: number): Float32Array {
  const key = tone + hz;
  const cached = waves.get(key);
  if (cached) return cached;

  const table = new Float32Array(cycle);
  let power = 0;
  for (let h = 1; h * hz < 4800; h++) {
    const band = (center: number, width: number) => 1 / (1 + ((h * hz - center) / width) ** 2);
    // Lift the second formant on high notes so the singer keeps some overtones.
    let color: number;
    if (tone === "ooh") {
      color = 0.12 + band(360, 105) + 0.65 * band(Math.max(850, 2 * hz), 145) + 0.24 * band(2500, 200);
    } else if (tone === "aah") {
      color = 0.17 + band(780, 145) + 0.8 * band(Math.max(1180, 2 * hz), 175) + 0.42 * band(2850, 260);
    } else {
      color = 0.48 + band(275, 85) + 0.75 * band(510, 120) + 0.4 * band(1950, 430);
      color /= 1 + (h * hz / 2400) ** 2;
    }
    const amplitude = color / h;
    power += amplitude ** 2;
    for (let i = 0; i < cycle; i++) table[i] = table[i]! + amplitude * sine[i * h % cycle]!;
  }
  // Keep notes balanced when a harmonic lands right on a resonance.
  const gain = 1 / Math.sqrt(power);
  for (let i = 0; i < cycle; i++) table[i] = table[i]! * gain;
  waves.set(key, table);
  return table;
}

// Both playback modes use a pre-rendered phrase. Only the room reflections
// carry across the repeat, with no timers or extra nodes.
function render(audio: AudioContext, theme: Theme): AudioBuffer {
  const bars = theme.melody.split(" ");
  const meter = bars[0]!.length;
  const scale = theme.minor ? minor : major;
  const step = sampleRate * 30 / theme.bpm;
  const length = Math.round(bars.length * meter * step);
  const buffer = audio.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const room = new Float32Array(length);

  function pitch(degree: number): number {
    const offset = degree - 1;
    return theme.tonic + Math.floor(offset / 7) * 12 + scale[offset % 7]!;
  }

  function note(midi: number, start: number, slots: number, part: Vowel | "bass" | "harmony", level: number): void {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const singing = part === "ooh" || part === "aah";
    const table = wave(singing ? part : "cello", hz);
    const rate = hz * cycle / sampleRate;
    const pan = singing ? 0 : part === "bass" ? -0.18 : 0.22;
    const attack = sampleRate * (singing ? 0.075 : 0.16);
    const release = sampleRate * (singing ? 0.13 : 0.22);
    const onset = Math.round(start * step);
    // Overlap adjacent notes, but lift the bow before repeating the phrase.
    const duration = Math.min(slots * step + release, length - onset);
    const vibratoRate = (singing ? 5.1 : part === "bass" ? 4.3 : 4.7) * cycle / sampleRate;
    const depth = singing ? 0.009 : 0.0035;
    let phase = 0;
    for (let i = 0; i < duration; i++) {
      const index = onset + i;
      const edge = Math.min(1, i / attack, (duration - i) / release);
      const progress = i / duration;
      const swell = 0.8 + 0.8 * progress * (1 - progress);
      const envelope = edge * edge * (3 - 2 * edge) * swell;
      const k = Math.floor(phase);
      const value = table[k]! + (phase - k) * (table[(k + 1) % cycle]! - table[k]!);
      const sample = value * level * envelope;
      left[index] = left[index]! + sample * (1 - pan);
      right[index] = right[index]! + sample * (1 + pan);
      room[index] = room[index]! + sample;
      // Let the pitch settle before the vibrato reaches full depth.
      const vibrato = sine[Math.floor(i * vibratoRate) % cycle]! * Math.min(1, i / (sampleRate * 0.32));
      phase += rate * (1 + depth * vibrato);
      if (phase >= cycle) phase -= cycle;
    }
  }

  bars.forEach((bar, n) => {
    const root = Number(theme.chords[n]);
    const start = n * meter;
    // Keep the bowed bass in C2–B2 and the sustained third in the next octave.
    const change = 4; // Two beats on the root, then one or two on the fifth.
    note(36 + pitch(root) % 12, start, change, "bass", 0.093);
    note(36 + pitch(root + 4) % 12, start + change, meter - change, "bass", 0.076);
    note(48 + pitch(root + 2) % 12, start, meter, "harmony", 0.054);

    const vowel = n < bars.length / 2 ? theme.vowel : theme.vowel === "ooh" ? "aah" : "ooh";
    for (let i = 0; i < meter; i++) {
      const degree = Number(bar[i]);
      if (!degree) continue;
      let held = 1;
      while (bar[i + held] === "-") held++;
      const swing = theme.swing && i % 2 ? 0.22 : 0;
      // Carry the vowel into a written rest, leaving a short breath.
      const sustain = bar[i + held] === "." ? 0.5 : 0;
      note(pitch(degree), start + i + swing, held + sustain - swing, vowel, i === 0 ? 0.18 : 0.155);
    }
  });

  // Two quiet, staggered wall reflections and a softer return, no feedback.
  const echo = (i: number, ms: number) => {
    const at = i - ms * sampleRate / 1000;
    return room[at < 0 ? at + length : at]!;
  };
  for (let i = 0; i < length; i++) {
    const tail = 0.045 * echo(i, 113);
    left[i] = left[i]! + 0.10 * echo(i, 43) + tail;
    right[i] = right[i]! + 0.10 * echo(i, 59) + tail;
  }
  return buffer;
}

// Both modes play the exact same stereo recording. Auto plays a single
// phrase with its own fade, so changing the volume never cancels the fade.
export class ThemeTrack {
  private readonly source: AudioBufferSourceNode;
  private readonly mix: GainNode;
  readonly end: number;

  constructor(
    private audio: AudioContext, readonly theme: Theme, volume: number,
    mode: "auto" | "jukebox", onEnd: () => void,
  ) {
    const buffer = render(audio, theme);
    const source = this.source = audio.createBufferSource();
    const mix = this.mix = audio.createGain();
    const now = audio.currentTime;
    const fade = mode === "auto" ? audio.createGain() : null;
    this.end = mode === "auto" ? now + buffer.duration : Infinity;
    mix.gain.value = 0;
    mix.gain.setTargetAtTime(volume, now, 0.015);
    source.buffer = buffer;
    source.loop = mode === "jukebox";
    if (fade) {
      fade.gain.value = 0;
      fade.gain.setTargetAtTime(1, now, 0.45);
      fade.gain.setTargetAtTime(0, this.end - 2.5, 0.45);
      source.connect(fade);
      fade.connect(mix);
    } else source.connect(mix);
    mix.connect(audio.destination);
    const release = () => {
      source.disconnect();
      fade?.disconnect();
      mix.disconnect();
    };
    source.onended = () => {
      release();
      onEnd();
    };
    try {
      source.start();
    } catch (error) {
      release();
      throw error;
    }
  }

  setVolume(level: number): void {
    this.mix.gain.setTargetAtTime(level, this.audio.currentTime, 0.015);
  }

  stop(): void {
    this.mix.gain.setTargetAtTime(0, this.audio.currentTime, 0.01);
    this.source.stop(this.audio.currentTime + 0.06);
  }
}

export class Jukebox {
  private active: ThemeTrack | null = null;
  private volume = 0.55;
  private request = 0;

  get playing(): string | null {
    return this.active?.theme.id ?? null;
  }

  setVolume(level: number): void {
    if (!Number.isFinite(level)) return;
    this.volume = Math.min(1, Math.max(0, level));
    this.active?.setVolume(this.volume);
  }

  // Only a player gesture starts music. Ownership comes from the same
  // permanent discovery list as the friend book, even on older saves.
  async play(audio: AudioContext | null, id: string, found: readonly string[]): Promise<boolean> {
    const theme = THEMES.find((item) => item.id === id);
    if (!audio || audio.state === "closed" || !theme || !found.includes(id)) return false;
    const request = ++this.request;
    try {
      if (audio.state !== "running") await audio.resume();
      if (request !== this.request || audio.state !== "running") return false;
      const track = new ThemeTrack(audio, theme, this.volume, "jukebox", () => {
        if (this.active === track) this.active = null;
      });
      this.stop();
      this.active = track;
      return true;
    } catch {
      // The game remains usable if the browser blocks audio.
      return false;
    }
  }

  stop(): void {
    this.request++; // A pending resume must never start music after mute or teardown.
    this.active?.stop();
    this.active = null;
  }
}
