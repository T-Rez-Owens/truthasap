import { describe, expect, it } from "vitest";

import { CARS } from "./cars";
import { ALL_TRACKS, CUPS } from "./cups";
import { createRace, stepRace } from "./race";
import { FLAG_GAP, buildTrack, findLanding } from "./track";

describe("cups", () => {
  it("has a Starter Cup and six biome cups of three tracks each", () => {
    expect(CUPS).toHaveLength(7);
    for (const c of CUPS) expect(c.tracks).toHaveLength(3);
    expect(new Set(ALL_TRACKS.map((t) => t.id)).size).toBe(21);
  });

  it("unlocks each non-starter car with exactly one cup, in a chain", () => {
    const locked = CARS.filter((c) => !c.starter).map((c) => c.id);
    const prizes = CUPS.map((c) => c.unlocks).filter((u) => u !== null);
    expect([...prizes].sort()).toEqual([...locked].sort());
    for (let k = 1; k < CUPS.length; k++) expect(CUPS[k]!.after).toBe(CUPS[k - 1]!.id);
  });

  it("gives every biome cup one split-road shortcut and more open shortcuts than split ones", () => {
    for (const c of CUPS.slice(1)) {
      const split = c.tracks.reduce((s, t) => s + (t.spurs?.length ?? 0), 0);
      const open = c.tracks.reduce((s, t) => s + (t.meta?.openShortcuts ?? 0), 0);
      expect(split, c.name).toBe(1);
      expect(open, c.name).toBeGreaterThan(split);
    }
  });

  it("has crossover jumps over later road and hard tracks that drop you onto earlier road", () => {
    const later = ALL_TRACKS.filter((t) => t.meta?.crossover === "later");
    const earlier = ALL_TRACKS.filter((t) => t.meta?.crossover === "earlier");
    expect(later.length).toBeGreaterThanOrEqual(3);
    expect(earlier.length).toBeGreaterThanOrEqual(3);
    for (const def of [...later, ...earlier]) {
      const t = buildTrack(def);
      let over = false;
      for (let i = 0; i < t.n; i++) {
        if (!(t.flags[i]! & FLAG_GAP)) continue;
        const below = findLanding(t, t.px[i]!, t.pz[i]!, t.py[i]! - 2, -100);
        if (below && t.py[i]! - below.y > 10) {
          over = true;
          const ahead = (t.prog[below.i]! - t.prog[i]! + t.n) % t.n;
          // A miss lands far ahead (a crash) on normal tracks, behind you on hard ones.
          if (def.meta!.crossover === "later") expect(ahead / t.n, def.name).toBeGreaterThan(0.25);
          if (def.meta!.crossover === "later") expect(ahead / t.n, def.name).toBeLessThan(0.5);
          else expect(ahead / t.n, def.name).toBeGreaterThan(0.5);
        }
      }
      expect(over, def.name).toBe(true);
    }
  });

  it("builds each home track's split road for its car's power", () => {
    const kinds: Record<string, string> = { slug: "narrow", hippo: "water", fairy: "highjump", monster: "rough" };
    for (const c of CUPS) {
      if (!c.unlocks || !kinds[c.unlocks]) continue;
      const home = c.tracks[2]!;
      expect(home.spurs?.[0]?.kind, c.name).toBe(kinds[c.unlocks]);
    }
  });
});

describe("every track", () => {
  it("can be raced to the finish by six computer drivers", () => {
    for (const def of ALL_TRACKS) {
      const track = buildTrack(def);
      const race = createRace({ track, players: [], cpuCars: CARS.slice(0, 6).map((c) => c.id), seed: 3, rubberBand: false });
      let steps = 0;
      while (race.cars.some((c) => !c.finished) && steps < 60 * 300) {
        stepRace(race, [], 1 / 60);
        steps++;
      }
      expect(race.cars.filter((c) => c.finished).length, def.name).toBe(6);
    }
  }, 300_000);
});

describe("home turf", () => {
  // Each unlockable car, driven by the computer, wins at least 8 of 10 races
  // on its biome's home track (the cup's third track). Every car has the same
  // stats: the edge comes from the track, built around that car's power and
  // the ground it's at home on.
  const all = CARS.map((c) => c.id);
  for (const cup of CUPS) {
    if (!cup.unlocks) continue;
    const home = cup.tracks[2]!;
    it(`${cup.unlocks} wins 8 of 10 on ${home.name}`, () => {
      const track = buildTrack(home);
      let wins = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const others = all
          .filter((c) => c !== cup.unlocks)
          .sort((a, b) => ((a.charCodeAt(0) * 31 + seed * 17) % 13) - ((b.charCodeAt(0) * 31 + seed * 17) % 13))
          .slice(0, 5);
        const race = createRace({ track, players: [], cpuCars: [cup.unlocks!, ...others], seed, rubberBand: false });
        let steps = 0;
        while (race.cars.some((c) => !c.finished) && steps < 60 * 300) {
          stepRace(race, [], 1 / 60);
          steps++;
        }
        if (race.cars.find((c) => c.def.id === cup.unlocks)!.place === 1) wins++;
      }
      expect(wins).toBeGreaterThanOrEqual(8);
    }, 300_000);
  }
});
