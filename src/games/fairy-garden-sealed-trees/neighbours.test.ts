import { expect, it } from "vitest";
import { ArrivalClock, finishVisit, greet, nextGuest, readJourney } from "./neighbours";
import { findCreatureKind, FOREST_FRIENDS } from "./creatures";
import { loadWorld, newSave, parseSave } from "./save";
import { gardenSuggestions, prepareGarden } from "./garden-tools";
import { newSlice } from "./slice";
import { COLS, ROWS, tileAtIndex } from "./world";

it("fills room without requiring a payment and respects picnic capacity", () => {
  const save = newSave(), world = loadWorld(save.world);
  world.picnic.food = 0;
  save.gemsToPlace.fill(0);
  const roster = save.residents.map(r => findCreatureKind(r.kind));
  expect(nextGuest(save, world, roster)?.id).toBe("leafy");
  expect(nextGuest(save, world, [...roster, ...roster])).toBeUndefined();
  expect(nextGuest(save, world, roster)?.id).toBe("leafy");
  world.picnic.blankets = [];
  expect(nextGuest(save, world, roster)).toBeUndefined();
});

it("fills the three starting places on garden time alone, then waits for both land and a blanket", () => {
  const save = newSave(), world = loadWorld(save.world);
  const roster = save.residents.map(r => findCreatureKind(r.kind));
  const clock = new ArrivalClock();
  const tick = (seconds: number) => clock.step(save.journey, seconds, () => nextGuest(save, world, roster));
  for (const id of FOREST_FRIENDS) {
    expect(tick(id === "leafy" ? 29 : 44)).toBeUndefined();
    const guest = tick(1)!;
    expect(guest.id).toBe(id);
    expect(save.journey.lastArrival).toBe(id);
    roster.push(guest);
    save.found.push(id);
    expect(tick(0)).toBeUndefined();
  }
  expect(tick(45)).toBeUndefined();
  expect(save.journey.wait).toBe(0);
  const tiles = Array.from({length: COLS * ROWS}, (_, i) => tileAtIndex(i));
  const slice = newSlice();
  for (const tool of ["blanket", "field"] as const) {
    const site = gardenSuggestions(world, slice, tool, tiles, { x: 8, y: 2 })[0]!;
    expect(prepareGarden(world, slice, tool, site)).toBeNull();
    if (tool === "blanket") expect(tick(1)).toBeUndefined();
  }
  // Mud Valley has one fewer resident than Emerald Valley at this point.
  expect(tick(.5)?.id).toBe("duckling");
  expect(save.journey.wait).toBe(45);
});

it("recovers a stalled pre-story save without duplicating a named friend after reload", () => {
  const old = parseSave(JSON.stringify({ ...newSave(), journey: { wait: 0, welcomed: true } }));
  const world = loadWorld(old.world);
  const next = (s: typeof old) => nextGuest(s, world, s.residents.map(r => findCreatureKind(r.kind)));
  const guest = new ArrivalClock().step(old.journey, .01, () => next(old))!;
  expect(guest.id).toBe("leafy");
  old.residents.push({ id: old.nextResidentId++, level: 1, kind: guest.id });
  old.found.push(guest.id);
  const loaded = parseSave(JSON.stringify(old));
  expect(loaded.residents).toEqual(old.residents);
  expect(loaded.journey.lastArrival).toBe(guest.id);
  expect(new ArrivalClock().step(loaded.journey, 1, () => next(loaded))).toBeUndefined();
  expect(next(loaded)?.id).toBe("odney");
});

it("keeps the first choices, advances the invitations and awards food and a star only once", () => {
  const save = newSave(), world = loadWorld(save.world);
  const food = world.picnic.food;
  const j = save.journey;
  expect(finishVisit(j, "leafy", 1, "odney", world.picnic, save)).toBe(true);
  expect(j.wait).toBe(0);
  j.wait = 45;
  expect(finishVisit(j, "odney", 2, "danger", world.picnic, save)).toBe(true);
  expect(j.wait).toBe(0);
  expect(finishVisit(j, "danger", 0, undefined, world.picnic, save)).toBe(true);
  const loaded = parseSave(JSON.stringify(save)).journey;
  loaded.wait = 20;
  for (const id of FOREST_FRIENDS) {
    expect(finishVisit(loaded, id, 1, "odney", world.picnic, save)).toBe(false);
  }
  expect(loaded.memories).toEqual({ leafy: 1, odney: 2, danger: 0 });
  expect(loaded.wait).toBe(20);
  expect(world.picnic.food).toBe(food + 3);
  expect(save.wishStars).toBe(1);
  expect(readJourney({memories: {leafy: 2, odney: -1, danger: "1"}, lastArrival: "oops"})).toEqual(readJourney());
});

it("keeps other towns open when the next character has no room at home", () => {
  const save = newSave(), world = loadWorld(save.world);
  const town = Array(8).fill(findCreatureKind("bunny"));
  world.picnic.blankets.push({ x: 1, y: 2 });
  const sites = Array.from({length: COLS * ROWS}, (_, i) => tileAtIndex(i));
  const slice = newSlice();
  for (let i = 0; i < 3; i++) {
    const plot = gardenSuggestions(world, slice, "field", sites, { x: 8, y: 2 })[0]!;
    expect(prepareGarden(world, slice, "field", plot)).toBeNull();
  }
  expect(nextGuest(save, world, town)?.id).toBe("odney");
});

it("persists the launch and one boost per friend per day through save reload", () => {
  const save = newSave();
  save.journey.boat = "Ember";
  const now = new Date(2026,11,16);
  expect(greet(save.journey, "peka", now)).toBe(true);
  const loaded = parseSave(JSON.stringify(save)).journey;
  expect(loaded.boat).toBe("Ember");
  expect(greet(loaded, "peka", now)).toBe(false);
  expect(loaded.wait).toBe(15);
  expect(greet(loaded, "peka", new Date(2026,11,17))).toBe(true);
  expect(loaded.wait).toBe(0);
  expect(readJourney({boat:"invalid", wait:Infinity})).toEqual(readJourney());
});
