import { describe, expect, it, vi } from "vitest";

import { CREATURE_KINDS } from "./creatures";
import { Jukebox, THEMES } from "./jukebox";

// Keep the real score and sample generation. Stub only the browser's output.
function speaker() {
  const audio = {
    state: "running",
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => { audio.state = "running"; }),
    createBuffer: vi.fn((channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (channel: number) => data[channel]! };
    }),
    createBufferSource: vi.fn(() => ({
      loop: false, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
      onended: null as (() => void) | null,
    })),
    createGain: vi.fn(() => ({
      gain: { value: 1, setTargetAtTime: vi.fn() },
      connect: vi.fn(), disconnect: vi.fn(), context: { currentTime: 0 },
    })),
  };
  return { audio, context: audio as unknown as AudioContext };
}

describe("friend book jukebox", () => {
  it("gives every friend a distinct, audible stereo loop without clipping or a jump at the seam", async () => {
    expect(THEMES.map((theme) => theme.id).sort()).toEqual(CREATURE_KINDS.map((kind) => kind.id).sort());
    expect(new Set(THEMES.map((theme) => theme.melody)).size).toBe(THEMES.length);
    const box = new Jukebox();
    for (const theme of THEMES) {
      const bars = theme.melody.split(" ");
      expect(bars.length).toBe(theme.chords.length);
      expect(bars.every((bar) => bar.length === bars[0]!.length && /^[1-9.-]+$/.test(bar))).toBe(true);
      const { audio, context } = speaker();
      expect(await box.play(context, theme.id, [theme.id])).toBe(true);
      expect(audio.createBufferSource.mock.results[0]!.value.loop).toBe(true);
      const buffer = audio.createBuffer.mock.results[0]!.value;
      for (const channel of [0, 1]) {
        const samples = buffer.getChannelData(channel);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        expect(peak).toBeGreaterThan(0.05);
        expect(peak).toBeLessThan(1);
        expect(Math.abs(samples[0]! - samples.at(-1)!)).toBeLessThan(0.01);
      }
    }
    box.stop();
  });

  it("requires discovery, handles missing audio and leaves playback off until requested", async () => {
    const box = new Jukebox();
    const { audio, context } = speaker();
    expect(box.playing).toBeNull();
    expect(await box.play(null, "bunny", ["bunny"])).toBe(false);
    expect(await box.play(context, "missing", ["missing"])).toBe(false);
    expect(await box.play(context, "unicorn", ["bunny"])).toBe(false);
    expect(audio.createBufferSource).not.toHaveBeenCalled();
    audio.state = "suspended";
    audio.resume.mockRejectedValueOnce(new Error("Blocked"));
    expect(await box.play(context, "bunny", ["bunny"])).toBe(false);
    expect(box.playing).toBeNull();
  });

  it("bounds volume, replaces the previous song and releases its nodes independently", async () => {
    const box = new Jukebox();
    const { audio, context } = speaker();
    const found = ["bunny", "unicorn"];
    box.setVolume(2);
    await box.play(context, "bunny", found);
    const first = audio.createBufferSource.mock.results[0]!.value;
    const gain = audio.createGain.mock.results[0]!.value;
    expect(gain.gain.setTargetAtTime.mock.calls[0]![0]).toBe(1);
    box.setVolume(-1);
    expect(gain.gain.setTargetAtTime.mock.calls[1]![0]).toBe(0);
    await box.play(context, "unicorn", found);
    expect(first.stop).toHaveBeenCalledOnce();
    first.onended!();
    expect(gain.disconnect).toHaveBeenCalledOnce();
    expect(first.disconnect).toHaveBeenCalledOnce();
    expect(box.playing).toBe("unicorn");
    box.stop();
    box.stop();
    expect(audio.createBufferSource.mock.results[1]!.value.stop).toHaveBeenCalledOnce();
    expect(box.playing).toBeNull();
  });

  it("never starts a pending track after mute or game teardown", async () => {
    const box = new Jukebox();
    const { audio, context } = speaker();
    audio.state = "suspended";
    const pending = box.play(context, "bunny", ["bunny"]);
    box.stop();
    expect(await pending).toBe(false);
    expect(audio.createBufferSource).not.toHaveBeenCalled();
  });
});
