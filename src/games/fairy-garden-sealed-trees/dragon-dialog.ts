import { drawCreature } from "./draw";
import type { CreatureKind } from "./creatures";
import { buildingIssue, cargoName, dragonBuildings, type Cargo, type DragonGarden } from "./dragonling";

interface Actions {
  select: () => void;
  lift: (target: Cargo) => void;
  burn: (target: Cargo) => void;
}

// A list remains available for buildings hidden by trees or outside the camera.
// A second, explicit choice is required to burn anything.
export function openDragonMenu(root: HTMLElement, kind: CreatureKind, garden: DragonGarden, actions: Actions, picked?: Cargo) {
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-journal dragon-menu";
  dialog.setAttribute("aria-label", "Dragonling’s buildings");
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  dialog.onclose = () => dialog.remove();
  function text(tag: "h2" | "p" | "strong" | "small", value: string) {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  }
  function button(label: string, run: () => void) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.onclick = run;
    return el;
  }
  function done(run?: () => void) {
    dialog.close();
    dialog.remove();
    run?.();
  }
  const header = document.createElement("header");
  const canvas = document.createElement("canvas");
  canvas.width = 170;
  canvas.height = 170;
  drawCreature(canvas.getContext("2d")!,kind,85,144,37,0,{facing:1,happy:true,hop:0});
  const intro = document.createElement("div");
  const title = text("h2","Dragonling");
  const line = text("p","");
  intro.append(title,line);
  header.append(canvas,intro);
  const body = document.createElement("div");
  dialog.append(header,body);
  function confirmBurn(item: Cargo) {
    title.textContent = "Burn " + cargoName(item) + "?";
    line.textContent = "“One puff and it’s gone. Are you sure?”";
    const keep = button("Keep building", () => list());
    const burn = button("Burn to dirt", () => done(() => actions.burn(item)));
    burn.className = "dragon-fire";
    const details = item.kind === "slip"
      ? "This removes the slip. Its open ground becomes dirt. Existing crops and paths stay. You’ll need a new blueprint to replace it."
      : "The building will be gone and its tile will become dirt. Fly to still opens its services. Dragonling can rebuild it on open ground for free.";
    const choices = document.createElement("footer");
    choices.append(keep,burn);
    body.replaceChildren(text("p",details),choices);
    keep.focus();
  }
  function list() {
    title.textContent = "Dragonling";
    line.textContent = "“Want a new view from the window? I’ll carry the whole place. Or I can leave you a patch of dirt.”";
    const nav = document.createElement("footer");
    nav.append(button(picked ? "All buildings" : "Choose on map", () => {
      if (picked) { picked = undefined; list(); }
      else done(actions.select);
    }),button("Back", () => done()));
    body.replaceChildren(nav);
    for (const item of picked ? [picked] : dragonBuildings(garden)) {
      const row = document.createElement("section");
      const name = cargoName(item);
      row.setAttribute("aria-label",name);
      const info = document.createElement("div");
      info.append(text("strong",name), text("small",item.site ? "Tile " + (item.site.x + 1) + ", " + (item.site.y + 1) : "Cleared · Free to rebuild"));
      row.append(info);
      const issue = buildingIssue(garden,item);
      const noBurn = buildingIssue(garden,item,true);
      if (!issue) row.append(button(item.site ? "Pick up" : "Rebuild", () => done(() => actions.lift(item))));
      if (item.site && !noBurn) {
        const burn = button("Burn…", () => confirmBurn(item));
        burn.className = "dragon-ember";
        row.append(burn);
      }
      const warning = issue ?? (item.site && noBurn);
      if (warning) row.append(text("small",warning));
      body.append(row);
    }
  }
  list();
  root.append(dialog);
  dialog.showModal();
}
