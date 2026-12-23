/** How each biome looks: colours for the sky, valley, roads and plants. */
import type { ThemeId } from "./track";

export type Plant = "pine" | "palm" | "flower" | "hedge" | "reed" | "jungle" | "cactus" | "basalt" | "deadtree" | "snowpine";

export interface Theme {
  sky: number;
  fogNear: number;
  fogFar: number;
  ground: number[];
  /** Colour of the creek, sea or lava strip winding through the valley. */
  river: number;
  /** Lava glows. */
  riverGlow?: boolean;
  /** The ground under the water: creek bed, sea sand, mud, scorched rock. */
  bed: number;
  road: [number, number];
  side: number;
  pillar: number;
  wall: number;
  hills: number[];
  snowCaps: boolean;
  plants: Plant[];
  plantCount: number;
  rock: number;
}

export const THEMES: Record<ThemeId, Theme> = {
  creek: {
    sky: 0x9fd6ff, fogNear: 120, fogFar: 520, ground: [0x6dbb4a, 0x62ad42, 0x78c455, 0x5aa13c, 0x83c95e], bed: 0x8a8060, river: 0x3f8fd8,
    road: [0x4a4d55, 0x52555e], side: 0x9c8466, pillar: 0xa08a6a, wall: 0x7a5232, hills: [0x8a9a7a, 0x5f9a48, 0x7aa860],
    snowCaps: true, plants: ["pine"], plantCount: 420, rock: 0x8d8a84,
  },
  beach: {
    sky: 0x8fe0ff, fogNear: 140, fogFar: 560, ground: [0xf1d79a, 0xe8c983, 0xeed08e, 0xd9c07a, 0xf6e2b0], bed: 0xe8d29a, river: 0x2bb3d6,
    road: [0x5a5d66, 0x63666f], side: 0xd9c08a, pillar: 0xe8d6a8, wall: 0xb08a5a, hills: [0xe8c983, 0x7fc06a, 0xd6b87a],
    snowCaps: false, plants: ["palm"], plantCount: 220, rock: 0xbfae8e,
  },
  flowers: {
    sky: 0xb8e4ff, fogNear: 130, fogFar: 540, ground: [0x86cf5a, 0x7cc24f, 0x93d965, 0x6fb84a, 0xa6dd70], bed: 0x8a7a58, river: 0x55a8e8,
    road: [0x55555c, 0x5e5e66], side: 0xb89a74, pillar: 0xc4a882, wall: 0x9b6b42, hills: [0x9ad06a, 0x7fbf55, 0xb3d98a],
    snowCaps: false, plants: ["flower", "pine"], plantCount: 520, rock: 0x9a968e,
  },
  garden: {
    sky: 0xa8dcff, fogNear: 110, fogFar: 480, ground: [0x5aa83c, 0x4f9a35, 0x6bb84a, 0x65b242, 0x83bb49], bed: 0x7a6a4a, river: 0x4a9ad8,
    road: [0xb09470, 0xa88a66], side: 0x7a5a3a, pillar: 0x8a6a45, wall: 0x2f6b2a, hills: [0x4f8a3a, 0x6aa84a, 0x3f7a30],
    snowCaps: false, plants: ["hedge", "flower"], plantCount: 460, rock: 0x9a9890,
  },
  swamp: {
    sky: 0xa9c9a0, fogNear: 70, fogFar: 380, ground: [0x4f6b35, 0x5a7a3a, 0x3f5a2e, 0x6b7a45, 0x3a6a5a], bed: 0x4a4a32, river: 0x4a6a4a,
    road: [0x4f4a40, 0x57524a], side: 0x6b5a40, pillar: 0x5a4a35, wall: 0x4a3a28, hills: [0x4a6a40, 0x5a7a4a, 0x3a5a35],
    snowCaps: false, plants: ["reed", "deadtree"], plantCount: 480, rock: 0x6a6a60,
  },
  jungle: {
    sky: 0x8fd8c8, fogNear: 80, fogFar: 420, ground: [0x2f8a3a, 0x3a9a45, 0x257a30, 0x4aa850, 0x2a7040], bed: 0x6a6448, river: 0x3aa0c8,
    road: [0x5a524a, 0x625a52], side: 0x7a6a50, pillar: 0x6a7a55, wall: 0x5a4028, hills: [0x2f7a35, 0x3f8a40, 0x256a2a],
    snowCaps: false, plants: ["jungle", "palm"], plantCount: 560, rock: 0x7a8070,
  },
  desert: {
    sky: 0xffd9a0, fogNear: 150, fogFar: 600, ground: [0xe0a060, 0xd89050, 0xe8b070, 0xc88048, 0xf0c080], bed: 0xc8905a, river: 0xc8a060,
    road: [0x6a5a50, 0x72625a], side: 0xb86a3a, pillar: 0xc07040, wall: 0x9a5030, hills: [0xc8603a, 0xd8804a, 0xb85030],
    snowCaps: false, plants: ["cactus"], plantCount: 220, rock: 0xb8704a,
  },
  volcano: {
    sky: 0xc36551, fogNear: 53, fogFar: 330, ground: [0x392e41, 0x302a3b, 0x483343, 0x392d3a, 0x553440], bed: 0x2a1a18, river: 0xff6a1a, riverGlow: true,
    road: [0x2e2e32, 0x36363a], side: 0x4a3a35, pillar: 0x3a302c, wall: 0x2a2220, hills: [0x3a2a28, 0x4a3530, 0x2a2020],
    snowCaps: false, plants: ["basalt", "deadtree", "basalt"], plantCount: 245, rock: 0x673e43,
  },
  ice: {
    sky: 0xd6ecff, fogNear: 100, fogFar: 480, ground: [0xf4f8ff, 0xe6eef8, 0xdde8f5, 0xffffff, 0xcfdcec], bed: 0xa8c0d8, river: 0x9fd0f0,
    road: [0x5a6070, 0x626878], side: 0xb8c8dc, pillar: 0xc8d4e4, wall: 0x8a9ab0, hills: [0xdfe8f2, 0xc8d6e6, 0xf2f6fc],
    snowCaps: true, plants: ["snowpine"], plantCount: 360, rock: 0xa8b4c4,
  },
};
