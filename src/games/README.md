# Games on truthasap.com

The games are written in the private Training repository, where each one
is a React + TypeScript learning project. This folder holds a copy of each
game's own folder so it can be played on the public site. The tests,
docs and lab shell stay in Training.

| Game | Page | Copied from Training branch | Commit |
| --- | --- | --- | --- |
| Fairy Garden | `/games/fairy-garden/` | `claude/project-thread-16nhgf` (PR #9) | `edbcf42` |
| Fairy Garden Automation | `/games/fairy-garden-automation/` | `claude/project-thread-16nhgf` (PR #9) | `edbcf42` |
| Flow Sync | `/games/flow-sync/` | `feature/flow-sync-playable` (PR #4) | `f9928ac` |
| Pitch Wreck | `/games/pitch-wreck/` | `fix/pitch-wreck-score-comparison` (PR #7) | `f121dcb` |

The table identifies the last Training import. Fairy Garden Automation v2.2.0 adds site-side terrain, camera, shop, music, mine and save changes and regression tests. Reconcile those changes back into Training before replacing this folder. Keep site tests when importing upstream changes.

## Updating a game

Change the game in Training first, then copy its folder over the one here,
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
