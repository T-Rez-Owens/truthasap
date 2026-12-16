import { describe, expect, it } from "vitest";

import { shortBuildId } from "./build";

describe("site build id", () => {
  it("shortens a full commit id to 7 characters", () => {
    expect(shortBuildId("79ae417c0ffee1234567890abcdef1234567890a")).toBe("79ae417");
  });

  it("says local when no commit was given", () => {
    expect(shortBuildId(undefined)).toBe("local");
    expect(shortBuildId("")).toBe("local");
    expect(shortBuildId("   ")).toBe("local");
  });
});
