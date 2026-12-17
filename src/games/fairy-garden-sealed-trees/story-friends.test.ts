import { describe, expect, it } from "vitest";

import { newSave, parseSave } from "./save";
import { FRIEND_TIPS, addBlueprint, blueprintAt, canPlan, depotTile, newSlice, portalHop, settleFriend } from "./slice";
import {
  PAL_IDS,
  PAL_MAX,
  PAL_VISIT_SECONDS,
  PALS,
  hideMonkeys,
  monkeyReward,
  monkeysHiding,
  newPals,
  nextStep,
  palArrived,
  palLevel,
  portalReady,
  readPals,
  rokuClearBonus,
  rokuOre,
  rokuPace,
  sesseoHearts,
  sesseoHints,
  stepPals,
  visitPal,
  welcomeSooner,
  type GuideFacts,
  type MachineFacts,
  type StoryFacts,
} from "./story-friends";
import { GLOBE_TILES } from "./globe";
import { neighbors, newWorld, walkerCanEnter } from "./world";

const nothing: StoryFacts = { deepest: 0, slip: false, tied: 0, newcomers: 0, dangerHome: false };
const everything: StoryFacts = { deepest: 3, slip: true, tied: 2, newcomers: 3, dangerHome: true };

function facts(extra: Partial<GuideFacts> = {}): GuideFacts {
  return { ...nothing, pekaMet: false, pekaLevel: 0, pool: false, blueprints: 0, boat: "idle", crabbyCaught: false, ...extra };
}

