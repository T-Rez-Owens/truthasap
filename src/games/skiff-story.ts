export type Sail = "Ember" | "Skylark";
export interface Build {
  stage: "invite" | "fasten" | "mast" | "sail" | "trust" | "launch" | "afloat";
  rivets: number;
  promise?: "listen" | "share";
  sail?: Sail;
}
export const start: Build = { stage: "invite", rivets: 0 };
export const holes = [292, 466, 379] as const;

export function choices(b: Build, peka: boolean) {
  const tinker = "Tinker Dwarf";
  const say = (who: string, line: string, ...actions: [string, Partial<Build>][]) =>
    ({ who, line, actions: actions.map(([label, patch]) => ({ label, next: { ...b, ...patch } })) });
  const listen = b.promise === "listen";
  switch (b.stage) {
    case "invite":
      return say(tinker, "I’ve kept these boards under my bed since my first boat sank. I’d like to try again. Will you stay, even if our little skiff leaks?",
        ["Tell me what happened.", { promise: "listen", stage: "fasten" }],
        ["I’ll bring a bucket. I’m staying.", { promise: "share", stage: "fasten" }]);
    case "fasten": {
      const lines = [
        (listen ? "I rushed the bow to win a race. The lake came in through one tiny gap." : "Ha! A bucket and a friend. That’s two things I didn’t have last time.") + " I’ll brace the stern. Tap the gold ring to set the first rivet.",
        "Good fit! I’ll bend the plank around the bow. Hold it with the second rivet.",
        "Feel that little wobble in the middle? I’ll squeeze the boards together. You pin them.",
      ];
      return say(tinker, lines[b.rivets]!, ["Set rivet " + (b.rivets + 1) + " of 3",
        { rivets: b.rivets + 1, stage: b.rivets === 2 ? "mast" : "fasten" }]);
    }
    case "mast":
      return say(peka ? "Peka" : tinker, peka
        ? "I sealed the seams with beeswax. Our big boat will need this skiff to carry us ashore! Tinker, grab the rope. Can you lift the mast?"
        : "No wobble. I’ve rubbed beeswax into every seam. I’ll steady the rope while you lift the mast.",
        ["Raise the mast", { stage: "sail" }]);
    case "sail":
      return say(tinker, "I saved two scraps from my old sail. The red one kept me warm on the walk home. The blue one still smells of rain. Which one shall we stitch up?",
        ["Ember · red sun", { sail: "Ember", stage: "trust" }],
        ["Skylark · blue star", { sail: "Skylark", stage: "trust" }]);
    case "trust":
      return say(tinker, b.sail === "Ember"
        ? "Ember. Just like the fire my sister lit that night. I’ve never told anyone how scared I was to go back out."
        : "Skylark. My sister found me by following the blue cloth through the rain. What if she has to come looking for me again?",
        [listen ? "This time, we’ll go together." : "I’ve got the bucket. You’ve got me.", { stage: "launch" }]);
    case "launch":
      return say(tinker, "Then take the bow. I’ll push from here and climb in beside you. One… two…",
        ["Three! Launch " + b.sail, { stage: "afloat" }]);
    case "afloat":
      return say(tinker, "Dry boots! " + (listen ? "Thanks for listening, even to the part I was ashamed of." : "We can keep berries in that bucket instead.")
        + (peka ? " Peka, we’ll ferry you out to the big boat!" : " Next time I build something, I’m saving you a spot beside me."));
  }
}
