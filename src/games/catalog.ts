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
export interface GameEntry {
  id: "flow-sync" | "pitch-wreck" | "fairy-garden";
  name: string;
  /** Ship-themed label shown above the name on the plaque. */
  label: string;
  description: string;
  /** Anything a tester needs to know before they press Play. */
  note?: string;
}

export const gameCatalog: readonly GameEntry[] = [
  {
    id: "fairy-garden",
    name: "Fairy Garden",
    label: "Garden Crate",
    description:
      "Explore the world to bring cute resin friends home, merge sparkle gems into wish stars that grow the garden, and pump Grumplings into balloons under Dwarf Metal Mountain.",
    note: "Plays well on a phone. Progress is saved on this device.",
  },
  {
    id: "flow-sync",
    name: "Flow Sync",
    label: "Engine Room",
    description:
      "Tune a PID controller to keep a factory tank steady, then schedule batch work through a live dependency graph across three challenges.",
    note: "Best on a computer or tablet.",
  },
  {
    id: "pitch-wreck",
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
