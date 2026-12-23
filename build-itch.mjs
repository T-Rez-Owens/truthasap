// Builds each Fairy Garden game on its own for an itch.io upload.
//
//   npm run build:itch
//
// Each game lands in dist-itch/<id>/ with index.html at the top. Zip the
// contents of that folder (not the folder itself) and upload the zip to
// itch.io as an HTML game.
//
// itch.io serves a game from a subfolder on its own servers, so every path
// has to be relative. This script builds with base "./" and then checks the
// output against itch.io's limits and for any path that starts with "/".
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { build } from "vite";

const repo = fileURLToPath(new URL(".", import.meta.url));

/** The games to build. Only Automation needs the public folder (its Derby music). */
const games = [
  { id: "fairy-garden", publicDir: false },
  { id: "fairy-garden-automation", publicDir: resolve(repo, "public") },
];

// itch.io's limits for an HTML game's zip (itch.io/docs/creators/html5).
const MAX_FILES = 1000;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const MAX_PATH_LENGTH = 240;

// A quoted path that starts with one slash, such as "/assets/x.js" or
// "/derby/track.mp3". "//cdn" and "https://" are not matched.
const ROOT_PATH = /(?:src|href)\s*=\s*["']\/(?!\/)|["'`]\/(?:assets|derby)\//;

/** Files the site needs but a game upload doesn't. */
const SITE_ONLY = ["CNAME"];

async function listFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

async function check(id, outDir) {
  const files = await listFiles(outDir);
  const problems = [];
  let total = 0;

  if (!files.some((file) => relative(outDir, file) === "index.html")) {
    problems.push("index.html is missing from the top of the folder");
  }
  if (files.length > MAX_FILES) {
    problems.push(`${files.length} files, over itch.io's limit of ${MAX_FILES}`);
  }

  for (const file of files) {
    const name = relative(outDir, file).split("\\").join("/");
    const { size } = await stat(file);
    total += size;
    if (size > MAX_FILE_BYTES) problems.push(`${name} is over 200 MB`);
    if (name.length > MAX_PATH_LENGTH) problems.push(`${name} has a path over ${MAX_PATH_LENGTH} characters`);
    if (/\.(html|js|css)$/.test(name)) {
      const text = await readFile(file, "utf8");
      const match = text.match(ROOT_PATH);
      if (match) problems.push(`${name} has a path from the site root (${match[0]}), which breaks on itch.io`);
    }
  }
  if (total > MAX_TOTAL_BYTES) problems.push("the files add up to more than 500 MB");

  if (problems.length) {
    throw new Error(`${id} isn't ready for itch.io:\n- ${problems.join("\n- ")}`);
  }
  const megabytes = (total / 1024 / 1024).toFixed(1);
  console.log(`✓ ${id}: ${files.length} files, ${megabytes} MB in ${relative(repo, outDir)}/`);
}

for (const game of games) {
  const outDir = resolve(repo, "dist-itch", game.id);
  await build({
    configFile: false,
    root: resolve(repo, "itch", game.id),
    base: "./",
    publicDir: game.publicDir,
    plugins: [react()],
    logLevel: "warn",
    build: { outDir, emptyOutDir: true },
  });
  for (const name of SITE_ONLY) await rm(join(outDir, name), { force: true });
  await check(game.id, outDir);
}
