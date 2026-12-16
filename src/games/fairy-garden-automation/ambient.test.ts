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
    createGain: vi.fn(() => ({ ...node(), gain: param() })),
    createStereoPanner: vi.fn(() => ({ ...node(), pan: { value: 0 } })),
    createOscillator: vi.fn(() => ({
      ...node(), frequency: param(), start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null,
    })),
  };
  return { audio, context: audio as unknown as AudioContext };
}

describe("ambient music", () => {
  it("uses distinct regional colors and leaves quiet gaps between passages", () => {
    const colors = new Set<string>();
    for (const biome of ["garden", "emerald", "muddy", "mine", "mountain"] as Biome[]) {
      const { audio, context } = speaker();
      const music = new AmbientMusic(() => 0.5);
      music.update(context, biome);
      const fade = audio.createGain.mock.results[1]!.value.gain;
      expect(fade.value).toBe(0);
      expect(fade.setTargetAtTime).toHaveBeenCalledWith(1, 0, 1.5);
      const end = fade.setTargetAtTime.mock.calls[1]![1] + 6;
      colors.add(audio.createOscillator.mock.results.map(r => r.value.frequency.value).join(","));
      const count = audio.createOscillator.mock.calls.length;
      audio.currentTime = end;
      music.update(context, biome);
      audio.currentTime = end + 22;
      music.update(context, biome);
      expect(audio.createOscillator).toHaveBeenCalledTimes(count);
      audio.currentTime = end + 25;
      music.update(context, biome);
      expect(audio.createOscillator.mock.calls.length).toBeGreaterThan(count);
      music.stop();
    }
    expect(colors.size).toBe(5);
  });

  it("ignores a brief crossing, crossfades a stable change and stops both layers on mute", () => {
    const music = new AmbientMusic(() => 0.3);
    const { audio, context } = speaker();
    audio.state = "suspended";
    music.update(context, "garden");
    expect(audio.createGain).not.toHaveBeenCalled();
    audio.state = "running";
    music.update(context, "garden");
    const first = audio.createOscillator.mock.results[0]!.value;
    audio.currentTime = 0.2;
    music.update(context, "mountain");
    audio.currentTime = 1.5;
    music.update(context, "mine");
    audio.currentTime = 3.5;
    music.update(context, "mine");
    expect(first.stop).toHaveBeenCalledTimes(1);
    audio.currentTime = 4;
    music.update(context, "mine");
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
