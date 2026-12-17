import { expect, it } from "vitest";
import { beltPath, placeBelt } from "./belts";
import { findCreatureKind } from "./creatures";
import { gardenTip, suggestedTopic, type AdviceState } from "./friend-advice";
import { gardenSuggestions, prepareGarden } from "./garden-tools";
import { mudCost, PEACH_GOAL, recordPeaches } from "./meadow";
import { ArrivalClock, moveInPlan, picnicStage, readJourney } from "./neighbours";
import { loadWorld, newSave, parseSave } from "./save";
import { talkToFriend } from "./slice";
import { picnicLines } from "./supper";
import { COLS, makeMachine, ROWS, tileAtIndex } from "./world";

function garden(): AdviceState {
  const save = newSave();
  const kinds = save.residents.map(r => findCreatureKind(r.kind));
  return {save, world:loadWorld(save.world), slice:save.slice, kinds, dwarfs:1};
}

it("keeps the next name but rejects stale welcomes and missing seats or plots", () => {
  const s = garden(), {save, world, kinds} = s;
  const plan = () => moveInPlan(save,world,kinds);
  const clock = new ArrivalClock();
  const welcome = (kind = plan().visitor!) => clock.invite(save.journey,kind,plan());
  expect(plan()).toMatchObject({action:"welcome",count:3,seats:6,plots:6});
  const first = welcome()!;
  expect(first.id).toBe("leafy");
  kinds.push(first);
  expect(welcome(first)).toBeUndefined();
  kinds.push(welcome()!);
  kinds.push(welcome()!);
  const guest = plan().visitor!;
  expect(plan().action).toBe("blanket");
  expect(welcome()).toBeUndefined();
  const friendship = () => gardenTip(s,"Friendship","odney");
  expect(friendship().line).toContain("Lay a blanket");
  const tiles = Array.from({length:COLS*ROWS}, (_,i) => tileAtIndex(i));
  for (const tool of ["blanket", "field"] as const) {
    const place = gardenSuggestions(world,s.slice,tool,tiles,{x:8,y:2})[0]!;
    expect(prepareGarden(world,s.slice,tool,place)).toBeNull();
    if (tool === "blanket") {
      expect(plan().action).toBe("field");
      expect(welcome()).toBeUndefined();
      expect(friendship().line).toContain("dig one grass plot");
    }
  }
  expect(plan().visitor).toBe(guest);
  expect(welcome()).toBe(guest);
});

it("a returning player keeps choices, per-friend topics and the real next arrival", () => {
  const s = garden(), {save} = s;
  const j = save.journey = readJourney({memories:{leafy:1,odney:2,danger:0},wait:0});
  expect(picnicStage(j)).toBe("plan");
  expect(picnicLines(j,"",false)[1]![1]).toContain("plum first");
  j.welcomeStyle = "flags";
  const clock = new ArrivalClock();
  expect(clock.step(j,1,()=>undefined)).toBeUndefined();
  expect(picnicStage(j)).toBe("waiting");
  clock.step(j,1,()=>findCreatureKind("duckling"));
  expect(picnicStage(j)).toBe("supper");
  clock.step(j,45,()=>findCreatureKind("bunny"));
  expect(j.picnicGuest).toBe("duckling");
  expect(picnicLines(j,"Duckling",true)[2]![1]).toContain("quiet");
  expect(picnicLines(j,"Duckling",false)[2]![1]).not.toContain("quiet");
  expect(suggestedTopic("leafy",s)).toBe("Explore");
  j.lastTip.leafy = "Explore";
  j.supperShared = true;
  s.save = parseSave(JSON.stringify(save));
  expect(picnicStage(s.save.journey)).toBe("done");
  expect(suggestedTopic("leafy",s)).toBe("Machines");
  expect(suggestedTopic("odney",s)).toBe("Friendship");
  expect(readJourney({welcomeStyle:"flags",picnicGuest:"duckling",supperShared:true}).picnicGuest).toBeUndefined();
});

it("uses actual visit cooldowns even when the blanket is full", () => {
  const s = garden();
  talkToFriend(s.slice);
  s.kinds.push(...s.kinds);
  const ask = () => gardenTip(s,"Friendship","peka");
  expect(ask().stat).toContain("★1");
  expect(ask().line).toContain("60s");
  s.slice.friend.wait = 0;
  expect(ask().line).toContain("now");
  talkToFriend(s.slice);
  expect(ask().stat).toContain("★2");
  expect(ask().line).toContain("★3");
});

