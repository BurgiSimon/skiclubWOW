// Shared by the renderer and scripts/terrain/generate.mjs. After changing anything in the first
// block, run the script again so skigebiet.bin matches.

export const SIZE = 320 // height samples per side
export const HALF = 160 // horizon + occlusion samples per side
export const SUN_AZIMUTH = Math.PI * 0.13 // where the sun comes up: right, slightly towards the viewer

/** x: left → right, z: back → front (valley), both −1…1. */
export const PEAKS = [
  { x: 0.16, z: -0.34, height: 1, radius: 0.98, arms: 0.16, sides: 3, phase: 0.6 },
  { x: -0.5, z: -0.52, height: 0.76, radius: 0.72, arms: 0.14, sides: 4, phase: 1.9 },
  { x: 0.76, z: -0.56, height: 0.64, radius: 0.62, arms: 0.15, sides: 3, phase: 2.6 },
  { x: -0.94, z: -0.24, height: 0.46, radius: 0.5, arms: 0.1, sides: 4, phase: 0.2 },
]

export const HEIGHT_SCALE = 0.62 // world height of the summit

/** Real altitudes: Balmeregg above Melchsee-Frutt (2255 m) down to Kestenholz (450 m). */
export const TOP_M = 2255
export const BOTTOM_M = 450
