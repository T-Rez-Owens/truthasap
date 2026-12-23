# Engines

A 3D toy-car racer for 1 to 4 players in split screen on one keyboard, with
gamepads too. Original game; it draws with three.js and makes all its sound
live with Web Audio.

## What's in it (0.8.0)

- Faceted racers and wildlife cast directional shadows. Painted road markings
  follow the bends, and tires kick up clods on the muddy stretches of Hedge Maze Lane.
- Fire salamanders rest by the volcano roads and dragonlings cross them.
  Look for the big leaping dragons on Ashfall Chute and Magma Bridges.

- Seven cups of three tracks each: the Starter Cup, then Garden, Swamp,
  Jungle Waterfalls, Desert, Volcano and Icy Dragon Peak. A top-three cup
  finish opens the next cup; winning a cup unlocks its car. Progress is saved
  in the browser. Any open track can also be raced on its own.
- The roads run through the land instead of floating over it: hills, banks
  and cuttings, a creek beside the road that pours off a rock bridge across
  it (you drive through the waterfall), gullies under the jumps, a sea on the
  beach, bayou water in the swamp and lava in the volcano. You can drive on
  the land beside the road, slower; water puts you back on the road and lava
  explodes you. Hippos swim.
- Animals from each biome on the road: some rest, some wander across, and
  each biome has a big leaper (a giant frog, a kangaroo, a polar bear...) that
  jumps and lands on the road, squashing any car under it. Cars bump off the
  animals (they never get hurt) and bounce off their backs.
- Shortcuts: corners you can cut, one split-road shortcut per biome cup that
  suits its car's power, and a risky drop off a hairpin. Figure-eight tracks
  jump over road you reach later; on the hard ones a miss drops you back.
- Gentle for new drivers: the Starter Cup has rails, shorter gaps and easy
  computer drivers, who get tougher cup by cup. Squashes and respawns are
  short.
- Six cars per race; computer drivers fill the empty seats. Each car you can
  unlock wins at least 8 of 10 races at home as a computer driver (a test
  checks it), thanks to its home track and the ground it's at home on: slugs
  in mud, hippos in water, monster trucks on sand, T-Rex in ash, the dragon
  on ice and the fairy on its high-jump road. All cars keep the same stats.
- A podium and confetti when you win a cup.
- All nine cars with their powers, and a "How to use it" pop-up on the car
  screen with a little cartoon of the best moment for each power. Flea,
  Ladybug and Banana are unlocked; "Unlock all cars and cups (test build)" on
  the title screen opens everything for testing.
- Land on a rival to squash it flat (size doesn't matter); T-Rex also
  squashes nose first. Walls and animals cost speed; car bumps don't.
- Boost with weaker steering; boosting in the air carries you farther.
- Touch controls for player 1 on a phone or tablet: the car drives forward by
  itself, with on-screen steering, Brake, Jump, Boost, power and Pause.
  Split screen stays a keyboard and gamepad feature.
- Flat-shaded low-poly models drawn crisp at full screen resolution, with
  thin dark edges on the cars and animals.
- An original soundtrack of bass guitar riffs and gongs. Each car has its own
  voice: an engine loop from `audio/` (a sung "vrooom" over uneven exhaust
  pulses) that plays faster and higher as the revs climb, well under the
  music, with a quiet / normal / loud button. Each car calls out in its own
  voice when it uses its power (and the ladybug when it glides, the fairy on
  its jumps, the monster truck on rough ground, the T-rex when it rams). If a
  browser can't play the clips, a sung voice made live takes over.
  Each biome has its own groove: tempo, key and a touch of bells or drums.
- Auto drive for any player (handy for young kids): the car steers, drives
  and takes its jumps by itself, and the player still jumps, boosts, brakes
  and uses the power. Switch it on the car screen, in Controls, or mid-race
  from the pause menu.
- Controls: each player can set their own keys from the title screen or the
  pause menu, live. A key someone else already uses swaps with them, with a
  note saying so. Keys, auto drive and the on-screen hints save on the device.
- On-screen hints show each player's own keys (or gamepad buttons) in their
  view during a race; they can be hidden in Controls.
- Laps count from the distance driven: backing over the finish line never
  takes a lap away, and crossing it again doesn't count twice.
- Gamepads work every menu (d-pad or stick, A to pick, B to go back, Start
  to pause), and so do the arrow keys.

## Files

- `cars.ts`: the nine cars, their stats (15 points each) and engine voices.
- `track.ts`, `tracks/`: how tracks are described, generated and sampled.
- `cups.ts`, `themes.ts`: the cups, their track recipes and biome looks.
- `terrain.ts`: the land around the roads (heights, creek, water, lava).
- `critters.ts`, `animals.ts`: the animals on the road and their models.
- `tips.ts`: the power tips pop-up and its cartoons.
- `race.ts`: the race rules, physics and computer drivers (no drawing).
- `world.ts`, `models.ts`, `render.ts`, `showroom.ts`: the 3D scene.
- `lighting.ts`, `pavement.ts` and `mud.ts` handle shadows, road paint and tire spray.
- `audio.ts`: music, engines and effects; `clips.ts` lists each car's voice clips in `audio/` (see `audio/SOUNDS.md`).
- `input.ts`: keyboard and gamepad controls, and each player's saved keys.
- `app.ts`: menus, HUD and the main loop. `EnginesGame.tsx` is the site's
  wrapper; `standalone.ts` is for a single-file test page.
