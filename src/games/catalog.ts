/**
 * The games that can be played in the browser on truthasap.com.
 *
 * This file holds only the words and addresses, so the landing page can
 * list the games without downloading any game code. Each game's code is
 * loaded only on its own page (see `src/play/loaders.ts`).
 *
 * Adding a game takes four steps:
 * 1. copy its folder into `src/games/<id>` (see `src/games/README.md`),
 * 2. add it here,
 * 3. add its loader in `src/play/loaders.ts`,
 * 4. add `games/<id>/index.html` (copy one of the others).
 */
import { VERSION as fairyGardenAutomationVersion } from "./fairy-garden-automation/version";
import { VERSION as fairyGardenVersion } from "./fairy-garden/version";

export interface GameEntry {
  id: "flow-sync" | "pitch-wreck" | "fairy-garden" | "fairy-garden-automation";
  name: string;
  /** Ship-themed label shown above the name on the plaque. */
  label: string;
  description: string;
  /** Anything a tester needs to know before they press Play. */
  note?: string;
  /**
   * Shown on the plaque and the game page, so a tester can say which build
   * they played. A game with its own `version.ts` (the Fairy Garden games)
   * uses that number, so it matches the label inside the game. Any other
   * game uses the short id of the Training commit it was copied from (see
   * `src/games/README.md`); change it whenever that folder is synced again.
   */
  version: string;
}

export const gameCatalog: readonly GameEntry[] = [
  {
    id: "fairy-garden",
    version: fairyGardenVersion,
    name: "Fairy Garden",
    label: "Garden Crate",
    description:
      "Explore the world to bring cute resin friends home, merge sparkle gems into wish stars that grow the garden, and pump Grumplings into balloons under Dwarf Metal Mountain.",
    note: "Made for phones. Progress is saved on this device.",
  },
  {
    id: "fairy-garden-automation",
    version: fairyGardenAutomationVersion,
    name: "Fairy Garden Automation",
    label: "Gem Works",
    description:
      "The fairy garden is one isometric map: friends dig blueprint pieces out of Muddy Meadows, pewter dwarfs 3D print them into machines at Metal Mountain, and those machines till and harvest gem crops in Emerald Valley. Drive the construction vehicles yourself with the arrow keys.",
    note: "Made for a computer. Progress is saved on this device, separately from Fairy Garden.",
  },
  {
    id: "flow-sync",
    version: "f9928ac",
    name: "Flow Sync",
    label: "Engine Room",
    description:
      "Tune a PID controller to keep a factory tank steady, then schedule batch work through a live dependency graph across three challenges.",
    note: "Best on a computer or tablet.",
  },
  {
    id: "pitch-wreck",
    version: "f121dcb",
    name: "Pitch Wreck",
    label: "Music Locker",
    description:
      "Program a melody, record a gloriously wrong performance, and score the pitch and rhythm repairs separately.",
    note: "Needs a microphone, and headphones help. Recordings stay in your browser.",
  },
];

export function gameHref(id: GameEntry["id"]): string {
  return `/games/${id}/`;
}

export function findGameEntry(id: string): GameEntry | undefined {
  return gameCatalog.find((game) => game.id === id);
}
