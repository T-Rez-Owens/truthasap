# Engines

A 3D toy-car racer for 1 to 4 players in split screen on one keyboard, with
gamepads too. Original game; it draws with three.js and makes all its sound
live with Web Audio.

## What's in it (0.4.0)

- Seven cups of three tracks each: the Starter Cup, then Garden, Swamp,
  Jungle Waterfalls, Desert, Volcano and Icy Dragon Peak. A top-three cup
  finish opens the next cup; winning a cup unlocks its car. Progress is saved
  in the browser. Any open track can also be raced on its own.
- Each biome has its own colours, plants and ground: water (hippos don't
  mind it), sand and rough ground (monster trucks don't mind it), and ice.
- Shortcuts: corners you can cut with no barrier, one split-road shortcut per
  biome cup that suits its car's power, and a risky drop off a hairpin.
- Figure-eight tracks jump over road you reach later, so a miss is a crash.
  On the hard tracks the jump is over road you already drove, so a miss
  drops you back onto it.
- Pebble Creek Falls (Starter Cup) is still hand built; the rest come from
  `tracks/gen.ts` recipes in `cups.ts`.
- Six cars per race; computer drivers fill the empty seats.
- All nine cars with their powers. Flea, Ladybug and Banana are unlocked;
  the rest show which cup unlocks them, and "Unlock all cars and cups (test
  build)" on the title screen opens everything for testing.
- Land on a rival to squash it flat (size doesn't matter); T-Rex also
  squashes nose first. Walls, rocks and stompers cost speed; car bumps don't.
- Leaving the road means a fall, a big explosion and a respawn.
- Boost with weaker steering; boosting in the air carries you farther.
- Touch controls for player 1 on a phone or tablet: the car drives forward by
  itself, with on-screen steering, Brake, Jump, Boost, power and Pause.
  Split screen stays a keyboard and gamepad feature.
- A retro look: flat-shaded low-poly models, a faceted valley floor and
  chunky pixels (the 3D view is drawn 432 pixels tall and scaled up sharp).
- An original soundtrack of bass guitar riffs and gongs, and a different
  engine voice for every car (a muscle-car motor mixed with its animal).

## Files

- `cars.ts`: the nine cars, their stats (15 points each) and engine voices.
- `track.ts`, `tracks/`: how tracks are described, generated and sampled.
- `cups.ts`, `themes.ts`: the cups, their track recipes and biome looks.
- `race.ts`: the race rules, physics and computer drivers (no drawing).
- `world.ts`, `models.ts`, `render.ts`, `showroom.ts`: the 3D scene.
- `audio.ts`: music, engines and effects.
- `input.ts`: keyboard and gamepad controls.
- `app.ts`: menus, HUD and the main loop. `EnginesGame.tsx` is the site's
  wrapper; `standalone.ts` is for a single-file test page.
