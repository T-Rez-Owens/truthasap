import { PORTS } from "./atlas";
import {
  BALLOON_POSTS, driverSpeed, gemFields, handWork, NO_BOOSTS, plant, plotAt,
  searchPath, travel, walkerCanEnter, type Boosts, type MachineKind, type Plot, type World, type WorldEvent,
} from "./world";

// Only friends on foot work here. Drivers and wired arms have already chosen
// their jobs for this tick. A gardener can do the missing work on the same
// visit, e.g. harvest, re-till and feed a seed before any machinery arrives.
export function stepTending(
  world: World, dt: number, room: number, events: WorldEvent[],
  boosts: Boosts = NO_BOOSTS, random: () => number = Math.random,
): number {
  if (!world.meadow) return room;
  const { basket } = world.meadow;
  // Let a full first boat dock even if the player hasn't used the gem pool.
  const reserve = PORTS[0]!.load;
  if (room > reserve) {
    const gems: number[] = [];
    for (let i = basket.length - 1; i >= 0 && room > reserve; i--) {
      const take = Math.min(basket[i]!, room - reserve);
      basket[i]! -= take;
      room -= take;
      for (let n = 0; n < take; n++) gems.push(i);
    }
    if (gems.length) events.push({ kind: "harvest", ...BALLOON_POSTS.emerald, gems });
  }

  const staffed = (kind: MachineKind, idle = false) => world.machines.some(m =>
    m.kind === kind && m.auto && m.driver > 0 && (!idle || !m.job || m.job.kind === "park"));
  const waitingTiller = staffed("tiller", true);
  const waitingSpreader = staffed("spreader", true);
  const reap = !staffed("harvester");
  const { covered } = gemFields(world);
  function canSow(plot: Plot) {
    return !(world.upgrades.seeders && covered.has(plot));
  }
  function available(plot: Plot | undefined): plot is Plot {
    if (!plot || (plot.fed && plot.stage === "growing")) return false;
    if (plot.stage === "ripe" && (!reap || covered.has(plot))) return false;
    if ((plot.stage === "tilled" || plot.stage === "growing") && !canSow(plot)) return false;
    return !world.machines.some(m => m.job?.tx === plot.x && m.job.ty === plot.y);
  }

  // Idle gardeners can share a single scan. A blocked harvest line on a full
  // island shouldn't trigger thousands of failed path searches during catch-up.
  let jobs: boolean | undefined;
  for (const friend of world.walkers) {
    if (friend.site || friend.home !== "emerald" || friend.id === world.rockCarrier) continue;
    friend.wait = Math.max(0, friend.wait - dt);
    if (friend.wait > 0) continue;
    friend.digging = false;
    const speed = Math.min(4, driverSpeed(friend.level) * boosts.emerald);
    if (!friend.path.length) {
      if (jobs === undefined) {
        jobs = false;
        for (const plot of world.plots.values()) {
          if (available(plot)) { jobs = true; break; }
        }
      }
      if (!jobs) {
        friend.wait = 1;
        continue;
      }
      const enter = (x: number, y: number) => walkerCanEnter(world, x, y);
      const open = (x: number, y: number) => {
        if (!available(plotAt(world, x, y))) return false;
        return !world.walkers.some(other => {
          if (other.home !== "emerald" || other === friend || other.id === world.rockCarrier) return false;
          const end = other.path.at(-1);
          return end?.x === x && end.y === y;
        });
      };
      // Pick the first harvest before chasing every new shoreline. Once the
      // garden is established, prefer nearby fruit to a long trip across town.
      const fruit = reap && searchPath(friend, enter, (x, y) =>
        plotAt(world, x, y)?.stage === "ripe" && open(x, y), world.plots.size < 12 ? 30 : 6);
      const route = fruit || searchPath(friend, enter, open);
      if (!route) {
        friend.wait = 1;
        continue;
      }
      friend.path = route.path;
    }
    if (travel(world, friend, 4.5 * speed, dt)) continue;
    const { x, y } = friend;
    // A player, machine or another gardener may have finished while we walked.
    const plot = plotAt(world, x, y);
    if (!available(plot)) continue;
    const work: WorldEvent[] = [];
    if (plot.stage === "ripe") {
      const harvest = handWork(world, x, y, Infinity, boosts, random);
      for (const event of harvest.events) {
        const gems = event.gems ?? [];
        for (const level of gems.splice(Math.max(0, room - reserve))) basket[level]!++;
        room -= gems.length;
        work.push(event);
      }
    }
    // Give a staffed machine first pick of the *next* stage. Spare gardeners
    // can still help on plots that remain unclaimed in subsequent ticks.
    if (plot.stage === "wild" && (!waitingTiller || !work.length)) {
      work.push(...handWork(world, x, y, room).events);
    }
    if (canSow(plot) && (!waitingSpreader || !work.length)) plant(plot, true, work);
    for (const event of work) events.push({ ...event, walker: friend.id });
    friend.digging = true;
    friend.wait = 1.25 / speed;
  }
  return room;
}
