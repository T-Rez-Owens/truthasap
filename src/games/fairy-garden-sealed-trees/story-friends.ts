// Sealed Trees' story friends beside Peka: Roku, Sesseo, the shadow monkeys
// and Danger. Each one arrives when the garden reaches a story beat, then
// grows a skill with every visit. Each level adds a line to their story, a
// real effect in the game and a tip that is true in this game.
//
// These are new public stories, written for this game.

export type PalId = "roku" | "sesseo" | "monkeys" | "danger";
export const PAL_IDS: readonly PalId[] = ["roku", "sesseo", "monkeys", "danger"];
export const PAL_MAX = 5;
// Seconds of play between visits that grow a friend's skill.
export const PAL_VISIT_SECONDS = 60;

export interface PalLevel {
  // What they say on the visit that reaches this level: the story so far.
  story: string;
  // What they do for you from this level on.
  gain: string;
  // Advice that is true in this game.
  tip: string;
}

export interface PalInfo {
  id: PalId;
  name: string;
  // Who they are, in a few words.
  kind: string;
  skill: string;
  // Where you find them, in words.
  where: string;
  // How they arrive, shown until they do.
  arrives: string;
  // What they say before you have met.
  hello: string;
  // The button that starts your first visit.
  meet: string;
  // Why the garden's progress matters to them.
  cares: string;
  levels: readonly PalLevel[];
}

