/**
 * Which build of the site is running, shown in the footer.
 *
 * The deploy workflow sets VITE_BUILD_ID to the commit it builds, so the
 * footer shows the first 7 characters of that commit (the same short id
 * GitHub shows). A build on your own computer shows "local".
 */
export function shortBuildId(raw: string | undefined): string {
  const id = (raw ?? "").trim();
  return id ? id.slice(0, 7) : "local";
}

export const siteBuild = shortBuildId(import.meta.env.VITE_BUILD_ID);
