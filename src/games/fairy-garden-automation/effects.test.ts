import { describe, expect, it, vi } from "vitest";
import { readMix, SoundEffects } from "./effects";
import { exportSave, importSave, newSave, parseSave } from "./save";

// Record the actual notes and envelopes sent to Web Audio without requiring a speaker.
function speaker() {
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const audio = {
    state: "running",
    currentTime: 5,
    destination: {},
    createOscillator: vi.fn(() => ({
      ...node(), frequency: { setValueAtTime: vi.fn() }, start: vi.fn(), stop: vi.fn(),
      onended: null as (() => void) | null,
    })),
    createGain: vi.fn(() => ({
      ...node(), gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    })),
  };
  return { audio, context: audio as unknown as AudioContext };
}

describe("sound mixer saves", () => {
  it("keeps pre-mixer saves at original volume and pitch, with independent settings per garden", () => {
    const old = parseSave(JSON.stringify({ ...newSave(), effectMix: undefined, musicVolume: 0 }));
    expect(old.musicVolume).toBe(0);
    expect(old.effectMix).toEqual({ volume: 1, levels: {} });
    old.effectMix.levels.pump = { volume: 0, pitch: 0 };
    expect(newSave().effectMix.levels).toEqual({});
  });

  it("bounds imported levels and discards unknown, malformed and reset overrides", () => {
    expect(readMix({
      volume: -1,
      levels: {
        merge: { volume: 4, pitch: -18 },
        pump: { volume: -1, pitch: 20 },
        drop: { volume: "loud", pitch: 3.8 },
        stir: { volume: 1, pitch: 0 },
        ready: { volume: Infinity, pitch: NaN },
        release: null,
        unknown: { volume: 0 },
      },
    })).toEqual({
      volume: 0,
      levels: {
        merge: { volume: 2, pitch: -12 },
        pump: { volume: 0, pitch: 12 },
        drop: { volume: 1, pitch: 4 },
      },
    });
    expect(readMix({ volume: 2, levels: false })).toEqual({ volume: 1, levels: {} });
  });

  it("retains individual settings, music and mute switches through a save code", () => {
    const save = newSave();
    save.sound = false;
    save.musicMode = "jukebox";
    save.musicVolume = 0.27;
    save.effectMix = { volume: 0.65, levels: { drop: { volume: 0, pitch: -3 }, ready: { volume: 1.3, pitch: 7 } } };
    expect(importSave(exportSave(save))).toMatchObject({
      sound: false, musicMode: "jukebox", musicVolume: 0.27, effectMix: save.effectMix,
    });
  });
});

describe("sound effects", () => {
  it("applies the same tuning to the pump preview and its changing in-game pitch", () => {
    const { audio, context } = speaker();
    const effects = new SoundEffects();
    const mix = readMix({ volume: 0.25, levels: { pump: { volume: 2, pitch: 12 } } });
    expect(effects.play(context, mix, "pump")).toBe(true);
    expect(effects.play(context, mix, "pump", 330)).toBe(true);
    const notes = audio.createOscillator.mock.results.map(r => r.value.frequency.setValueAtTime.mock.calls[0]);
    expect(notes).toEqual([[960, 5], [660, 5]]);
    for (const { value } of audio.createGain.mock.results) {
      expect(value.gain.setValueAtTime).toHaveBeenCalledWith(0.035, 5);
      expect(value.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.00005, 5.12);
    }
  });

  it("transposes a whole chord while keeping the next effect independent", () => {
    const { audio, context } = speaker();
    const effects = new SoundEffects();
    const mix = readMix({ levels: { drive: { volume: 0.5, pitch: -12 } } });
    effects.play(context, mix, "drive");
    effects.play(context, mix, "drop");
    const notes = audio.createOscillator.mock.results.map(r => r.value.frequency.setValueAtTime.mock.calls[0][0]);
    const gains = audio.createGain.mock.results.map(r => r.value.gain.setValueAtTime.mock.calls[0][0]);
    expect(notes).toEqual([196, 261.5, 520]);
    expect(gains).toEqual([0.015, 0.015, 0.04]);
  });

  it("skips muted or unavailable audio and releases active notes on stop", () => {
    const { audio, context } = speaker();
    const effects = new SoundEffects();
    const mix = readMix({ levels: { merge: { volume: 0 } } });
    expect(effects.play(context, mix, "merge")).toBe(false);
    expect(effects.play(context, readMix({ volume: 0 }), "pump")).toBe(false);
    expect(effects.play(null, mix, "pump")).toBe(false);
    audio.state = "closed";
    expect(effects.play(context, mix, "pump")).toBe(false);
    expect(audio.createOscillator).not.toHaveBeenCalled();
    audio.state = "running";
    expect(effects.play(context, mix, "pump")).toBe(true);
    const source = audio.createOscillator.mock.results[0]!.value;
    expect(source.stop).toHaveBeenCalledOnce();
    effects.stop();
    effects.stop();
    expect(source.stop).toHaveBeenCalledTimes(2);
    expect(source.stop).toHaveBeenLastCalledWith();
    source.onended!();
    expect(source.disconnect).toHaveBeenCalledOnce();
    expect(audio.createGain.mock.results[0]!.value.disconnect).toHaveBeenCalledOnce();
  });
});
