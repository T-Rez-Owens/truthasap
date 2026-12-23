# Truth ASAP

The source for [truthasap.com](https://truthasap.com): a nautical landing page for Truth ASAP (Truth After Scripture And Prayer).

A lighthouse sweeps its beam over a night sea. The blog, the humor podcast and the YouTube channel are its points of light. Below deck, the games help bail out the water.

## Links

Every outbound link lives in `src/site/links.ts`. Each link's `deck` puts it with the points of light or below deck. A link set to `null` shows as "Coming soon" until its page exists, so fill in the itch.io URL there when the games page is up.

## Games

The games below deck can be played in the browser at `/games/`, with each one at `/games/<id>/`. Fairy Garden and Fairy Garden Automation • Sealed Trees are developed here, in this repository, and nowhere else. Flow Sync and Pitch Wreck are still copied from the private Training repository; `src/games/README.md` says which branch and commit each came from and how to update one.

- Engines, a 3D toy-car racer for 1 to 4 players in split screen, runs at `/games/engines/`. Its source lives in `src/games/engines/` and it draws with three.js.
- The combined story and automation game runs at `/games/fairy-garden-automation/`. Its source lives in `src/games/fairy-garden-sealed-trees/`.
- `src/games/catalog.ts` lists the games (names and descriptions only).
- `src/play/` is the page around each game, and `games/<id>/index.html` is each game's page.

## itch.io builds

Fairy Garden and Fairy Garden Automation • Sealed Trees can each be built on their own for itch.io, with no site menu and only relative paths (itch.io runs each game from a subfolder, so a path that starts with `/` breaks there).

- `itch/<id>/index.html` is each game's page, and `src/itch/` holds the page around the game.
- `npm run build:itch` builds both into `dist-itch/<id>/` and checks each one against itch.io's limits (1,000 files, 500 MB) and for paths from the site root.
- To upload, zip the **contents** of `dist-itch/<id>/` so that `index.html` sits at the top of the zip, then upload it to itch.io as an HTML game.
- Every pull request also builds both games: open the **Validate** run's summary and download `fairy-garden-itch` or `fairy-garden-automation-itch` from its Artifacts. Each download is already a zip with `index.html` at the top.

Saves on itch.io are kept apart from saves on truthasap.com, because the browser keeps each site's storage separate.

## Local development

Use Node 22 or newer.

```bash
npm install
npm run dev
```

## Validation

```bash
npm run typecheck
npm test
npm run build
```

## Publishing

- `public/CNAME` sets the custom domain to `truthasap.com`.
- In [Settings → Pages](https://github.com/T-Rez-Owens/truthasap/settings/pages), set **Build and deployment → Source** to **GitHub Actions**. Publishing the branch root can overwrite the built site with uncompiled source. Changing the MIME type cannot compile TypeScript or JSX.
- [Deploy to GitHub Pages](https://github.com/T-Rez-Owens/truthasap/actions/workflows/deploy-pages.yml) publishes only `dist/` on pushes to `main`. After correcting the setting, use **Run workflow** on `main` if the site needs republishing before the next merge.
- `npm run build` verifies the output for every page. After deployment, run `node verify-pages.mjs --live` from that build to check the entry files and JavaScript content types at the custom domain. A static fallback is available if the module fails to load.
