import { expect, it } from "vitest";
import { greet, nextGuest, readJourney } from "./neighbours";
import { findCreatureKind } from "./creatures";
import { loadWorld, newSave, parseSave } from "./save";

it("fills room without requiring a payment and respects picnic capacity", () => {
  const save = newSave(), world = loadWorld(save.world);
  world.picnic.food = 0;
  save.gemsToPlace.fill(0);
  const roster = save.residents.map(r => findCreatureKind(r.kind));
  expect(nextGuest(save, world, roster)?.id).toBe("froggy");
  expect(nextGuest(save, world, [...roster, ...roster])).toBeUndefined();
  expect(nextGuest(save, world, roster)?.id).toBe("froggy");
  world.picnic.blankets = [];
  expect(nextGuest(save, world, roster)).toBeUndefined();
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