describe("Sealed Trees story friends", () => {
  it("has four friends, each with five levels of story, skill and tip", () => {
    expect(PAL_IDS).toEqual(["roku", "sesseo", "monkeys", "danger"]);
    for (const id of PAL_IDS) {
      const info = PALS[id];
      expect(info.levels).toHaveLength(PAL_MAX);
      for (const level of info.levels) {
        expect(level.story.length).toBeGreaterThan(20);
        expect(level.gain.length).toBeGreaterThan(10);
        expect(level.tip.length).toBeGreaterThan(10);
      }
      expect(info.cares.length).toBeGreaterThan(20);
    }
    for (const said of FRIEND_TIPS) expect(said.story.length).toBeGreaterThan(20);
  });

  it("brings each friend in at a story beat", () => {
    const pals = newPals();
    for (const id of PAL_IDS) expect(palArrived(id, nothing, pals)).toBe(false);
    expect(palArrived("roku", { ...nothing, deepest: 1 }, pals)).toBe(true);
    expect(palArrived("sesseo", { ...nothing, slip: true }, pals)).toBe(true);
    expect(palArrived("monkeys", { ...nothing, tied: 1 }, pals)).toBe(true);
    expect(palArrived("danger", { ...nothing, newcomers: 1 }, pals)).toBe(false);
    expect(palArrived("danger", { ...nothing, newcomers: 3, dangerHome: true }, pals)).toBe(true);
    expect(visitPal(pals, "roku", nothing).kind).toBe("away");
  });

  it("grows a friend one level a visit, once a minute, up to five", () => {
    const pals = newPals();
    expect(visitPal(pals, "roku", everything)).toEqual({ kind: "met", level: 1 });
    expect(visitPal(pals, "roku", everything).kind).toBe("busy");
    stepPals(pals, PAL_VISIT_SECONDS);
    expect(visitPal(pals, "roku", everything)).toEqual({ kind: "grew", level: 2 });
    for (let i = 0; i < 10; i += 1) {
      stepPals(pals, PAL_VISIT_SECONDS);
      visitPal(pals, "roku", everything);
    }
    expect(palLevel(pals, "roku")).toBe(PAL_MAX);
    expect(visitPal(pals, "roku", everything).kind).toBe("max");
    // A friend you've met stays, even if the garden goes back.
    expect(palArrived("roku", nothing, pals)).toBe(true);
  });

  it("turns each level into real help", () => {
    expect(rokuClearBonus(0)).toEqual({ sparkles: 0, helium: 0 });
    expect(rokuClearBonus(1)).toEqual({ sparkles: 1, helium: 0 });
    expect(rokuClearBonus(3)).toEqual({ sparkles: 1, helium: 1 });
    expect(rokuClearBonus(5)).toEqual({ sparkles: 3, helium: 1 });
    expect([rokuPace(3), rokuPace(4)]).toEqual([1, 2]);
    expect([sesseoHints(0), sesseoHints(1), sesseoHints(4)]).toEqual([0, 1, 2]);
    expect([sesseoHearts(1), sesseoHearts(2)]).toEqual([0, 1]);
    expect(monkeyReward(1)).toEqual({ sparkles: 1, helium: 0, metal: 0, sooner: 0 });
    expect(monkeyReward(5)).toEqual({ sparkles: 2, helium: 1, metal: 1, sooner: 10 });
  });

  it("has Roku add a spare metal bit for every third ore from ★2", () => {
    const pals = newPals();
    visitPal(pals, "roku", everything);
    expect([rokuOre(pals), rokuOre(pals), rokuOre(pals)]).toEqual([0, 0, 0]);
    stepPals(pals, PAL_VISIT_SECONDS);
    visitPal(pals, "roku", everything);
    expect([rokuOre(pals), rokuOre(pals), rokuOre(pals), rokuOre(pals)]).toEqual([0, 0, 1, 0]);
  });

  it("has Sesseo bring newcomers sooner at ★5", () => {
    const pals = newPals();
    for (let i = 0; i < PAL_MAX; i += 1) {
      stepPals(pals, PAL_VISIT_SECONDS);
      visitPal(pals, "sesseo", everything);
    }
    expect(welcomeSooner(pals)).toBe(10);
    expect(welcomeSooner(newPals())).toBe(0);
  });

  it("hides the shadow monkeys somewhere new after each find", () => {
    const pals = newPals();
    const tied = { ...nothing, tied: 1 };
    expect(monkeysHiding(pals, nothing)).toBe(false);
    expect(monkeysHiding(pals, tied)).toBe(true);
    visitPal(pals, "monkeys", tied);
    expect(monkeysHiding(pals, tied)).toBe(false);
    for (let i = 0; i < 30; i += 1) {
      const before = pals.monkeys.spot;
      hideMonkeys(pals, 6, () => (i * 0.137) % 1);
      expect(pals.monkeys.spot).not.toBe(before);
      expect(pals.monkeys.spot).toBeGreaterThanOrEqual(0);
      expect(pals.monkeys.spot).toBeLessThan(6);
    }
    stepPals(pals, PAL_VISIT_SECONDS);
    expect(monkeysHiding(pals, tied)).toBe(true);
  });

  it("has Danger's portal carry dirt from the mine door to the nearest blueprint", () => {
    const world = newWorld();
    const slice = newSlice();
    settleFriend(slice, world);
    const depot = depotTile(world);
    const water = GLOBE_TILES
      .filter(({ x, y }) => canPlan(slice, world, "land", x, y) === "ok" && neighbors(x, y).some((p) => walkerCanEnter(world, p.x, p.y)))
      .sort((a, b) => Math.hypot(a.x - depot.x, a.y - depot.y) - Math.hypot(b.x - depot.x, b.y - depot.y))[0]!;
    addBlueprint(slice, world, "land", water.x, water.y);
    const pals = newPals();
    expect(portalReady(pals, 100)).toBe(false);
    visitPal(pals, "danger", everything);
    expect(portalReady(pals, 0.1)).toBe(true);
    expect(portalReady(pals, 1)).toBe(false);
    slice.dirt = 0;
    expect(portalHop(slice, world, { metal: 5 }, 1, false)).toEqual([]);
    slice.dirt = 3;
    const first = portalHop(slice, world, { metal: 0 }, 1, false);
    expect(first.map((e) => e.kind)).toEqual(["delivered"]);
    expect(blueprintAt(slice, water.x, water.y)?.dirt).toBe(1);
    const second = portalHop(slice, world, { metal: 0 }, 1, false);
    expect(second.map((e) => e.kind)).toContain("built");
    expect(slice.dirt).toBe(1);
  });

  it("keeps friends in the save, and old saves start with nobody met", () => {
    const save = newSave();
    expect(save.pals.roku.met).toBe(false);
    visitPal(save.pals, "danger", everything);
    save.pals.landBuilt = true;
    const copy = parseSave(JSON.stringify(save));
    expect(copy?.pals.danger.met).toBe(true);
    expect(copy?.pals.landBuilt).toBe(true);
    const old = JSON.parse(JSON.stringify(save));
    delete old.pals;
    expect(parseSave(JSON.stringify(old))?.pals.danger.met).toBe(false);
    expect(readPals({ roku: { met: true, visits: 99, wait: -4 } }).roku).toEqual({ met: true, visits: PAL_MAX, wait: 0, spot: 0 });
    expect(readPals("nonsense").sesseo.met).toBe(false);
  });

  it("always names one next step, in story order", () => {
    const pals = newPals();
    expect(nextStep(facts(), pals).id).toBe("peka");
    expect(nextStep(facts({ pekaMet: true, pekaLevel: 1 }), pals).id).toBe("pool");
    expect(nextStep(facts({ pekaMet: true, pekaLevel: 1, pool: true }), pals).id).toBe("room");
    // Leafy moves in first and waits for a hello before anything else.
    const leafy = facts({ pekaMet: true, pekaLevel: 1, pool: true, newcomers: 1, forestHello: { id: "leafy", name: "Leafy" } });
    expect(nextStep(leafy, pals)).toMatchObject({ id: "forest-leafy", action: "forest", title: "Say hello to Leafy" });
    // Danger is the Sealed Forest Danger: the hello visit comes first, then the portal story.
    const settled = facts({ pekaMet: true, pekaLevel: 1, pool: true, newcomers: 3, dangerHome: true });
    expect(nextStep({ ...settled, forestHello: { id: "danger", name: "Danger" } }, pals).id).toBe("forest-danger");
    expect(nextStep(settled, pals).id).toBe("danger");
    visitPal(pals, "danger", settled);
    expect(nextStep(settled, pals).id).toBe("mine");
    const dug = { ...settled, deepest: 1 };
    expect(nextStep(dug, pals).id).toBe("roku");
    visitPal(pals, "roku", dug);
    expect(nextStep(dug, pals).id).toBe("land");
    pals.landBuilt = true;
    expect(nextStep(dug, pals).id).toBe("tinker");
    const tinker = { ...dug, pekaLevel: 3 };
    expect(nextStep(tinker, pals).id).toBe("slip");
    const slip = { ...tinker, slip: true };
    expect(nextStep(slip, pals).id).toBe("sesseo");
    visitPal(pals, "sesseo", slip);
    expect(nextStep(slip, pals).id).toBe("balloon");
    const tied = { ...slip, tied: 1 };
    expect(nextStep(tied, pals).id).toBe("monkeys");
    visitPal(pals, "monkeys", tied);
    expect(nextStep(tied, pals).id).toBe("boat");
    expect(nextStep({ ...tied, boat: "inspect" }, pals).title).toContain("silly parts");
    const sailed = { ...tied, boat: "done" as const };
    expect(nextStep(sailed, pals).id).toBe("crabby");
    expect(nextStep(sailed, pals).who).toBe("Roku");
    const grow = nextStep({ ...sailed, crabbyCaught: true }, pals);
    expect(grow.id).toBe("grow");
    expect(grow.title).toContain("★1");
    for (const step of [grow, nextStep(facts(), pals)]) expect(step.why.length).toBeGreaterThan(10);
  });

  it("skips laying land for an older garden that already has its boat slip", () => {
    const pals = newPals();
    const step = nextStep(facts({ pekaMet: true, pekaLevel: 3, pool: true, newcomers: 0, deepest: 1, slip: true }), pals);
    expect(step.id).not.toBe("land");
  });
});

