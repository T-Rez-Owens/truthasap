/**
 * Voice clips for each car (see audio/SOUNDS.md): an engine
 * loop and a one-shot power call. Vite turns each import into a file URL.
 * The single-file build swaps this module for one with the clips inlined.
 */
import fleaEngine from "./audio/flea-engine.ogg?url";
import fleaPower from "./audio/flea-power.ogg?url";
import ladybugEngine from "./audio/ladybug-engine.ogg?url";
import ladybugPower from "./audio/ladybug-power.ogg?url";
import bananaEngine from "./audio/banana-engine.ogg?url";
import bananaPower from "./audio/banana-power.ogg?url";
import slugEngine from "./audio/slug-engine.ogg?url";
import slugPower from "./audio/slug-power.ogg?url";
import hippoEngine from "./audio/hippo-engine.ogg?url";
import hippoPower from "./audio/hippo-power.ogg?url";
import fairyEngine from "./audio/fairy-engine.ogg?url";
import fairyPower from "./audio/fairy-power.ogg?url";
import monsterEngine from "./audio/monster-engine.ogg?url";
import monsterPower from "./audio/monster-power.ogg?url";
import trexEngine from "./audio/trex-engine.ogg?url";
import trexPower from "./audio/trex-power.ogg?url";
import dragonEngine from "./audio/dragon-engine.ogg?url";
import dragonPower from "./audio/dragon-power.ogg?url";

export const CLIP_URLS: Record<string, { engine: string; power: string }> = {
  flea: { engine: fleaEngine, power: fleaPower },
  ladybug: { engine: ladybugEngine, power: ladybugPower },
  banana: { engine: bananaEngine, power: bananaPower },
  slug: { engine: slugEngine, power: slugPower },
  hippo: { engine: hippoEngine, power: hippoPower },
  fairy: { engine: fairyEngine, power: fairyPower },
  monster: { engine: monsterEngine, power: monsterPower },
  trex: { engine: trexEngine, power: trexPower },
  dragon: { engine: dragonEngine, power: dragonPower },
};
