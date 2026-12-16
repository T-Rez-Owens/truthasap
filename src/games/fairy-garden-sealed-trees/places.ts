import { BALLOON_POSTS, BUILDINGS, TOWN_SQUARES, type Pos } from "./world";
import type { LandmarkKey } from "./landmark-art";

export const LANDMARKS: Record<LandmarkKey, Pos> = {
  balloons: BALLOON_POSTS.mountain,
  portal: BALLOON_POSTS.emerald,
  claw: BALLOON_POSTS.muddy,
  ...TOWN_SQUARES,
};
export const PLACES = { ...BUILDINGS, ...LANDMARKS };
export type Place = keyof typeof PLACES;
export const PLACE_NAMES = Object.keys(PLACES) as Place[];
export const WAYPOINTS = Object.values(PLACES);
export const EXTRA_PLACES = Object.keys(LANDMARKS) as LandmarkKey[];

export type MapTab = "island" | "mud" | "workshop" | "machines" | "friends" | "music" | "terraform" | "games" | "forestry" | "farm" | "build" | "plans";
export type Visit = MapTab | "quarries" | "dig" | "shop" | "pool" | "planet" | "atlas" | "works" | "book" | "claw" | "defense" | "balloons" | "dwarf" | "peka" | "boat";
export interface Destination { action: Visit; place: Place; label: string; icon: string }

export function destinations(early: boolean, meadow: boolean, slip = false): Destination[] {
  const result: Destination[] = [];
  const add = (action: Visit, place: Place, label: string, icon = action) => result.push({ action, place, label, icon });
  if (meadow) add("mud", "shed", "Mud play");
  add("planet", "portal", "Planet");
  add("shop", "shop", "Shop");
  add("farm", "garage", "Emerald Valley");
  add("dig", "mine", "Dig in the mine");
  add("quarries", "mine", "Machine mining", "machines");
  add("peka", "mine", "Peka the Tinkerer", "friends");
  add("plans", "mine", "Build plans", "workshop");
  if (slip) add("boat", "mine", "Boat slip", "build");
  add("workshop", "workshop", early ? "Blueprints" : "Workshop");
  add("pool", "pit", "Gem pool");
  add("defense", "defense", "Scorch Bug Siege", "games");
  add("claw", "claw", "Costume Claw", "games");
  add("friends", "friends", "Friends");
  add("music", "music", "♫ Jukebox");
  add("balloons", "balloons", "Tie balloons", "book");
  add("terraform", "shed", "Terraform");
  if (!early) {
    add("machines", "garage", "Machines");
    add("dwarf", "workshop", "Build as dwarf", "build");
    add("build", "workshop", "Belts & roads");
    add("forestry", "shed", "Forestry");
    add("works", "pit", "Gem works");
  }
  add("games", "defense", "Area games");
  add("atlas", "portal", "World atlas");
  add("book", "friends", "Friend book");
  return result;
}
