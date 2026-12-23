# Engines

A 3D toy-car racer for 1 to 4 players in split screen on one keyboard, with
gamepads too. Original game; it draws with three.js and makes all its sound
live with Web Audio.

## What's in this first slice (0.1.0; touch controls 0.2.0; retro look 0.3.0)

- One track, Pebble Creek Falls: roads on stone pillars over a creek valley,
  a waterfall arch you drive through, a big jump over the road you drive a
  few seconds later, a creek jump, two stompers and a wide hairpin.
- Six cars per race; computer drivers fill the empty seats.
- All nine cars with their powers. Flea, Ladybug and Banana are unlocked;
  the rest show which cup unlocks them, and "Unlock all cars (test build)"
  on the title screen opens them for testing.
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
- `track.ts`, `tracks/`: how tracks are described and sampled.
- `race.ts`: the race rules, physics and computer drivers (no drawing).
- `world.ts`, `models.ts`, `render.ts`, `showroom.ts`: the 3D scene.
- `audio.ts`: music, engines and effects.
- `input.ts`: keyboard and gamepad controls.
- `app.ts`: menus, HUD and the main loop. `EnginesGame.tsx` is the site's
  wrapper; `standalone.ts` is for a single-file test page.
