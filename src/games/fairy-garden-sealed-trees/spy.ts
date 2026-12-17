import { machineDepth } from "./meadow";
import { DESIGNS, designFound, type Design, type Pos, type World } from "./world";

// Pip is a visiting spy. Recruiting one of Crabby's spies or releasing them
// from his service never determines whether a design can be completed.
// The route winds from the mine down past the garage and shed and back up.
// Keep the road crossing clear of doorways at every camera bearing.
const TRAIL = ([
  [4, 2], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [7, 5], [8, 5], [8, 6],
  [8, 7], [8, 8], [7, 8], [6, 8], [6, 9], [7, 9], [7, 10], [6, 10], [6, 11],
  [5, 11], [5, 10], [5, 9], [5, 8], [5, 7], [5, 6], [4, 6], [4, 5], [3, 5],
  [3, 4], [2, 4], [1, 4], [1, 5], [0, 5], [0, 6], [1, 6], [1, 5],
] as const).map(([x, y]) => ({ x, y }));

interface SpyClue extends Pos {
  design: Design;
  step: number;
  total: number;
  ahead: Pos;
  previous?: Pos;
}

function nextTrail(world: World) {
  let start = 0;
  for (const design of DESIGNS) {
    // The logger and tiller share one drawing on the printer.
    if (design.kind === "logger") continue;
    if (!designFound(world, design.kind)) return { design, start };
    start += design.pieces;
  }
  return null;
}

// Printer progress is the save record. The next tile is stable across reloads,
// a change of character, a mine rematch or a previously unlocked design.
export function spyClue(world: World, deepest: number): SpyClue | null {
  const next = nextTrail(world);
  if (!next || !Number.isFinite(deepest) || machineDepth(next.design.kind) > deepest) return null;
  const { design, start } = next;
  const count = world.pieces[design.kind];
  const index = (start + count) % TRAIL.length;
  return {
    ...TRAIL[index]!, design, step: count + 1, total: design.pieces,
    ahead: TRAIL[(index + 1) % TRAIL.length]!, previous: TRAIL[index - 1],
  };
}

export function spyHint(world: World, deepest: number): string {
  const clue = spyClue(world, deepest);
  if (clue) {
    const here = clue.x < 3 ? "the balloon post" : clue.y <= 4 ? "the mine" :
      clue.x >= 7 ? "the garage" : clue.y >= 8 ? "the shed" : "the workshop";
    return `${clue.design.name} · Tap Pip’s blue footprint ${clue.step}/${clue.total} near ${here}. Follow the bunny in blue sunglasses.`;
  }
  const next = nextTrail(world);
  if (!next) return "All spy trails complete. Every design is at the workshop!";
  const depth = machineDepth(next.design.kind);
  const raise = world.meadow && world.meadow.depth < depth ? "Raise Metal Mountain, then clear" : "Clear";
  return `${raise} mine depth ${depth} to reveal Pip’s blue footprints for the ${next.design.name}.`;
}

export function collectPrint(world: World, deepest: number, x: number, y: number) {
  const clue = spyClue(world, deepest);
  if (!clue || x !== clue.x || y !== clue.y) return null;
  const { design, step, total } = clue;
  world.pieces[design.kind] = step;
  const complete = step === total;
  const name = design.kind === "tiller" ? "Tumble Tiller and Pinecone Logging Truck" : design.name;
  const message = complete
    ? `${name} blueprint complete! ${world.meadow && !world.meadow.blue ? "Bring Blue home to start printing." : "Print at the workshop."}`
    : `${design.name} · ${step}/${total} footprints. Tap the next blue footprint behind Pip.`;
  return { complete, message };
}
