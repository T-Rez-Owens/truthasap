import { singers, type Derby } from "./derby";

// One transport for the band and isolated vocal stems. Only fetch earned parts.
export class DerbySong {
  private buffers = new Map<string, AudioBuffer>();
  private playing = new Map<string, AudioBufferSourceNode>();
  private bus: GainNode;
  private start = 0;
  private generation = 0;
  constructor(
    private ctx: AudioContext,
    volume: number,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = volume * 0.62;
    this.bus.connect(ctx.destination);
  }
  async sync(state: Derby, found: string[], cue?: number) {
    const generation = ++this.generation;
    const ids = ["track", ...singers(state, found).map((r) => r.id)];
    await this.ctx.resume();
    await Promise.all(
      ids.map(async (id) => {
        if (this.buffers.has(id)) return;
        // BASE_URL is "/" on truthasap.com and "./" in the itch.io build,
        // where the game runs from a subfolder.
        const response = await fetch(import.meta.env.BASE_URL + "derby/" + id + ".mp3");
        if (!response.ok) throw Error(id);
        this.buffers.set(id, await this.ctx.decodeAudioData(await response.arrayBuffer()));
      }),
    );
    if (generation !== this.generation) return;
    const at = this.ctx.currentTime + 0.08;
    if (cue !== undefined) {
      this.playing.forEach((source) => source.stop(at));
      this.playing.clear();
      this.start = at - cue;
    } else if (!this.playing.size) this.start = at;
    const length = this.buffers.get("track")!.duration;
    for (const id of ids) {
      if (this.playing.has(id)) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.get(id)!;
      src.loop = true;
      src.loopEnd = length;
      src.connect(this.bus);
      src.start(at, (at - this.start) % length);
      this.playing.set(id, src);
    }
  }
  stop() {
    this.generation++;
    this.playing.forEach((s) => {
      s.stop();
      s.disconnect();
    });
    this.playing.clear();
    this.bus.disconnect();
  }
}