describe("The Next card leads to machines", () => {
  const start: MachineFacts = { needBlue: true, grass: 20, goal: 50, grassReady: false, boatUnderway: false, dirt: 0, owned: 0, chuteOn: false, trayGems: 0 };
  // Roku turns up after the first floor, so meet Roku first.
  const metRoku = () => { const pals = newPals(); pals.roku.met = true; return pals; };
  const after = (machines: Partial<MachineFacts>) =>
    nextStep(facts({ pekaMet: true, pool: true, newcomers: 1, deepest: 1, machines: { ...start, ...machines } }), metRoku());

  it("points at the gem chute, the funnel over the pool, as soon as gems are waiting", () => {
    expect(after({ trayGems: 3 }).action).toBe("chute");
    expect(after({ trayGems: 3, chuteOn: true }).action).not.toBe("chute");
    expect(nextStep(facts({ pekaMet: true, pool: false, machines: { ...start, trayGems: 6 } }), newPals()).id).toBe("pool");
  });

  it("walks footprints, the grass minute, the Pine Key boat and the printer in order", () => {
    expect(after({ footprint: { name: "Tumble Tiller", step: 2, total: 3, first: true } })).toMatchObject({ action: "spy", title: "Tap Pip's blue footprints for the Tumble Tiller (2 of 3)" });
    // Later trails wait until the grass minute and the boat are under way.
    const later = { name: "Sprinkle Spreader", step: 1, total: 4, first: false };
    expect(after({ footprint: later }).action).toBe("grass");
    expect(after({ footprint: later, grassReady: true, boatUnderway: true }).action).toBe("spy");
    expect(after({})).toMatchObject({ action: "grass", title: "Clip grass to reach 50 a minute (20 now)" });
    expect(after({ grassReady: true }).action).toBe("pine");
    // A boat already being built only needs waiting, so the story carries on.
    expect(after({ grassReady: true, boatUnderway: true }).action).toBe("plans");
    expect(after({ needBlue: false, printable: { kind: "tiller", name: "Tumble Tiller" } })).toMatchObject({ id: "print-tiller", action: "print" });
    expect(after({ needBlue: false }).action).toBe("plans");
  });

  it("sends you to dig when the next machine waits only on metal", () => {
    const needMetal = { name: "Grass Gobbler", metal: 5, have: 1 };
    expect(after({ needBlue: false, needMetal })).toMatchObject({ id: "metal", action: "dig", title: "Dig dirt in the mine for metal (1 of 5 for the Grass Gobbler)" });
    // Dirt on hand means the dwarfs are already mining, so the story goes on.
    expect(after({ needBlue: false, needMetal, dirt: 4 }).action).toBe("plans");
  });

  it("waits for the first mine floor before asking for machines", () => {
    const step = nextStep(facts({ pekaMet: true, pool: true, newcomers: 1, deepest: 0, machines: start }), newPals());
    expect(step.id).toBe("mine");
  });
});
