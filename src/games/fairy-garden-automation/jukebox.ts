// A little music box for the friend book. Each bar is a row of eighth notes:
// 1–9 are scale degrees (8 starts the next octave), "-" holds, "." rests.
// One chord root per bar. Six slots make a waltz, eight make a march.
type Voice = "harp" | "bell" | "flute" | "wood";

export interface Theme {
  id: string;
  title: string;
  bpm: number;
  tonic: number; // MIDI, middle C = 60
  voice: Voice;
  minor?: boolean;
  chords: string;
  melody: string;
}

export const THEMES: readonly Theme[] = [
  // Emerald Valley
  { id: "bunny", title: "Clover Hop", bpm: 116, tonic: 62, voice: "harp", chords: "14651451",
    melody: "3.5.3.21 4-6.8-6. 3.6.3.21 2-5.7-5. 3.5.8.53 4-6.8-9. 7.5.2.57 8---.5.." },
  { id: "froggy", title: "Lily Pad Swing", bpm: 98, tonic: 60, voice: "wood", chords: "14511451",
    melody: "1..35.3. 4..64.1. 2.25.72. 3---.21. 1..35.8. 6..86.4. 5.57.92. 1---..5." },
  { id: "fawn", title: "Fernlight Waltz", bpm: 94, tonic: 65, voice: "flute", chords: "16451251",
    melody: "5--321 6---3. 4--568 7---2. 3--578 6---4. 5-7-9- 8----." },
  { id: "unicorn", title: "Thread of Starlight", bpm: 82, tonic: 63, voice: "bell", chords: "16451451",
    melody: "135-8--- 6--5313. 4-6-8-9- 7---5-2. 358-9-8- 6--4864. 2-5-7-9- 8-----5." },
  { id: "dragonling", title: "Ember Wings", bpm: 126, tonic: 62, voice: "harp", minor: true, chords: "16731651",
    melody: "1-35.58- 6-13.34- 2-47.79- 8-75.53- 1-35.58- 6-89.86- 7-54.32- 1---5-3." },

  // Muddy Meadows
  { id: "piglet", title: "Puddle Parade", bpm: 108, tonic: 59, voice: "wood", chords: "14154151",
    melody: "5.33.51. 6.44.61. 5.33.58. 7-5-2... 4.66.48. 5.33.51. 2.57.92. 3-1-1..." },
  { id: "duckling", title: "In a Little Row", bpm: 118, tonic: 64, voice: "flute", chords: "15154651",
    melody: "33.5-3 22.7-5 33.5-8 9---7. 66.4-6 88.6-3 5-7-9- 8-5-3." },
  { id: "hedgehog", title: "Button Boots", bpm: 102, tonic: 60, voice: "harp", minor: true, chords: "14651451",
    melody: ".1235- .4564- .1368- 7-52.. .1235- .4686- .5427- 1---.." },
  { id: "turtle", title: "Mossy Stone", bpm: 68, tonic: 60, voice: "flute", chords: "16453451",
    melody: "3---2-1- 6-----3. 4---6-4- 2-----5. 7---5-3- 6-----4. 5---2--- 1------." },
  { id: "otter", title: "River Run", bpm: 124, tonic: 65, voice: "bell", chords: "12651451",
    melody: "3-532135 4-642124 6-863568 7-975-2. 3-532135 6-864568 9-757542 3-1-5..." },

  // Dwarf Metal Mountain
  { id: "tinker", title: "Copper Clockwork", bpm: 112, tonic: 64, voice: "bell", chords: "15154651",
    melody: "1.35.3 2.57.5 3.58.5 7.59.7 4.68.6 3.68.3 2.57.9 8--5.." },
  { id: "smelter", title: "Sparks at Dawn", bpm: 102, tonic: 57, voice: "wood", minor: true, chords: "11736451",
    melody: "1-1.5-3. 1-1.8-5. 7-7.4-2. 3---5... 6-6.8-3. 4-4.8-6. 5-5.7-9. 8---1..." },
  { id: "lantern", title: "Glowworm Trail", bpm: 78, tonic: 62, voice: "flute", minor: true, chords: "14736151",
    melody: "1--235 4---1. 2--457 5---3. 6--789 8---5. 7--542 1----." },
  { id: "gearbeard", title: "The Turning Wheel", bpm: 120, tonic: 60, voice: "wood", chords: "13251651",
    melody: "1353.531 3575.753 2464.642 2575.752 3585.853 3686.863 5797.975 8-5-3-1." },
  { id: "crystal", title: "Quartz Cathedral", bpm: 74, tonic: 64, voice: "bell", minor: true, chords: "16457351",
    melody: "8---.531 6---.318 4---.864 5---.752 7---.429 5---.357 9---7--- 8------." },
];

