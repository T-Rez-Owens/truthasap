import type { ComponentType } from "react";

import type { GameEntry } from "../games/catalog";

/**
 * How each game's code is fetched. Every loader is a separate dynamic
 * import, so a game's page downloads only that game.
 */
export const gameLoaders: Record<GameEntry["id"], () => Promise<ComponentType>> = {
  "fairy-garden": () =>
    import("../games/fairy-garden/FairyGardenGame").then((m) => m.FairyGardenGame),
  "fairy-garden-automation": () =>
    import("../games/fairy-garden-sealed-trees/FairyGardenSealedTreesGame").then(
      (m) => m.FairyGardenSealedTreesGame,
    ),
  engines: () => import("../games/engines/EnginesGame").then((m) => m.EnginesGame),
  "flow-sync": () =>
    import("../games/flow-sync/FlowSyncGame").then((m) => m.FlowSyncGame),
  "pitch-wreck": () =>
    import("../games/pitch-wreck/PitchWreckGame").then((m) => m.PitchWreckGame),
};
