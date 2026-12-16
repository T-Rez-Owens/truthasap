import { FOREST_FRIENDS, findCreatureKind, type CreatureKind, type ForestFriend } from "./creatures";
import { drawCreature } from "./draw";
import { drawVisit } from "./forest-art";
import type { SaveData } from "./save";

const titles = { leafy: "A line of my own", odney: "The rainbow sub", danger: "The hungry door" };
const memories = {
  leafy: ["The high branch", "The creek run"],
  odney: ["Sunset first", "Meadow first", "Twilight first"],
  danger: ["Half for a friend", "The whole sub"],
};

function button(text: string, onClick: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = onClick;
  return b;
}

export function forestCards(journey: SaveData["journey"], guest: CreatureKind | undefined,
  residents: CreatureKind[], visit: (id: ForestFriend) => void) {
  const cards = document.createElement("section");
  cards.className = "forest-cards";
  for (const id of FOREST_FRIENDS) {
    const here = residents.find(r => r.id === id);
    const kind = here ?? findCreatureKind(id);
    const choice = journey.memories[id];
    const card = button("", () => visit(id));
    const art = document.createElement("canvas");
    art.width = 156;
    art.height = 122;
    drawCreature(art.getContext("2d")!, kind, 78, 107, 31, .3, { facing: 1, hop: 0, happy: choice !== undefined });
    const title = document.createElement("strong");
    title.textContent = kind.name;
    const note = document.createElement("small");
    note.textContent = !here ? guest?.id === id ? "On the way" : "On the trail"
      : choice === undefined ? "Say hello" : memories[id][choice]!;
    card.disabled = !here;
    card.setAttribute("aria-label", here ? "Talk to " + kind.name : kind.name + " · " + note.textContent);
    card.append(art, title, note);
    cards.append(card);
  }
  return cards;
}

const layers = ["Tomato & carrot", "Corn & lettuce", "Blueberry & plum"];

// Three actions per visit. The first choice becomes part of the next greeting.
function conversation(id: ForestFriend, steps: number[], j: SaveData["journey"]) {
  const first = steps[0];
  const old = j.memories[id];
  if (id === "leafy") {
    return [
      { line: old === undefined
        ? "Dude! Dad’s Leaf Arloo. He can surf this tree with his eyes shut. I want a line he’s never tried. You pick the first jump!"
        : old === 0 ? "Dad saw our high jump! Now he wants a lesson. Wanna show him?"
          : "Dude, Dad found my board marks on the creek. He’s still trying to skim like us. Another ride?",
        actions: ["Ride the high branch", "Skim the creek"] },
      { line: first === 0 ? "Whoa! I can see right into the nest. See that letter? I left it up here last time I wiped out."
        : "Cold toes! Hey, that’s my letter up there. Think we can catch that warm gust off the creek?",
        actions: ["Catch the updraft"] },
      { line: "It’s for Odney. I wrote ‘Come for a picnic’ and then I got kinda nervous. Will you sign it too?",
        actions: ["Sign it together"] },
      { line: "There it goes! Two names. That’s way easier than one. I’m naming this ride after us.", actions: [] },
    ][steps.length]!;
  }
  if (id === "odney") {
    const options = layers.filter((_, i) => !steps.includes(i));
    const letter = j.memories.leafy !== undefined ? "I got your letter! " : "";
    const last = layers[old ?? 0]!.toLowerCase();
    return { line: [
      old === undefined ? letter + "See the rainbow inside me? When the sun shines through, I can put the colors on bread. Which ones first?"
        : "Remember when we started with " + last + "? I can still taste that afternoon. Let’s make another!",
      "Hold the bread steady. I’m going to try letting just a little more sunlight through.",
      "One pair left. Can we make an extra long one? Danger always says one bite, but… you’ll see.",
      "You let me put all six colors in! Most people stop me at blueberry. Let’s save this one for Danger.",
    ][steps.length]!, actions: options };
  }
  return [
    { line: old === undefined
      ? (j.memories.odney !== undefined ? "Is that Odney’s sub?" : "I brought a rainbow sub!") + " I’m Danger. I make portals. That one’s my tummy’s idea. Can we feed it?"
      : old === 0 ? "You saved me half last time. Today I remembered to bring a plate for you too!"
        : "Last time the door ate the whole thing. I’ve been teaching it to take smaller bites.",
      actions: ["Split it with Danger", "Offer the whole sub"] },
    { line: first === 0 ? "You saved me half? Nobody ever waits to eat with a gnom gnom. Okay, door. Open wide!"
        : "Both hands on the bread! Last time it gulped the napkin, the basket and most of my hat.",
      actions: ["Slide it through"] },
    { line: "Hang on. Something’s shining between its teeth. Put your hand next to mine. On three!",
      actions: ["Reach in together"] },
    { line: "A wish star! I was going to wish for somebody to have lunch with. I guess you can keep it.", actions: [] },
  ][steps.length]!;
}

export function openForestVisit(root: HTMLElement, id: ForestFriend, kind: CreatureKind,
  journey: SaveData["journey"], finish: (choice: number) => string) {
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-journal forest-visit";
  dialog.setAttribute("aria-label", kind.name + " · " + titles[id]);
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  const heading = document.createElement("h2");
  heading.textContent = titles[id];
  const art = document.createElement("canvas");
  art.width = 1000;
  art.height = 440;
  art.setAttribute("aria-hidden", "true");
  const ctx = art.getContext("2d")!;
  const speaker = document.createElement("strong");
  const speech = document.createElement("p");
  speech.setAttribute("aria-live", "polite");
  const actions = document.createElement("div");
  actions.className = "choices";
  const leave = button("Back to garden", () => dialog.close());
  leave.className = "leave";
  dialog.append(heading, art, speaker, speech, actions, leave);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const steps: number[] = [];
  let started = 0;
  let frame = 0;
  function paint(now: number) {
    if (!dialog.open || !dialog.isConnected) return;
    drawVisit(ctx, kind, steps, reduce ? 0 : now / 1000, reduce ? 1 : Math.min(1, Math.max(0, (now - started) / 550)));
    if (!reduce) frame = requestAnimationFrame(paint);
  }
  function show() {
    const { line, actions: options } = conversation(id, steps, journey);
    speaker.textContent = kind.name + "  ·  " + (steps.length === 3 ? "Together" : (steps.length + 1) + " of 3");
    speech.textContent = line;
    actions.replaceChildren();
    for (const [index, text] of options.entries()) {
      actions.append(button(text, () => {
        steps.push(id === "odney" ? layers.indexOf(text) : index);
        started = performance.now();
        show();
        if (reduce) paint(started);
        (actions.querySelector("button") ?? leave).focus();
      }));
    }
    if (!options.length) {
      const reward = document.createElement("p");
      reward.className = "room";
      reward.textContent = finish(steps[0]!);
      actions.append(reward);
    }
  }
  dialog.onclose = () => { cancelAnimationFrame(frame); dialog.remove(); };
  root.append(dialog);
  show();
  dialog.showModal();
  paint(performance.now());
}