it("quotes the strongest available balloon, then the new slowest town without using up inventory", () => {
  const s = garden();
  const ask = () => gardenTip(s,"Speed","bunny");
  expect(ask().target).toBe("dig");
  s.save.basket.push({kind:"grumpling",level:1},{kind:"snorble",level:3});
  const before = ask();
  expect(before.line).toContain("★3");
  expect(before.line).toContain("×1.30");
  expect(s.save.basket[0]?.level).toBe(1);
  s.save.tied.mountain.push(s.save.basket.pop()!);
  expect(ask().stat).not.toBe(before.stat);
  expect(ask().line).toContain("×1.10");
});

it("uses real belt levels, stock and costs to recommend a speed upgrade", () => {
  const s = garden(), {world,save} = s;
  world.meadow!.blue = true;
  const site = Array.from({length:COLS*ROWS}, (_,i) => tileAtIndex(i)).find(p => beltPath(world,"gem",p.x,p.y))!;
  expect(placeBelt(world,"gem",site.x,site.y)).toBeNull();
  save.metal = 8;
  world.wood = 3;
  world.plans = 2;
  const ask = () => gardenTip(s,"Speed","tinker");
  expect(ask().stat).toContain("3 tiles/s");
  expect(ask().line).toContain("6 tiles/s");
  expect(ask().line).toContain("2 metal, 1 plan");
  world.plans++;
  save.metal += 2;
  expect(ask().line).toContain("enough");
  world.upgrades.belts = 2;
  expect(ask().target).not.toBe("upgrades");
});

it("changes the exploration goal after the real rolling harvest milestone", () => {
  const s = garden();
  const ask = () => gardenTip(s,"Explore","leafy");
  recordPeaches(s.world.meadow!,25);
  expect(ask().stat).toContain("25/" + PEACH_GOAL);
  expect(ask().line).toContain((PEACH_GOAL - 25) + " more");
  recordPeaches(s.world.meadow!,PEACH_GOAL - 25);
  expect(ask()).toMatchObject({target:"island-route",island:0});
});

it("tracks Pip, then diagnoses the first unstaffed machine in driver order", () => {
  const s = garden();
  const ask = () => gardenTip(s,"Machines","tinker");
  expect(ask().line).toContain("depth 1");
  s.save.deepest = 1;
  expect(ask().line).toContain("1/3");
  const a = makeMachine(s.world,"tiller",1,1);
  const b = makeMachine(s.world,"truck",2,2);
  expect(ask().line).toContain("#" + b.id + " has no driver");
  a.auto = false;
  expect(ask().line).toContain("#" + a.id + " is manual");
  b.auto = false;
  expect(ask().line).toContain("spare driver");
});

it("does not send the player digging for materials already in stock, carried or delivered", () => {
  const s = garden(), {world,slice} = s;
  const tiles = Array.from({length:COLS*ROWS}, (_,i) => tileAtIndex(i));
  const p = gardenSuggestions(world,slice,"shore",tiles,{x:8,y:2})[0]!;
  expect(prepareGarden(world,slice,"shore",p)).toBeNull();
  const ask = () => gardenTip(s,"Blueprints","danger");
  expect(ask().target).toBe("peka");
  talkToFriend(slice);
  expect(ask().line).toContain("short 2 dirt");
  slice.dirt = 1;
  expect(ask().line).toContain("short 1 dirt");
  const plan = slice.blueprints[0]!;
  slice.friend.task = {plan:plan.id,stage:"deliver"};
  slice.friend.carry.dirt = 1;
  expect(ask().target).toBe("plans");
  slice.friend.carry.dirt = 0;
  plan.dirt = 1;
  expect(ask().line).toContain("enough");
});

it("turns a depth cap into the exact mud shortfall, then a mountain lift", () => {
  const s = garden(), m = s.world.meadow!;
  const ask = () => gardenTip(s,"Mine","piglet");
  expect(ask().line).toContain("floor 1");
  s.save.deepest = m.depth;
  m.dirt = 1;
  m.mud = mudCost(m,"mountain") - 1;
  expect(ask().line).toContain("1 more mud");
  m.mud++;
  expect(ask().line).toContain("open depth " + (m.depth + 1));
});
