import { describe, expect, it } from "vitest";

import { belowDeck, findSiteLink, pointsOfLight, siteLinks } from "./links";

describe("site links", () => {
  it("shines the blog, podcast and YouTube as points of light", () => {
    expect(pointsOfLight.map((link) => link.id)).toEqual([
      "blog",
      "podcast",
      "youtube",
    ]);
  });

  it("keeps the games below deck", () => {
    expect(belowDeck.map((link) => link.id)).toEqual(["games"]);
  });

  it("only uses secure absolute URLs for live links", () => {
    for (const link of siteLinks) {
      if (link.url !== null) {
        expect(link.url.startsWith("https://")).toBe(true);
      }
      if (link.secondary) {
        expect(link.secondary.url.startsWith("https://")).toBe(true);
      }
    }
  });

  it("points the blog at the WordPress site", () => {
    expect(findSiteLink("blog")?.url).toBe("https://truthasap.wordpress.com");
  });

  it("points YouTube at the Truth ASAP channel", () => {
    expect(findSiteLink("youtube")?.url).toBe("https://www.youtube.com/@truthasap");
  });

  it("links the humor podcast and Truth ASAP playlists", () => {
    expect(findSiteLink("podcast")?.url).toContain(
      "list=PL3ggtgipYee9vIE2Bt14irFS4qXqUnWqS",
    );
    expect(findSiteLink("youtube")?.secondary?.url).toContain(
      "list=PL3ggtgipYee-NGZ8Xb5ZbIn7swKbnki3u",
    );
  });
});
