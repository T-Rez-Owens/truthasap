/**
 * Where truthasap.com sends people.
 *
 * `deck` places each link in the ship:
 * - "light": the points of light, shining from the top of the page
 * - "below": below deck, where the games help bail out the water
 *
 * A link set to `null` is not live yet. The page shows it as
 * "Coming soon" instead of a broken link, so fill in each URL as the
 * page goes live (the itch.io page).
 */
export interface SiteLink {
  id: "blog" | "podcast" | "youtube" | "games";
  deck: "light" | "below";
  /** Short name for the top navigation. */
  navLabel: string;
  /** Ship-themed name shown above the card title. */
  label: string;
  title: string;
  description: string;
  action: string;
  url: string | null;
  /** An optional second, quieter link on the same card. */
  secondary?: { action: string; url: string };
}

export const siteLinks: readonly SiteLink[] = [
  {
    id: "blog",
    deck: "light",
    navLabel: "Blog",
    label: "Captain's Log",
    title: "Read the blog",
    description: "Posts and study notes, free to read on WordPress.",
    action: "Visit the blog",
    url: "https://truthasap.wordpress.com",
  },
  {
    id: "podcast",
    deck: "light",
    navLabel: "Podcast",
    label: "Galley Laughs",
    title: "Hear the humor podcast",
    description: "Episodes for a lighter watch, in a playlist on the Truth ASAP YouTube channel.",
    action: "Listen on YouTube",
    url: "https://www.youtube.com/playlist?list=PL3ggtgipYee9vIE2Bt14irFS4qXqUnWqS",
  },
  {
    id: "youtube",
    deck: "light",
    navLabel: "YouTube",
    label: "Crow's Nest",
    title: "Watch the channel",
    description: "Playthroughs and a weekly devlog on how the games are made.",
    action: "Watch on YouTube",
    url: "https://www.youtube.com/@truthasap",
    secondary: {
      action: "Truth ASAP playlist",
      url: "https://www.youtube.com/playlist?list=PL3ggtgipYee-NGZ8Xb5ZbIn7swKbnki3u",
    },
  },
  {
    id: "games",
    deck: "below",
    navLabel: "Games",
    label: "Cargo Hold",
    title: "Play the games",
    description:
      "Faith-based learning games, each with a playable preview on itch.io.",
    action: "Browse on itch.io",
    url: null,
  },
];

export const pointsOfLight = siteLinks.filter((link) => link.deck === "light");
export const belowDeck = siteLinks.filter((link) => link.deck === "below");

export function findSiteLink(id: SiteLink["id"]): SiteLink | undefined {
  return siteLinks.find((link) => link.id === id);
}