export const PALS: Record<PalId, PalInfo> = {
  roku: {
    id: "roku",
    name: "Roku",
    kind: "Fire salamander of the deep tunnels",
    skill: "Ore warmer",
    where: "Beside the mine door",
    arrives: "Clear the first floor of the robot mine. The hum of your robot brings someone up from the deep tunnels.",
    hello: "Oh! The whole mountain is humming. Was that your robot? I'm Roku. My tail has kept these tunnels warm for a long, long time.",
    meet: "Say hello to Roku",
    cares: "Roku's sun gem went missing from the deep tunnels. Every floor you clear brings you closer to finding it.",
    levels: [
      {
        story: "It's nice to have company up here. Down deep it's only me and the echoes. I'll keep the tunnels bright while your robot digs.",
        gain: "Every mine floor you clear gives 1 extra sparkle.",
        tip: "A floor is cleared when every critter on it floats away in a balloon. Clear it and I add a sparkle.",
      },
      {
        story: "I used to keep a gem with a little piece of the sun inside. One morning my shelf was empty, and the tunnels have felt dimmer ever since.",
        gain: "Every third metal ore you dig gives an extra metal bit.",
        tip: "Peka's boat slip and her boat are built from metal, so keep a few bits in stock for her.",
      },
      {
        story: "I found little red pincer marks where my gem used to sit. Someone with claws carried it off, deeper than I can go.",
        gain: "Every mine floor you clear also gives 1 helium.",
        tip: "Helium plus metal plus a sparkle makes a balloon. Clear floors for spare helium and press balloons before you dive deeper.",
      },
      {
        story: "Peka says her boat needs metal coming in steadily. I'll warm the ore so it comes out of the rock twice as easy.",
        gain: "Metal you dig counts double toward the pace Peka needs for the boat.",
        tip: "Peka starts the boat once metal comes in at 3 a minute. With my help, a short dig gets you there.",
      },
      {
        story: "If you meet the red crab deep down, please don't chase him off. Maybe he thought my gem needed hiding. I only want to see it shine again.",
        gain: "Every mine floor you clear gives 3 sparkles in all.",
        tip: "The red crab waits on floor 3 of the mine. Catch him in a balloon and my gem comes home.",
      },
    ],
  },
  sesseo: {
    id: "sesseo",
    name: "Sesseo",
    kind: "Three snakes with one mind",
    skill: "Lookout",
    where: "At the boat slip",
    arrives: "Build a boat slip with Peka. A lookout comes to watch over the build.",
    hello: "Hello, hello and hello. That's one from each of us. We're Sesseo: three heads, one mind, and we never agree on lunch.",
    meet: "Greet Sesseo",
    cares: "Sesseo used to guard things that didn't need guarding. Now they'd rather watch over something good, like Peka's boat.",
    levels: [
      {
        story: "We've decided. The left head wanted to nap, but the other two outvoted it. We'll keep watch over Peka's boat.",
        gain: "At the boat slip, ask Sesseo for a hint: one silly part gets a ring around it.",
        tip: "Stuck on the boat? Press Ask Sesseo and we'll circle a silly part.",
      },
      {
        story: "The middle head saw a critter bump you in the mine. The right head said we should go along next time. So we will.",
        gain: "You start every mine floor with one extra heart.",
        tip: "With an extra heart you can take one more bump before the mine sends you back up.",
      },
      {
        story: "We like how you fix mistakes instead of hiding them. Every silly part you swap out, we polish into a sparkle.",
        gain: "Every silly part you spot on the boat gives a sparkle back.",
        tip: "Peka only goes back to building once you spot every silly part, so spot them quickly.",
      },
      {
        story: "Peka builds a little faster when she knows we're watching. We're watching very hard now. All six eyes.",
        gain: "Sesseo gives two hints for each boat section.",
        tip: "Small parts like the flag and the horn are the tricky ones. Save a hint for them.",
      },
      {
        story: "When newcomers come down the road, we wave all three heads. They hurry a little. Who wouldn't, with a welcome that big?",
        gain: "New neighbors move in 10 seconds sooner.",
        tip: "Say hello to your friends each day. Word travels, and newcomers arrive sooner.",
      },
    ],
  },
  monkeys: {
    id: "monkeys",
    name: "The shadow monkeys",
    kind: "Quiet visitors who love hide-and-seek",
    skill: "Seekers",
    where: "Hiding somewhere on the island. Look for glowing eyes.",
    arrives: "Tie a balloon to a town. Something small climbs down the string at moonrise.",
    hello: "Shh. You found us! We're the shadow monkeys. We climbed down your balloon string when the moon came up.",
    meet: "Found them!",
    cares: "Nobody plays with the shadow monkeys. A garden full of friends means more places to hide and more friends to find them.",
    levels: [
      {
        story: "Nobody here ever plays hide-and-seek with us. You found us on the first try! Count to sixty and we'll hide again.",
        gain: "Every time you find them, they give you a sparkle.",
        tip: "We hide by the mine, the towns and the balloon posts. Look for two glowing eyes.",
      },
      {
        story: "While we waited for you, we found a helium bubble stuck under a balloon post. We saved it for you.",
        gain: "Every time you find them, they also bring 1 helium.",
        tip: "We need about a minute to find a new hiding spot after you find us.",
      },
      {
        story: "We tell everyone in the shadows how kind your garden is. Quiet news travels fast. Your next neighbor is already packing.",
        gain: "Every time you find them, your next neighbor arrives 10 seconds sooner.",
        tip: "A newcomer needs one plot and one picnic seat, so make room before word gets out.",
      },
      {
        story: "We counted the stars over your island last night. Two of them fell into the grass. We think they're yours.",
        gain: "Every find now gives 2 sparkles.",
        tip: "Sparkles go into balloons and into Peka's boat. You can never have too many.",
      },
      {
        story: "We found a shortcut through the shadows into the mine. Now we bring something from it every time you find us.",
        gain: "Every find also brings a metal bit.",
        tip: "Find us every minute or so for a steady supply of sparkles, helium and metal.",
      },
    ],
  },
  danger: {
    id: "danger",
    name: "Danger",
    kind: "A small, hungry portal maker",
    skill: "Portal maker",
    where: "In Emerald Valley, beside a very hungry door",
    arrives: "Danger comes down the trail from the Sealed Forest once there's a plot and a picnic seat free.",
    hello: "The hungry door by Danger's plot gives a happy burp. \"That was the best sandwich my door ever ate. Can it help with chores now?\"",
    meet: "Ask Danger's hungry door to help",
    cares: "Nobody shares lunch with someone called Danger. You did, so Danger wants your garden to grow as big as it can.",
    levels: [
      {
        story: "My portals usually open wherever something smells good. Now I'll point one at Peka's blueprints instead.",
        gain: "Danger's portal sends 1 dirt from your stock to a blueprint every 8 seconds.",
        tip: "My portal uses dirt from your stock. Dig in the robot mine to get more dirt.",
      },
      {
        story: "I practiced all night. Portals open faster when I'm not hungry, and your picnic keeps me very full.",
        gain: "The portal hops every 5 seconds.",
        tip: "Lay a few blueprints at once. My portal and Peka work on different ones.",
      },
      {
        story: "Metal bits are heavy, but they fit through if I tilt them. I only dropped one on my foot.",
        gain: "The portal carries metal to blueprints too.",
        tip: "A boat slip needs metal as well as dirt. My portal can bring both now.",
      },
      {
        story: "My portals used to snatch picnics. Now they deliver dirt, which is a much better job.",
        gain: "The portal hops every 3 seconds.",
        tip: "The portal fills the blueprint closest to the mine first, then works outward.",
      },
      {
        story: "Two loads at a time! I'm the busiest portal maker anywhere. Thank you for not being scared of my name.",
        gain: "Each hop carries two loads.",
        tip: "Keep dirt in stock and my portal keeps building, even while you play somewhere else.",
      },
    ],
  },
};

