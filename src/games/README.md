# Games on truthasap.com

The games are written in the private Training repository, where each one
is a React + TypeScript learning project. This folder holds a copy of each
game's own folder so it can be played on the public site. The tests,
docs and lab shell stay in Training.

| Game | Page | Copied from Training branch | Commit |
| --- | --- | --- | --- |
| Fairy Garden | `/games/fairy-garden/` | `claude/project-thread-16nhgf` (PR #9) | `b8629c3` |
| Fairy Garden Automation | `/games/fairy-garden-automation/` | `claude/project-thread-16nhgf` (PR #9) | `b8629c3` |
| Flow Sync | `/games/flow-sync/` | `feature/flow-sync-playable` (PR #4) | `f9928ac` |
| Pitch Wreck | `/games/pitch-wreck/` | `fix/pitch-wreck-score-comparison` (PR #7) | `f121dcb` |

Test files (`*.test.ts`, `*.test.tsx`) are left out of the copy.

## Updating a game

Change the game in Training first, then copy its folder over the one here,
leaving out the tests. Then update the commit in the table above and the
game's `version` in `catalog.ts`, which is the version testers see on the
plaque and the game page:

```bash
# from the truthasap repository, with Training checked out next to it
rm -rf src/games/<id>
cp -r ../Training/src/games/<id> src/games/<id>
find src/games/<id> -name '*.test.*' -delete
```

## Adding a game

See the steps at the top of `catalog.ts`.
