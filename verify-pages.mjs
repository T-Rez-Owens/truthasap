import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";

// Run from the project root after Vite. --live also checks that the
// published page points at this build and serves the module as JavaScript.
const live = process.argv.includes("--live");
const domain = (await readFile("dist/CNAME", "utf8")).trim();
assert.equal(domain, "truthasap.com");
const paths = ["", "games/", ...(await readdir("games", { withFileTypes: true }))
  .filter(entry => entry.isDirectory()).map(entry => `games/${entry.name}/`)];

function entry(html, path) {
  assert.doesNotMatch(html, /(?:src|href)=["']\/?src\/|\.tsx?["']/, path);
  const src = html.match(/<script\b(?=[^>]*type="module")[^>]*\bsrc="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(src, `Missing compiled module on /${path}. Check the Pages publishing source.`);
  return src;
}

async function get(path) {
  const response = await fetch(`https://${domain}/${path}`, { signal: AbortSignal.timeout(15000) });
  assert.ok(response.ok, `/${path} returned ${response.status}`);
  return response;
}

for (const path of paths) {
  const html = await readFile(`dist/${path}index.html`, "utf8");
  const src = entry(html, path);
  const gameId = path.split("/")[1];
  if (gameId) assert.ok(html.includes(`data-game="${gameId}"`), `Wrong game on /${path}`);
  assert.ok((await readFile("dist" + src)).length, `Empty asset ${src}`);
  if (live) {
    assert.equal(entry(await (await get(path)).text(), path), src, `Unexpected build on /${path}`);
    const asset = await get(src.slice(1));
    assert.match(asset.headers.get("content-type") ?? "", /^(text|application)\/(java|ecma)script\b/i, src);
    assert.ok((await asset.text()).length, `Empty live asset ${src}`);
  }
}
console.log(`Verified ${paths.length} ${live ? "published" : "built"} pages for ${domain}.`);