// What a friend says once the gem is home, after the crab is caught.
export const ROKU_GEM_HOME =
  "My sun gem is home! The red crab says he only hid it to keep it safe. The tunnels feel warm all the way down again. Thank you.";

export interface PalState {
  met: boolean;
  visits: number;
  // Seconds until the next visit can grow their skill.
  wait: number;
  // For the shadow monkeys: which hiding spot they're in.
  spot: number;
}

export type Pals = Record<PalId, PalState> & {
  // Ore dug since Roku last turned one into an extra bit.
  ore: number;
  // Seconds until Danger's portal hops again.
  portal: number;
  // Whether land has been built from a blueprint yet.
  landBuilt: boolean;
};

export function newPals(): Pals {
  const one = (): PalState => ({ met: false, visits: 0, wait: 0, spot: 0 });
  return { roku: one(), sesseo: one(), monkeys: one(), danger: one(), ore: 0, portal: 0, landBuilt: false };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown, max: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;

export function readPals(raw: unknown): Pals {
  const pals = newPals();
  if (!isRecord(raw)) return pals;
  for (const id of PAL_IDS) {
    const item = raw[id];
    if (!isRecord(item) || item.met !== true) continue;
    pals[id] = {
      met: true,
      visits: Math.max(1, Math.floor(num(item.visits, PAL_MAX))),
      wait: num(item.wait, PAL_VISIT_SECONDS),
      spot: Math.floor(num(item.spot, 999)),
    };
  }
  pals.ore = Math.floor(num(raw.ore, 2));
  pals.portal = num(raw.portal, 60);
  pals.landBuilt = raw.landBuilt === true;
  return pals;
}

export function palLevel(pals: Pals, id: PalId): number {
  const pal = pals[id];
  return pal.met ? Math.min(PAL_MAX, pal.visits) : 0;
}

// What the garden has done, for deciding who has arrived.
export interface StoryFacts {
  deepest: number;
  slip: boolean;
  tied: number;
  // Neighbors who have ever moved in after the first three.
  newcomers: number;
  // Danger from the Sealed Forest lives in the garden.
  dangerHome: boolean;
}

export function palArrived(id: PalId, facts: StoryFacts, pals: Pals): boolean {
  if (pals[id].met) return true;
  switch (id) {
    case "roku": return facts.deepest >= 1;
    case "sesseo": return facts.slip;
    case "monkeys": return facts.tied >= 1;
    case "danger": return facts.dangerHome;
  }
}

export type PalTalk = { kind: "met" | "grew"; level: number } | { kind: "busy"; wait: number } | { kind: "max" } | { kind: "away" };

// A visit. The first meets them; later ones grow their skill once each
// PAL_VISIT_SECONDS of play.
export function visitPal(pals: Pals, id: PalId, facts: StoryFacts): PalTalk {
  const pal = pals[id];
  if (!palArrived(id, facts, pals)) return { kind: "away" };
  if (!pal.met) {
    pal.met = true;
    pal.visits = 1;
    pal.wait = PAL_VISIT_SECONDS;
    return { kind: "met", level: 1 };
  }
  if (pal.visits >= PAL_MAX) return { kind: "max" };
  if (pal.wait > 0) return { kind: "busy", wait: pal.wait };
  pal.visits += 1;
  pal.wait = PAL_VISIT_SECONDS;
  return { kind: "grew", level: palLevel(pals, id) };
}

export function stepPals(pals: Pals, dt: number): void {
  for (const id of PAL_IDS) {
    const pal = pals[id];
    if (pal.met) pal.wait = Math.max(0, pal.wait - dt);
  }
}

// ---------- Roku ----------

// Extra parts for clearing a mine floor.
export function rokuClearBonus(level: number): { sparkles: number; helium: number } {
  return { sparkles: level >= 5 ? 3 : level >= 1 ? 1 : 0, helium: level >= 3 ? 1 : 0 };
}

// Count one metal ore dug. Returns the extra metal bits Roku adds.
export function rokuOre(pals: Pals): number {
  if (palLevel(pals, "roku") < 2) return 0;
  pals.ore += 1;
  if (pals.ore < 3) return 0;
  pals.ore = 0;
  return 1;
}

// How much one dug metal bit counts toward the boat's metal pace.
export function rokuPace(level: number): number {
  return level >= 4 ? 2 : 1;
}

// ---------- Sesseo ----------

export function sesseoHints(level: number): number {
  return level >= 4 ? 2 : level >= 1 ? 1 : 0;
}

export function sesseoHearts(level: number): number {
  return level >= 2 ? 1 : 0;
}

export function sesseoSpotSparkle(level: number): number {
  return level >= 3 ? 1 : 0;
}

// Seconds a newcomer arrives sooner, from everyone's welcome.
export function welcomeSooner(pals: Pals): number {
  return palLevel(pals, "sesseo") >= 5 ? 10 : 0;
}

// ---------- the shadow monkeys ----------

export interface FindReward {
  sparkles: number;
  helium: number;
  metal: number;
  // Seconds sooner the next neighbor arrives.
  sooner: number;
}

export function monkeyReward(level: number): FindReward {
  return {
    sparkles: level >= 4 ? 2 : level >= 1 ? 1 : 0,
    helium: level >= 2 ? 1 : 0,
    metal: level >= 5 ? 1 : 0,
    sooner: level >= 3 ? 10 : 0,
  };
}

// The monkeys are out hiding, ready to be found.
export function monkeysHiding(pals: Pals, facts: StoryFacts): boolean {
  return palArrived("monkeys", facts, pals) && pals.monkeys.wait <= 0;
}

// Pick a new hiding spot, never the one they just used.
export function hideMonkeys(pals: Pals, spots: number, random: () => number = Math.random): void {
  if (spots <= 1) {
    pals.monkeys.spot = 0;
    return;
  }
  const next = Math.floor(random() * (spots - 1));
  pals.monkeys.spot = next >= pals.monkeys.spot % spots ? next + 1 : next;
}

// ---------- Danger ----------

export function portalSeconds(level: number): number {
  return level >= 4 ? 3 : level >= 2 ? 5 : 8;
}

export function portalLoads(level: number): number {
  return level >= 5 ? 2 : 1;
}

export function portalCarriesMetal(level: number): boolean {
  return level >= 3;
}

// Count down Danger's portal. Returns true when it is time to hop.
export function portalReady(pals: Pals, dt: number): boolean {
  const level = palLevel(pals, "danger");
  if (level < 1) return false;
  pals.portal -= dt;
  if (pals.portal > 0) return false;
  pals.portal = portalSeconds(level);
  return true;
}

// ---------- what to do next ----------

export interface GuideFacts extends StoryFacts {
  pekaMet: boolean;
  pekaLevel: number;
  pool: boolean;
  blueprints: number;
  boat: "idle" | "building" | "inspect" | "done";
  crabbyCaught: boolean;
  // A Sealed Forest friend who has moved in and is waiting for a first hello.
  forestHello?: { id: string; name: string };
  // Where the machines stand, so the card can lead to the first one.
  machines?: MachineFacts;
}

export interface MachineFacts {
  // Blue soil from Pine Key is still needed before printing.
  needBlue: boolean;
  grass: number;
  goal: number;
  grassReady: boolean;
  // The boat to Pine Key is being built or has sailed.
  boatUnderway: boolean;
  // Pip's next footprint, when one is showing on the map.
  // first is the Tumble Tiller's trail, which comes before everything else.
  footprint?: { name: string; step: number; total: number; first: boolean };
  // A whole design at the workshop that can be printed right now.
  printable?: { kind: string; name: string };
  // A whole design that waits only for metal, and the dirt the dwarfs have
  // to turn into metal.
  needMetal?: { name: string; metal: number; have: number };
  dirt: number;
  owned: number;
  chuteOn: boolean;
  trayGems: number;
}

export type StepAction = "peka" | "pool" | "room" | "dig" | "plans" | "balloons" | "boat" | "explore" | "forest"
  | "chute" | "spy" | "grass" | "pine" | "print" | PalId;

export interface Step {
  id: string;
  // Who is asking, by name.
  who: string;
  title: string;
  why: string;
  action: StepAction;
}

// The one next thing to do, so a player always knows where the story goes.
// A friend who has just arrived comes first: meeting them is quick and opens
// their help.
const FOREST_WHY: Record<string, string> = {
  leafy: "Leafy just moved in and wants to show you a line through the trees nobody has ridden yet.",
  odney: "Odney just moved in and is building a sandwich with every color of the rainbow in it.",
  danger: "Danger just moved in, and the little door beside their plot is rumbling with hunger.",
};

// The quickest road to machines that farm for you: Pip's footprints, a busy
// minute of grass, Blue soil from Pine Key, then the workshop printer. Steps
// that only need waiting are skipped so the story can carry on meanwhile.
export function machineStep(m: MachineFacts): Step | null {
  const footprints = (): Step | null => {
    if (!m.footprint) return null;
    const { name, step, total } = m.footprint;
    return { id: "spy", who: "Pip", title: `Tap Pip's blue footprints for the ${name} (${step} of ${total})`, action: "spy",
      why: "Each footprint is a piece of a machine drawing. A whole drawing goes to the workshop printer." };
  };
  if (m.footprint?.first) return footprints();
  if (m.needBlue && !m.grassReady) {
    return { id: "grass", who: "Peka", title: `Clip grass to reach ${m.goal} a minute (${m.grass} now)`, action: "grass",
      why: "Then a dwarf can sail to Pine Key for Blue soil, and the printer can make machines. A ripe plot you clip yourself gives one extra grass." };
  }
  if (m.needBlue && !m.boatUnderway) {
    return { id: "pine", who: "Peka", title: "Ask a dwarf to build the boat to Pine Key", action: "pine",
      why: "The first trip brings Blue soil home, and Blue soil starts the workshop printer." };
  }
  if (!m.needBlue && m.printable) {
    const { kind, name } = m.printable;
    return { id: "print-" + kind, who: "Peka", title: `Print the ${name} at the workshop`, action: "print",
      why: m.owned ? "Every machine keeps working while you play, so each one makes the garden grow faster." : "Your first machine works the garden by itself, even while you're busy elsewhere." };
  }
  if (m.footprint) return footprints();
  if (!m.needBlue && m.needMetal && m.dirt <= 0) {
    const { name, metal, have } = m.needMetal;
    return { id: "metal", who: "Peka", title: `Dig dirt in the mine for metal (${have} of ${metal} for the ${name})`, action: "dig",
      why: "The pewter dwarfs turn dirt and food into metal, and metal prints machines." };
  }
  return null;
}

export function nextStep(f: GuideFacts, pals: Pals): Step {
  if (!f.pekaMet) {
    return { id: "peka", who: "Peka", title: "Meet Peka by the mine door", action: "peka",
      why: "She carries dirt and metal to new land, and she dreams of building a boat." };
  }
  // A Sealed Forest friend who just moved in comes next. Their first visit is
  // short and pays a reward, and Danger's opens the portal story.
  if (f.forestHello) {
    const { id, name } = f.forestHello;
    return { id: "forest-" + id, who: name, title: `Say hello to ${name}`, action: "forest",
      why: FOREST_WHY[id] ?? `${name} just moved in and has been waiting to meet you.` };
  }
  for (const id of PAL_IDS) {
    if (pals[id].met || !palArrived(id, f, pals)) continue;
    const info = PALS[id];
    const title = id === "monkeys" ? "Find the shadow monkeys hiding on the island" : id === "danger" ? info.meet : `${info.meet} (${info.where.toLowerCase()})`;
    return { id, who: info.name, title, why: info.cares, action: id };
  }
  if (!f.pool) {
    return { id: "pool", who: "Peka", title: "Discover the gem pool", action: "pool",
      why: "Gems that touch in the pool merge into better ones, and gems pay for everything in the shop." };
  }
  const m = f.machines;
  if (m && !m.chuteOn && m.trayGems >= 3) {
    return { id: "chute", who: "Peka", title: "Turn on the gem chute, the funnel over the gem pool", action: "chute",
      why: "It pours new gems into the pool for you, so they merge while you do other things." };
  }
  if (f.newcomers < 1) {
    return { id: "room", who: "Peka", title: "Make room for a new neighbor", action: "room",
      why: "Friends move in for free when there's a grass plot and a picnic seat waiting for them." };
  }
  if (f.deepest < 1) {
    return { id: "mine", who: "Peka", title: "Clear the first floor of the robot mine", action: "dig",
      why: "Dirt, metal, helium and sparkles all come from the mine, and Peka needs them to build." };
  }
  const machine = m && f.deepest >= 1 ? machineStep(m) : null;
  if (machine) return machine;
  if (!pals.landBuilt && !f.slip) {
    return { id: "land", who: "Peka", title: f.blueprints ? "Keep dirt coming so Peka can fill your blueprint" : "Lay a land blueprint on Build plans", action: "plans",
      why: "New land grows the island, and Peka needs open shore for a boat slip." };
  }
  if (f.pekaLevel < 3) {
    return { id: "tinker", who: "Peka", title: `Visit Peka until she's a Tinkerer (★${f.pekaLevel} of 3)`, action: "peka",
      why: "Every visit teaches her more. At ★3 she can build a boat." };
  }
  if (!f.slip) {
    return { id: "slip", who: "Peka", title: "Lay out a boat slip on Build plans", action: "plans",
      why: "Peka needs a slip to build her boat on. It takes dirt and metal." };
  }
  if (f.tied < 1) {
    return { id: "balloon", who: "Peka", title: "Tie a critter balloon to a town", action: "balloons",
      why: "Catch critters in the mine, then tie their balloons to make a town stronger. Someone may climb down the string." };
  }
  if (f.boat !== "done") {
    return { id: "boat", who: "Peka", title: f.boat === "inspect" ? "Spot the silly parts on Peka's boat" : f.boat === "building" ? "Keep metal and sparkles coming for Peka's boat" : "Ask Peka to start the boat", action: "boat",
      why: "The boat is how everyone gets across the dark ocean to the next land." };
  }
  if (!f.crabbyCaught) {
    return { id: "crabby", who: pals.roku.met ? "Roku" : "Peka", title: "Catch Crabby Red Belly on floor 3 of the mine", action: "dig",
      why: pals.roku.met ? "Roku's sun gem went missing, and little red pincer marks lead deep into the mine." : "The red crab's spies are hiding in your towns. Catch him and they become real friends." };
  }
  const growing: { id: PalId | "peka"; name: string; level: number }[] = [
    { id: "peka" as const, name: "Peka", level: f.pekaLevel },
    ...PAL_IDS.filter((id) => pals[id].met).map((id) => ({ id, name: PALS[id].name, level: palLevel(pals, id) })),
  ].filter((item) => item.level < PAL_MAX).sort((a, b) => a.level - b.level);
  const low = growing[0];
  if (low) {
    const title = low.id === "monkeys" ? `Find the shadow monkeys again to grow their skill (★${low.level} of ${PAL_MAX})`
      : `Visit ${low.name} to grow their skill (★${low.level} of ${PAL_MAX})`;
    return { id: "grow", who: low.name, title, action: low.id,
      why: "Each visit adds to their story and gives them a new way to help." };
  }
  return { id: "done", who: "Everyone", title: "Every story so far is done! Keep growing the garden", action: "explore",
    why: "Your friends' skills keep working while you build, dig and explore." };
}
