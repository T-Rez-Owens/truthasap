# Games on truthasap.com

Fairy Garden and Fairy Garden Automation • Sealed Trees are
developed in this repository from now on. Change them here, on a branch with
a pull request, and run their tests here; don't copy them over from Training.
The older copies in Training are out of date.

Fairy Garden Automation • Sealed Trees combines the story and automation game
at the existing `/games/fairy-garden-automation/` address. Edit the game and
its version in `fairy-garden-sealed-trees/`. The original Fairy Garden remains
a separate game. Keep private story notes out of this repository.

The other games are written in the private Training repository, where each
one is a React + TypeScript learning project. This folder holds a copy of
each one's own folder so it can be played on the public site. The tests,
docs and lab shell stay in Training.

| Game | Page | Copied from Training branch | Commit |
| --- | --- | --- | --- |
| Engines | `/games/engines/` | developed here | |
| Fairy Garden | `/games/fairy-garden/` | developed here | |
| Fairy Garden Automation • Sealed Trees | `/games/fairy-garden-automation/` | developed here | |
| Flow Sync | `/games/flow-sync/` | `feature/flow-sync-playable` (PR #4) | `f9928ac` |
| Pitch Wreck | `/games/pitch-wreck/` | `fix/pitch-wreck-score-comparison` (PR #7) | `f121dcb` |

The table identifies the last Training import for each copied game.

Pitch Wreck also has site-only files, developed here and not in Training: the
Transformation charts and hero image (`transformation.ts`, `TransformationCharts.tsx`,
`TransformationView.tsx`, `HeroCard.tsx`, `transformation.css`), the canvas hero
visuals (`transform-canvas.ts`, `TransformVisual.tsx`, `spectrogram.ts`), the demo
singer (`demo-take.ts`), the Technique Lab (`lab/`: hand-written YIN, McLeod-style
autocorrelation, harmonic product spectrum, PSOLA, a phase vocoder and retune speed,
for learning), their tests, and small hooks for them in `PitchWreckGame.tsx`,
`usePitchWreck.ts`, `TakeResults.tsx` and `worker-client.ts`. One change here is to the
Rescue itself: `full-take.ts` (with a quiet level passed from `alignment.ts`) now drops
silence between notes so later notes stop landing late; see its comments and
`full-take.test.ts`. The charts only redraw a
finished Rescue and the lab never feeds it; detection, alignment, rendering and
scoring are Training's. A fresh import from Training must keep these files and
re-apply those hooks.

## Updating a game

This is for the copied games only. Change the game in Training first, then copy its folder over the one here,
leaving out the tests. Then update the commit in the table above. A game with its own `version.ts`
(the Fairy Garden games) shows that number on its plaque and page by itself;
for any other game, also set its `version` in `catalog.ts` to the new commit:

```bash
# from the truthasap repository, with Training checked out next to it
rm -rf src/games/<id>
cp -r ../Training/src/games/<id> src/games/<id>
find src/games/<id> -name '*.test.*' -delete
```

## Adding a game

See the steps at the top of `catalog.ts`.
