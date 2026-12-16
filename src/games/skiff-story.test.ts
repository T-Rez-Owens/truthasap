import { describe, expect, it } from "vitest";
import { choices, start, type Build } from "./skiff-story";

describe("A skiff for two", () => {
  for (const reply of [0,1]) for (const rig of [0,1]) {
    it("carries the promise and sail through launch: " + reply + "/" + rig, () => {
      let b: Build = start;
      function play(i = 0) { b = choices(b,true).actions[i]!.next; }
      play(reply);
      for (let i=0;i<3;i++) {
        expect(b.stage).toBe("fasten");
        expect(b.rivets).toBe(i);
        play();
      }
      expect(choices(b,true).who).toBe("Peka");
      play();
      play(rig);
      expect(b.stage).toBe("trust");
      expect(choices(b,true).line).toContain(rig ? "Skylark" : "Ember");
      play();
      expect(b.stage).toBe("launch");
      play();
      expect(b.stage).toBe("afloat");
      expect(choices(b,true).line).toContain(reply ? "bucket" : "listening");
      expect(choices(b,true).actions).toHaveLength(0);
      expect(start.rivets).toBe(0);
    });
  }
});
