import { growthReserve, regionIndex } from "./geography";
import { shore } from "./meadow";
import { canPlaceBlanket, canClearPicnic, placeBlanket } from "./picnic";
import { addBlueprint, blueprintAt, buildingAt, canPlan, canReach, type SliceState } from "./slice";
import { handWork, heightAt, indexOfTile, setLand, terrainAt, type Pos, type World } from "./world";

export const handTools = {
  blanket: { label: "Place blanket", action: "Lay here", hint: "Pink dirt fits a blanket for six. Pick a tile or lay it on the gold star." },
  field: { label: "Make a grass plot", action: "Dig here", hint: "Dig a plot on green ground. Each plot feeds one friend. The star marks a good spot." },
  dirt: { label: "Clear grass", action: "Clip here", hint: "Clip highlighted grass for two food. The bare dirt can hold a picnic blanket." },
  shore: { label: "Extend shore", action: "Plan here", hint: "Pick blue shoreline. Talk to Peka and dig two dirt in the robot mine so she can build it." },
};

export type GardenTool = keyof typeof handTools;

// Map preview, suggested sites and the final tap use the same occupancy rules.
export function gardenSite(world: World, slice: SliceState, tool: GardenTool, p: Pos) {
  const { x, y } = p;
  if (regionIndex(x, y) !== world.activeIsland || growthReserve(x, y)) return false;
  if (tool === "shore") return shore(world, p) && canPlan(slice, world, "land", x, y) === "ok";
  if (blueprintAt(slice, x, y) || buildingAt(slice, x, y)) return false;
  if (tool === "blanket") return canPlaceBlanket(world, x, y);
  return (tool === "field" && canPlaceBlanket(world, x, y)) || canClearPicnic(world, x, y);
}

function nearMine(world: World, p: Pos) {
  return canReach(world, { x: p.x, y: p.y, id: 0, kind: "land", dirt: 0, metal: 0 });
}

export function gardenSuggestions(world: World, slice: SliceState, tool: GardenTool, tiles: readonly Pos[], center: Pos) {
  const score = (p: Pos) => Math.hypot(p.x - center.x, p.y - center.y) +
    (tool === "field" && terrainAt(world, p.x, p.y) === "dirt" ? 5 : 0);
  return tiles.filter(p => gardenSite(world, slice, tool, p) && (tool !== "shore" || nearMine(world, p)))
    .sort((a, b) => score(a) - score(b) || indexOfTile(a.x, a.y) - indexOfTile(b.x, b.y));
}

export function prepareGarden(world: World, slice: SliceState, tool: GardenTool, p: Pos): string | null {
  const { x, y } = p;
  if (!gardenSite(world, slice, tool, p)) return "That spot is busy or reserved. Pick a highlighted tile or try Next spot.";
  if (tool === "shore") {
    if (!nearMine(world, p)) return "Peka needs a path from the mine. Choose the star or try Next spot.";
    return addBlueprint(slice, world, "land", x, y) ? null : "This shore is already spoken for.";
  }
  if (tool === "blanket") return placeBlanket(world, p);
  if (terrainAt(world, x, y) === "grass") handWork(world, x, y, 0);
  if (tool === "field") {
    setLand(world, { x, y, terrain: "field", height: heightAt(world, x, y) ? 1 : 0 });
    handWork(world, x, y, 0);
    handWork(world, x, y, 0);
  }
  return null;
}
