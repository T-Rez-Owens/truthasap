import type { TrackDef } from "../track";

/**
 * Pebble Creek Falls, the first track: a creek valley with roads on stone
 * pillars. Through a waterfall arch, up a ramp that jumps over the road you
 * drive a few seconds later, round a descending loop, across a creek jump
 * and back through a wide hairpin where the inside line is a corner cut.
 *
 * Dropping off the left side just before the big jump lands you on the
 * loop's way out: a risky shortcut.
 */
export const pebbleCreek: TrackDef = {
  id: "pebble-creek",
  name: "Pebble Creek Falls",
  theme: "creek",
  laps: 3,
  floorY: -16,
  points: [
    { x: 0, z: -40, y: 0, w: 14 },
    { x: 0, z: 0, y: 0, w: 14 },
    { x: 0, z: 45, y: 0, w: 14 },
    { x: 8, z: 82, y: 0, w: 13, wallR: true },
    { x: 30, z: 108, y: 1, w: 13, wallR: true },
    { x: 65, z: 120, y: 2, w: 12 },
    { x: 102, z: 112, y: 5, w: 12 },
    { x: 132, z: 95, y: 10, w: 12 },
    { x: 152, z: 86, y: 14, w: 11 },
    { x: 164, z: 85, y: 16.5, w: 11 },
    { x: 173, z: 85, y: 18, w: 11 },
    { x: 184, z: 85, y: 14, w: 11, wallR: true },
    { x: 204, z: 74, y: 12, w: 12, wallR: true },
    { x: 214, z: 50, y: 10, w: 12, wallR: true },
    { x: 204, z: 26, y: 8, w: 12, wallR: true },
    { x: 180, z: 16, y: 6, w: 12, wallR: true },
    { x: 155, z: 26, y: 4, w: 12, wallR: true },
    { x: 146, z: 50, y: 2, w: 12 },
    { x: 156, z: 72, y: 0, w: 12 },
    { x: 170, z: 86, y: 0, w: 12 },
    { x: 186, z: 104, y: 0, w: 12 },
    { x: 198, z: 134, y: 1, w: 12, wallR: true },
    { x: 196, z: 170, y: 3, w: 12, wallR: true },
    { x: 172, z: 196, y: 5, w: 12, wallR: true },
    { x: 130, z: 208, y: 6, w: 12 },
    { x: 80, z: 206, y: 6, w: 12 },
    { x: 35, z: 196, y: 5, w: 12, wallR: true },
    { x: -10, z: 178, y: 4, w: 12, wallR: true },
    { x: -40, z: 148, y: 3, w: 12, wallR: true },
    { x: -52, z: 108, y: 3, w: 12 },
    { x: -54, z: 72, y: 5, w: 12 },
    { x: -54, z: 60, y: 6.5, w: 12 },
    { x: -54, z: 46, y: 3, w: 12 },
    { x: -54, z: 20, y: 3, w: 12 },
    { x: -54, z: -20, y: 2, w: 13, wallR: true },
    { x: -50, z: -60, y: 1, w: 20, wallR: true },
    { x: -36, z: -86, y: 0, w: 22, wallR: true },
    { x: -12, z: -92, y: 0, w: 22, wallR: true },
    { x: 2, z: -72, y: 0, w: 16 },
  ],
  gaps: [
    { from: [166, 17, 85], to: [181, 15, 85] },
    { from: [-54, 6, 66], to: [-54, 5, 54] },
  ],
  waterfalls: [{ at: [65, 2, 120] }],
  stompers: [
    { at: [105, 6, 207], offset: 0 },
    { at: [-54, 3, 0], offset: 1.3 },
  ],
  rocks: [
    { at: [-30, 0, -89], u: -3, r: 1.6 },
    { at: [196, 2, 150], u: 3, r: 1.3 },
  ],
};
