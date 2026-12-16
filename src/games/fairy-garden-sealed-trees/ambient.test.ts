import { describe, expect, it, vi } from "vitest";
import { AmbientMusic, type Biome } from "./ambient";

// The output graph is simulated so a whole passage can run on an audio
// clock without waiting a minute or requiring a speaker.
function speaker() {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const audio = {
    state: "running",
    currentTime: 0,
    destination: {},
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / sampleRate, getChannelData: (n: number) => data[n]! };
    }),
    createBufferSource: vi.fn(() => ({
      ...node(), loop: true, start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null,
    })),
    createGain: vi.fn(() => ({ ...node(), gain: param() })),
    createStereoPanner: vi.fn(() => ({ ...node(), pan: { value: 0 } })),
    createOscillator: vi.fn(() => ({
      ...node(), frequency: param(), start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null,
    })),
  };
  return { audio, context: audio as unknown as AudioContext };
}

describe("ambient music", () => {
  it("plays each discovered soundtrack once per shuffle, even across regions and the cycle boundary", () => {
    const { audio, context } = speaker();
    const music = new AmbientMusic(() => 0.5);
    const found = ["bunny", "piglet", "tinker", "piglet", "unknown"];
    const heard: string[] = [];
    for (let i = 0; i < 6; i++) {
      music.update(context, "garden", found);
      const song = music.playing!;
      expect(song).not.toBe(heard.at(-1));
      heard.push(song);
      const source = audio.createBufferSource.mock.results[i]!.value;
      const buffer = audio.createBuffer.mock.results[i]!.value;
      expect(source.loop).toBe(false);
      expect(source.start).toHaveBeenCalledOnce();
      expect(source.buffer).toBe(buffer);
      expect(buffer.getChannelData(0).some((sample: number) => sample !== 0)).toBe(true);
      const end = audio.currentTime + buffer.duration;
      audio.currentTime = end - 0.1;
      music.update(context, "mine", found);
      expect(music.playing).toBe(song);
      expect(source.stop).not.toHaveBeenCalled();
      audio.currentTime = end;
      source.onended!();
      expect(source.disconnect).toHaveBeenCalledOnce();
      expect(music.playing).toBeNull();
      audio.currentTime = end + 6.9;
      music.update(context, "muddy", found);
      expect(music.playing).toBeNull();
      audio.currentTime = end + 7;
    }
    const all = ["bunny", "piglet", "tinker"];
    expect(heard.slice(0, 3).sort()).toEqual(all);
    expect(heard.slice(3).sort()).toEqual(all);
    expect(audio.createOscillator).not.toHaveBeenCalled();
    for (const { value } of audio.createGain.mock.results) expect(value.disconnect).toHaveBeenCalledOnce();
  });

  it("queues new unlocks next, skips without repeats and respects changes to the loaded collection", () => {
    const { audio, context } = speaker();
    const music = new AmbientMusic(() => 0);
    const found = ["bunny", "piglet"];
    music.update(context, "garden", found);
    expect(music.playing).toBe("bunny");
    found.push("unicorn");
    music.update(context, "mine", found);
    expect(music.playing).toBe("bunny");
    music.skip();
    expect(music.playing).toBeNull();
    music.update(context, "mine", found);
    const bunny = audio.createBufferSource.mock.results[0]!.value;
    expect(bunny.stop).toHaveBeenCalledOnce();
    bunny.onended!();
    expect(music.playing).toBe("unicorn");
    music.skip();
    music.update(context, "mine", found);
    expect(music.playing).toBe("piglet");
    music.update(context, "garden", ["turtle"]);
    expect(music.playing).toBe("turtle");
    music.skip();
    music.update(context, "garden", ["turtle"]);
    expect(music.playing).toBe("turtle");
  });

  it("fades independently of the music slider and stops on mute without starting suspended audio", () => {
    const { audio, context } = speaker();
    const music = new AmbientMusic();
    audio.state = "suspended";
    music.update(context, "mine", ["bunny"]);
    expect(audio.createBufferSource).not.toHaveBeenCalled();
    audio.state = "running";
    music.setVolume(0.3);
    music.update(context, "mine", ["bunny"]);
    const source = audio.createBufferSource.mock.results[0]!.value;
    const duration = audio.createBuffer.mock.results[0]!.value.duration;
    const mix = audio.createGain.mock.results[0]!.value.gain;
    const fade = audio.createGain.mock.results[1]!.value.gain;
    expect(mix.setTargetAtTime).toHaveBeenCalledWith(0.3, 0, 0.015);
    audio.currentTime = 2;
    music.setVolume(0);
    expect(mix.setTargetAtTime).toHaveBeenLastCalledWith(0, 2, 0.015);
    expect(fade.setTargetAtTime.mock.calls).toEqual([[1, 0, 0.45], [0, duration - 2.5, 0.45]]);
    music.stop();
    music.stop();
    expect(source.stop).toHaveBeenCalledOnce();
    expect(music.playing).toBeNull();
  });

  it("leaves the regional fallback as soon as a valid soundtrack becomes available", () => {
    const { audio, context } = speaker();
    const music = new AmbientMusic(() => 0);
    music.update(context, "garden", ["unknown"]);
    expect(music.playing).toBeNull();
    expect(audio.createBufferSource).not.toHaveBeenCalled();
    audio.currentTime = 2;
    music.update(context, "garden", ["bunny"]);
    expect(music.playing).toBe("bunny");
    for (const { value } of audio.createOscillator.mock.results) expect(value.stop).toHaveBeenLastCalledWith(2.09);
  });

  it("uses distinct regional colors and leaves quiet gaps between passages", () => {
    const colors = new Set<string>();
    for (const biome of ["garden", "emerald", "muddy", "mine", "mountain"] as Biome[]) {
      const { audio, context } = speaker();
      const music = new AmbientMusic(() => 0.5);
      music.update(context, biome, []);
      const fade = audio.createGain.mock.results[1]!.value.gain;
      expect(fade.value).toBe(0);
      expect(fade.setTargetAtTime).toHaveBeenCalledWith(1, 0, 1.5);
      const end = fade.setTargetAtTime.mock.calls[1]![1] + 6;
      colors.add(audio.createOscillator.mock.results.map(r => r.value.frequency.value).join(","));
      const count = audio.createOscillator.mock.calls.length;
      audio.currentTime = end;
      music.update(context, biome, []);
      audio.currentTime = end + 22;
      music.update(context, biome, []);
      expect(audio.createOscillator).toHaveBeenCalledTimes(count);
      audio.currentTime = end + 25;
      music.update(context, biome, []);
      expect(audio.createOscillator.mock.calls.length).toBeGreaterThan(count);
      music.stop();
    }
    expect(colors.size).toBe(5);
  });

  it("ignores a brief crossing, crossfades a stable change and stops both layers on mute", () => {
    const music = new AmbientMusic(() => 0.3);
    const { audio, context } = speaker();
    audio.state = "suspended";
    music.update(context, "garden", []);
    expect(audio.createGain).not.toHaveBeenCalled();
    audio.state = "running";
    music.update(context, "garden", []);
    const first = audio.createOscillator.mock.results[0]!.value;
    audio.currentTime = 0.2;
    music.update(context, "mountain", []);
    audio.currentTime = 1.5;
    music.update(context, "mine", []);
    audio.currentTime = 3.5;
    music.update(context, "mine", []);
    expect(first.stop).toHaveBeenCalledTimes(1);
    audio.currentTime = 4;
    music.update(context, "mine", []);
    expect(first.stop).toHaveBeenLastCalledWith(9);
    music.setVolume(1.2);
    expect(audio.createGain.mock.results[0]!.value.gain.setTargetAtTime).toHaveBeenCalledWith(1, 4, 0.025);
    music.stop();
    music.stop();
    for (const { value } of audio.createOscillator.mock.results) {
      expect(value.stop).toHaveBeenLastCalledWith(4.09);
      value.onended!();
      expect(value.disconnect).toHaveBeenCalledOnce();
    }
    for (const { value } of audio.createGain.mock.results) expect(value.disconnect).toHaveBeenCalledOnce();
    for (const { value } of audio.createStereoPanner.mock.results) expect(value.disconnect).toHaveBeenCalledOnce();
  });
});