// A soft fundamental and a few harmonics. Precompute once per voice, so
// producing a whole loop doesn't need an oscillator for every note.
function wave(second: number, third: number, fourth: number): Float32Array {
  return Float32Array.from({ length: 2048 }, (_, i) => {
    const x = i * Math.PI / 1024;
    return Math.sin(x) + second * Math.sin(2 * x) + third * Math.sin(3 * x) + fourth * Math.sin(4 * x);
  });
}

const voices = {
  harp: wave(0.32, 0.12, 0.04),
  bell: wave(0.08, 0, 0.32),
  flute: wave(0.1, 0.06, 0),
  wood: wave(0.02, 0.32, 0.1),
};

const sampleRate = 24000;
const major = [0, 2, 4, 5, 7, 9, 11];
const minor = [0, 2, 3, 5, 7, 8, 10];

// Render one short stereo phrase on demand. A looping buffer keeps time
// independently of the game frame rate and leaves no timers behind.
function render(audio: AudioContext, theme: Theme): AudioBuffer {
  const bars = theme.melody.split(" ");
  const meter = bars[0]!.length;
  const scale = theme.minor ? minor : major;
  const step = sampleRate * 30 / theme.bpm;
  const length = Math.round(bars.length * meter * step);
  const buffer = audio.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  // Balance the short wood strikes against the flute's much longer sustain.
  const balance = { harp: 1, bell: 0.82, flute: 0.68, wood: 1.4 }[theme.voice];

  function note(degree: number, start: number, beats: number, voice: Voice, level: number, pan = 0): void {
    const offset = degree - 1;
    const midi = theme.tonic + Math.floor(offset / 7) * 12 + scale[((offset % 7) + 7) % 7]!;
    const table = voices[voice];
    const rate = 440 * 2 ** ((midi - 69) / 12) * table.length / sampleRate;
    const attack = sampleRate * (voice === "flute" ? 0.04 : 0.008);
    const release = sampleRate * (voice === "bell" ? 0.55 : 0.13);
    const duration = beats * step + release;
    const decay = Math.exp(-(voice === "wood" ? 6 : voice === "flute" ? 0.8 : 3) / duration);
    let volume = level * balance;
    let index = Math.round(start * step);
    for (let i = 0; i < duration; i++) {
      if (index === length) index = 0; // Let the last notes ring across the loop point.
      const sample = table[Math.floor(i * rate) % table.length]! * volume * Math.min(1, i / attack, (duration - i) / release);
      left[index] = left[index]! + sample * (1 - pan);
      right[index] = right[index]! + sample * (1 + pan);
      volume *= decay;
      index++;
    }
  }

  bars.forEach((bar, n) => {
    const root = Number(theme.chords[n]);
    const start = n * meter;
    note(root - 14, start, 3, "harp", 0.12);
    if (meter === 8) note(root - 10, start + 4, 2, "harp", 0.08);
    // Roll the harmony across the stereo field, reversing on the answer.
    const pattern = n < 4 ? [0, 2, 4] : [4, 2, 0];
    pattern.forEach((interval, i) => {
      const position = meter === 6 ? 2 + i : 1 + i * 2;
      note(root - 7 + interval, start + position, 2, "harp", 0.066, (i - 1) * 0.35);
    });
    for (let i = 0; i < meter; i++) {
      const degree = Number(bar[i]);
      if (!degree) continue;
      let held = 1;
      while (bar[i + held] === "-") held++;
      const swing = theme.voice === "wood" && i % 2 ? 0.22 : 0;
      note(degree, start + i + swing, held - swing, theme.voice, i === 0 ? 0.2 : 0.17);
    }
  });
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
