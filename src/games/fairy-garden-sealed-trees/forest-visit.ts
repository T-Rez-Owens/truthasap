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
    note.textContent = !here ? guest?.id === id ? "Ready to move in" : "On the trail"
      : choice === undefined && !journey.visited[id] ? "Say hello" : "Ask for tips";
    if (choice !== undefined) card.title = "First memory · " + memories[id][choice]!;
    card.disabled = !here;
    card.setAttribute("aria-label", here ? "Talk to " + kind.name : kind.name + " · " + note.textContent);
    card.append(art, title, note);
    cards.append(card);
  }
  return cards;
}

const layers = ["Tomato & carrot", "Corn & lettuce", "Blueberry & plum"];

// The route, sandwich and invitation become callbacks in the group scene.
export function conversation(id: ForestFriend, steps: number[], j: SaveData["journey"]) {
  const first = steps[0];
  if (id === "leafy") {
    return [
      { line: "Dude, could you stand right there? You’re blocking the view from Dad’s tree. Leaf Arloo’s my dad. He’s also the guy who’s never, ever fallen off a leaf. Pick a run?",
        actions: ["Ride the high branch", "Skim the creek"] },
      { line: first === 0 ? "See that envelope up in the fork? I was delivering it to Odney when I fell. Everybody cheered. They thought I meant to do that."
        : "Whoa! Cold toes! See those little dents in the bank? I’ve tried this jump eleven times. That’s my letter stuck up there.",
        actions: ["Ride beside him", "Tell him about your worst fall"] },
      { line: steps[1] === 0 ? "You slowed down for me. Dad always says ‘See you at the top’ and then he’s… at the top. Can we put both our names on the picnic invitation?"
        : "You landed WHERE? Dude, I’m writing that on the back. Odney thinks you have to be good at something to come along. We should both sign it.",
        actions: ["Sign it together"] },
      { line: first === 0 ? "That was Dad whistling. I’m gonna tell him it was you who taught me the trick. You look back to see if your friend’s still there."
        : "Run twelve. Two wet heads. One dry letter. Dude, I think we just invented a doubles event.", actions: [] },
    ][steps.length]!;
  }
  if (id === "odney") {
    const options = layers.filter((_, i) => !steps.includes(i));
    const note = j.memories.leafy === 1 ? "Your letter smells like creek water." : j.memories.leafy === 0
      ? "I found a pine needle tucked in your letter." : "I’ve never made lunch for a whole garden.";
    return { line: [
      note + " Hold the bread up to the sun. See the colors shining through me? Which pair goes on first?",
      first === 2 ? "You picked plum first! At my old table they called it bruise jam. I used to scrape it off under my sleeve. What goes on top?"
        : "I keep the purple inside until everyone’s gone. The last time I put plum on a sandwich, somebody laughed. Do we dare?",
      steps.includes(2) ? "Leafy just asked for a second bite. A real one. Here, you add the last layer while I make him another."
        : "Just blueberry and plum left. Would you put them right on top, where everyone can see?",
      "Danger’s little door is whistling under the table. I know that whistle. Let’s take the long sandwich over before it eats the tablecloth.",
    ][steps.length]!, actions: options };
  }
  const flavor = j.memories.odney === 2 ? "Plum on the bottom! Odney used to hide that flavor." : "I can smell Odney’s rainbow bread.";
  return [
    { line: (j.memories.odney === undefined ? "I packed a rainbow sub." : flavor) + " I’m Danger. That’s my door. It’s been growling since lunch. Usually that means hungry.",
      actions: ["Split it with Danger", "Offer the whole sub"] },
    { line: first === 0 ? "Half for me? Could I put mine in my pocket for someone? Don’t look through yet. You’ll scare them."
        : "Wait! Somebody knocked back. There’s a little hand on the other side. Slide it in slowly so they can reach.",
      actions: ["Slide it through"] },
    { line: "There’s a light coming back. Oh. That’s a wish star wrapped in a scrap of paper. Help me catch it!",
      actions: ["Reach in together"] },
    { line: first === 0 ? "The paper says ‘Thank you for the half.’ I thought my door was hungry. It was trying to tell me someone was out there."
      : "They sent half the sandwich back. And look, they wrote on the wrapper. Can you get the others? I don’t want to read this alone.", actions: [] },
  ][steps.length]!;
}

export function openForestVisit(root: HTMLElement, id: ForestFriend, kind: CreatureKind,
  journey: SaveData["journey"], finish: (choice: number) => string, justMoved = false) {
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
  if (justMoved) {
    const welcome = document.createElement("p");
    welcome.className = "room";
    welcome.textContent = kind.name + " moved in! Your new neighbor wants to play.";
    dialog.append(welcome);
  }
  dialog.append(heading, art, speaker, speech, actions, leave);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const steps: number[] = [];
  let started = 0;
  let frame = 0;
  function paint(now: number) {
    if (!dialog.open || !dialog.isConnected) return;
    drawVisit(ctx, kind, steps, reduce ? 0 : now / 1000, reduce ? 1 : Math.min(1, Math.max(0, (now - started) / 550)), journey.memories.odney);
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
