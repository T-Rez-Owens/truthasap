import { describe, expect, it } from "vitest";

import { SCHEMES, keyName, keyOwner, resetKeys, setKey } from "./input";

describe("player controls", () => {
  it("names keys the way they're printed", () => {
    expect(keyName("KeyW")).toBe("W");
    expect(keyName("ArrowLeft")).toBe("←");
    expect(keyName("ShiftRight")).toBe("Right Shift");
    expect(keyName("Numpad7")).toBe("Numpad 7");
  });

  it("lets a player set a new key, and the screen names follow", () => {
    resetKeys();
    setKey(0, "jump", "KeyZ");
    expect(SCHEMES[0]!.jump).toEqual(["KeyZ"]);
    expect(SCHEMES[0]!.names.jump).toBe("Z");
    expect(keyOwner("KeyZ")).toEqual({ player: 0, action: "jump" });
    resetKeys();
  });

  it("swaps when the key is already someone else's, so nobody is left without a key", () => {
    resetKeys();
    const swap = setKey(0, "boost", "KeyO"); // player 3's boost
    expect(swap).toEqual({ player: 2, action: "boost", gets: "KeyE" });
    expect(SCHEMES[0]!.boost).toEqual(["KeyO"]);
    expect(SCHEMES[2]!.boost).toEqual(["KeyE"]);
    resetKeys();
    expect(SCHEMES[2]!.boost).toEqual(["KeyO"]);
  });
});
