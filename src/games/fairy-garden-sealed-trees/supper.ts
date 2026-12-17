import { findCreatureKind, type CreatureKind } from "./creatures";
import { drawCreature, ellipse, roundRect } from "./draw";
import { clearing } from "./forest-art";
import { garland, type WelcomeStyle } from "./picnic-art";
import type { SaveData } from "./save";
import { picnicStage } from "./neighbours";
import { RAINBOW_STOPS } from "./palette";

type Journey = SaveData["journey"];

export function picnicLines(j: Journey, guest: string, quiet: boolean) {
  if (!j.picnicGuest) return [
    ["Danger", "I flattened out the wrapper. There’s another line under the fold. ‘I come to the gate every day. Where do you sit if you don’t know anybody?’"],
    ["Odney", j.memories.odney === 2
      ? "Remember how you chose plum first? I thought you’d laugh. What if we put a sandwich out before they have to ask?"
      : "I know that bit of fence. I used to stand there and eat the purple off my bread before I came in."],
    ["Leafy", j.memories.leafy === 1
      ? "Dude, let’s mark a path up from the creek. They can follow the lights, or we can give them a finish line and I’ll ride in beside them."
      : "From the high branch all you can see is the tops of our heads. Let’s give them a trail. Little lights? Or a finish line we can cross together?"],
  ];
  const lights = j.welcomeStyle === "lanterns";
  return [
    [guest, lights ? "I followed those tiny lanterns. I counted every one so I wouldn’t turn around." : "I thought it was a race. Then the kid on the leaf stopped at the line and waited for me."],
    ["Danger", j.memories.danger === 0 ? "I still have my half. Odney wrapped it in a leaf. D’you want to share?" : "I kept your note. You can have the end piece with all the colors."],
    [guest, quiet ? "Thanks for letting it be quiet. I practiced saying ‘Can I sit here?’ all the way up the path." : "He really fell out of the tree carrying a picnic invitation? I thought I was the only one who got nervous."],
    ["Leafy", quiet ? "Slide over, dude. Let’s leave a little space next to us. Somebody else might be waiting at the gate." : "I’m up to twelve wipeouts. Thirteen if we count the sandwich. Same time tomorrow?"],
  ];
}

export function openSupper(root: HTMLElement, j: Journey, wear: (k: CreatureKind) => CreatureKind, save: () => void) {
  const stage = picnicStage(j);
  if (stage === "waiting" || stage === "visits") return;
  const guest = j.picnicGuest ? findCreatureKind(j.picnicGuest) : undefined;
  const friends = ["leafy","odney","danger"].map(id => wear(findCreatureKind(id)));
  if (guest) friends.push(wear(guest));
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-journal forest-visit";
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  const title = document.createElement("h2");
  title.textContent = guest ? "A place for " + guest.name : "The empty place";
  dialog.setAttribute("aria-label", title.textContent);
  const art = document.createElement("canvas");
  art.width = 1000; art.height = 440;
  const ctx = art.getContext("2d")!;
  const speaker = document.createElement("strong");
  const line = document.createElement("p");
  line.setAttribute("aria-live","polite");
  const choices = document.createElement("div");
  choices.className = "choices";
  const leave = document.createElement("button");
  leave.textContent = "Back to garden";
  leave.className = "leave";
  leave.onclick = () => dialog.close();
  let index = 0;
  let quiet = false;
  let frame = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function paint(now: number) {
    if (!dialog.open || !dialog.isConnected) return;
    const t = reduced ? 0 : now / 1000;
    ctx.save();
    ctx.scale(2,2);
    clearing(ctx, true, t);
    if (j.welcomeStyle) garland(ctx, 250, 30, 14.5, j.welcomeStyle, t);
    roundRect(ctx, 20, 153, 460, 62, 18);
    ctx.fillStyle = "#ffecce"; ctx.fill();
    ctx.fillStyle = "#f9748175";
    for (let i = 0; i < 14; i++) ctx.fillRect(32 + i * 32,154,16,60);
    for (let y = 163; y < 216; y += 26) ctx.fillRect(22,y,456,13);
    for (let i = 0; i < 4; i++) {
      const x = 79 + 113 * i;
      const kind = friends[i];
      const speaking = kind?.name === speaker.textContent;
      if (kind) drawCreature(ctx,kind,x,163 - (speaking ? 3 + 3 * Math.sin(t * 5) : 0),speaking ? 33 : 27,t,
        {facing:i < 2 ? 1 : -1,hop:0,happy:index >= 3});
      ellipse(ctx,x,189,37,10);
      ctx.fillStyle = "#fffdf4"; ctx.fill();
      if (i !== 3 || guest || index > 0) {
        RAINBOW_STOPS.forEach((color, n) => {
          roundRect(ctx,x-26,185-n*3,52,4,2);
          ctx.fillStyle = color; ctx.fill();
        });
        roundRect(ctx,x-25,163,50,9,5);
        ctx.fillStyle = "#ffc878"; ctx.fill();
      }
    }
    ctx.restore();
    if (!reduced) frame = requestAnimationFrame(paint);
  }

  function choice(text: string, style?: WelcomeStyle) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => {
      if (style) { j.welcomeStyle = style; save(); }
      if (guest && index === 1) quiet = choices.firstChild === b;
      index++;
      if (guest && index === 3 && !j.supperShared) { j.supperShared = true; save(); }
      show();
      if (reduced) paint(0);
      (choices.querySelector("button") ?? leave).focus();
    };
    choices.append(b);
  }

  function show() {
    choices.replaceChildren();
    if (!guest && j.welcomeStyle) {
      speaker.textContent = "Odney";
      line.textContent = (j.welcomeStyle === "flags" ? "The flags are up!" : "The lanterns are lit!") +
        " The next friend who moves in gets this plate. Let’s go see who’s waiting at the gate.";
      return;
    }
    const words = picnicLines(j,guest?.name ?? "",quiet)[index]!;
    speaker.textContent = words[0]!;
    line.textContent = words[1]!;
    if (!guest) {
      if (index === 0) choice("Pass the note to Odney");
      if (index === 1) choice("Set another plate");
      if (index === 2) { choice("Light paper lanterns", "lanterns"); choice("Hang racing flags", "flags"); }
    } else {
      if (index === 0) choice("Pull up a seat");
      if (index === 1) { choice("Sit quietly together"); choice("Tell Leafy’s story"); }
      if (index === 2) choice("Save a place for tomorrow");
    }
  }
  dialog.append(title,art,speaker,line,choices,leave);
  dialog.onclose = () => { cancelAnimationFrame(frame); dialog.remove(); };
  root.append(dialog);
  show();
  dialog.showModal();
  paint(performance.now());
}
