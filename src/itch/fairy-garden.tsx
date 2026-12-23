// Entry for the Fairy Garden itch.io upload. It imports only this game, so
// the zip holds no other game's code.
import { FairyGardenGame } from "../games/fairy-garden/FairyGardenGame";
import { mountItchPage } from "./ItchPage";

mountItchPage("fairy-garden", FairyGardenGame);
