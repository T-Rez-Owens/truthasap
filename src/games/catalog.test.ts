import { describe, expect, it } from "vitest";

import { gameLoaders } from "../play/loaders";
import { findGameEntry, gameCatalog, gameHref } from "./catalog";

describe("game catalog", () => {
  it("lists the games that run in the browser", () => {
    expect(gameCatalog.map((game) => game.id).sort()).toEqual([
      "fairy-garden",
      "fairy-garden-automation",
      "flow-sync",
      "pitch-wreck",
    ]);
  });

  it("gives every game a unique id and a loader", () => {
    const ids = gameCatalog.map((game) => game.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(gameLoaders).sort()).toEqual([...ids].sort());
  });

  it("puts each game at /games/<id>/", () => {
    expect(gameHref("flow-sync")).toBe("/games/flow-sync/");
    for (const game of gameCatalog) {
      expect(gameHref(game.id)).toBe(`/games/${game.id}/`);
    }
  });

  it("gives every game a short commit id as its version", () => {
    for (const game of gameCatalog) {
      expect(game.version).toMatch(/^[0-9a-f]{7}$/);
    }
  });

  it("finds a game by id and nothing for an unknown id", () => {
    expect(findGameEntry("fairy-garden")?.name).toBe("Fairy Garden");
    expect(findGameEntry("not-a-game")).toBeUndefined();
  });
});
