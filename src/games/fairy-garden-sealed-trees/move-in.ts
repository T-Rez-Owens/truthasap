import { drawCreature } from "./draw";
import type { MoveInPlan } from "./neighbours";
import { REGION_NAMES } from "./palette";

type CardOptions = {
  seconds: number;
  journal: boolean;
  away: boolean;
  canExpand: boolean;
  onAction: () => void;
};

function row(tag: "strong" | "span" | "p", text: string, css = "") {
  const item = document.createElement(tag);
  item.className = css;
  item.textContent = text;
  return item;
}

// Use the same guest, requirements and action on the map and in Story.
// Totals show why unused seats alone cannot feed another resident.
export function moveInCard(plan: MoveInPlan, options: CardOptions) {
  const { visitor, seats, plots, count, action } = plan;
  const { seconds, journal, away, canExpand } = options;
  const box = document.createElement("section");
  box.className = "move-in";
  box.setAttribute("aria-label", "Moving in");
  const photo = document.createElement("canvas");
  photo.width = 156;
  photo.height = 156;
  photo.setAttribute("aria-hidden", "true");
  if (visitor) {
    drawCreature(photo.getContext("2d")!, visitor, 76, 128, 36, .25, { facing: 1, hop: 0, happy: false });
    box.append(photo);
  }
  const info = document.createElement("div");
  const ready = action === "welcome";
  const title = visitor ? visitor.name + (ready ? " can move in" : " needs room") : "All towns are full";
  info.append(row("strong", title));
  const free = (n: number, label: string) => n > count ? "✓ " + label : label + " needed";
  if (visitor) info.append(row("span", free(seats, "Seat") + " · " + free(plots, "Plot"), "checks"));
  else info.append(row("span", canExpand ? "Win an Area game" : "Merge matching friends"));
  if (ready && !journal && !away) info.append(row("span", autoText(seconds), "auto-time"));
  const button = document.createElement("button");
  button.type = "button";
  button.className = "move-action";
  button.textContent = away ? "Go home" : ready ? "Welcome " + visitor!.name : action === "blanket" ? "Lay a blanket"
    : action === "field" ? "Dig a plot" : canExpand ? "Area games" : "Friends";
  button.onclick = options.onAction;
  box.append(info, button);
  if (journal) {
    const counts = row("p", count + " residents  ·  " + seats + " seats  ·  " + plots + " plots", "room");
    const instructions = away ? "Return to Garden Isle to welcome friends and make room."
      : !visitor ? canExpand ? "A first win in each Area game adds two places to every town." : "Merge two matching friends in the same town to open a place."
      : ready ? "Welcome " + visitor.name + " to " + REGION_NAMES[visitor.home] + " for free now, or close Story. "
        + (seconds ? "They’ll move in on their own after " + seconds + "s on Garden Isle." : "They’ll come straight in.")
      : action === "blanket" ? "Lay a blanket on the gold star for six seats." + (plots <= count ? " Then dig a grass plot." : " You already have a free plot.")
      : "Dig a grass plot on the gold star. You already have a seat for " + visitor.name + ".";
    box.append(counts, row("p", instructions, "move-help"));
  }
  return box;
}

export function autoText(seconds: number) {
  return seconds > 0 ? "Or automatically in " + seconds + "s" : "Arriving now";
}
