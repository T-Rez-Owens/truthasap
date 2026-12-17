import { describe, expect, it } from "vitest";
import { placeBelt } from "./belts";
import { buildingIssue, canSetDown, cargoTiles, changeBuilding, dragonBuildings, type Cargo, type DragonGarden } from "./dragonling";
import { GLOBE_TILES } from "./globe";
import { loadWorld, newSave, parseSave, saveWorld } from "./save";
import { BUILDINGS, buildingSite, heightAt, protectedTile, structureAt, terrainAt, type Building } from "./world";

function town(): DragonGarden {
  const save = newSave();
  return {world: loadWorld(save.world), slice: save.slice, expansion: save.expansion, dragon: true};
}

const item = (garden: DragonGarden, kind: Cargo["kind"]) => dragonBuildings(garden).find(c => c.kind === kind)!;
const spot = (garden: DragonGarden, cargo: Cargo) => {
  const {x,y} = GLOBE_TILES.find(p => canSetDown(garden, cargo, p))!;
  return {x,y};
};

describe("Dragonling", () => {
  it.each(Object.keys(BUILDINGS) as Building[])("can return %s to play after a burn and reload", kind => {
    const g = town();
    const building = item(g,kind);
    const home = building.site!;
    const next = spot(g,building);
    expect(buildingSite(g.world,kind)).toEqual(home); // a carry preview has no side effects
    expect(changeBuilding(g,building,next)).toBeNull();
    expect(terrainAt(g.world,home.x,home.y)).toBe("dirt");
    expect(changeBuilding(g,building,null)).toMatch(/changed/);
    expect(structureAt(g.world,next.x,next.y)).toBe(kind);
    expect(changeBuilding(g,item(g,kind),null)).toBeNull();
    const save = newSave();
    save.world = saveWorld(g.world);
    g.world = loadWorld(parseSave(JSON.stringify(save)).world);
    expect(item(g,kind).site).toBeNull();
    expect(protectedTile(next.x,next.y,g.world)).toBe(false);
    expect(terrainAt(g.world,next.x,next.y)).toBe("dirt");
    expect(heightAt(g.world,next.x,next.y)).toBe(0);
    const rebuild = item(g,kind);
    const where = spot(g,rebuild);
    expect(changeBuilding(g,rebuild,where)).toBeNull();
    expect(buildingSite(g.world,kind)).toEqual(where);
  });

  it("checks residence, island, destinations and new plans again before making changes", () => {
    const g = town();
    const shop = item(g,"shop");
    const next = spot(g,shop);
    g.dragon = false;
    expect(changeBuilding(g,shop,null)).toMatch(/live here/);
    g.dragon = true;
    expect(changeBuilding(g,{...shop,island:2},null)).toMatch(/island/);
    expect(changeBuilding(g,shop,BUILDINGS.mine)).toMatch(/busy/);
    g.expansion.plan.push({...next, terrain: "grass"});
    expect(changeBuilding(g,shop,next)).toMatch(/busy/);
    expect(item(g,"shop")).toEqual(shop);
  });

  it("protects gem deliveries even after a spot has been picked", () => {
    const g = town();
    const pit = item(g,"pit");
    expect(changeBuilding(g,pit,{x:8,y:8})).toBeNull();
    const cargo = item(g,"pit");
    const next = spot(g,cargo);
    expect(placeBelt(g.world,"gem",8,7)).toBeNull();
    expect(changeBuilding(g,cargo,next)).toMatch(/gem belts/);
    expect(changeBuilding(g,cargo,null)).toMatch(/gem belts/);
    expect(item(g,"pit")).toEqual(cargo);
  });

  it("moves Peka’s boat with its slip and protects the last slip until boatbuilding finishes", () => {
    const g = town();
    const temp: Cargo = {id:42, kind:"slip", island:-1, site:{x:0,y:0}};
    const origin = spot(g,temp);
    g.slice.buildings.push({...origin,kind:"slip",id:42});
    const slip = item(g,"slip");
    const next = spot(g,slip);
    g.slice.boat.phase = "building";
    g.slice.boat.progress = .75;
    expect(buildingIssue(g,slip,true)).toMatch(/Peka/);
    expect(changeBuilding(g,slip,next)).toBeNull();
    expect(g.slice.boat.progress).toBe(.75);
    expect(g.slice.buildings).toEqual([{...next,id:42,kind:"slip"}]);
    g.slice.boat.phase = "inspect";
    expect(changeBuilding(g,item(g,"slip"),null)).toMatch(/Peka/);
    g.slice.boat.phase = "done";
    expect(changeBuilding(g,item(g,"slip"),null)).toBeNull();
    expect(g.slice.buildings).toHaveLength(0);
    for (const {x,y} of [...cargoTiles(slip,origin),...cargoTiles(slip,next)]) {
      expect(terrainAt(g.world,x,y)).toBe("dirt");
    }
  });
});
