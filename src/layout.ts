export type Point = [number, number, number]
export type Wall = [number, number, number, number, number, number]
export const stationEntrance: Wall = [-4.27, 1.56, 3.6, 2.33, 3.12, 5.3]
export const arrival: Point = [0, 0.01, 11.6]
export const eyeShop = { bay: 5, opening: 1.04 }
export const guitarShop = { bay: 0, opening: 1.28 }
export const shopCenter = (bay: number) => 10 - 6 * bay
export const machines = [
  [4.91, -12],
  [-4.56, -17],
  [-9.14, 14.26],
] as const
// Place the bags against the same end wall, clear of the promenade and ticket gates.
export const riversideBags: Wall = [-9.12, 0.32, 15.81, 0.99, 0.64, 0.75]
// Opposite end of the promenade, along the east wall.
export const riversideCabinet: Wall = [9.35, 0.58, 14.22, 0.45, 1.16, 0.96]
// Shops with a condenser shelf above the lightbox. Shared by the wall, lamps and models.
export const shelves = [
  [-1, 0],
  [1, 0],
  [1, 3],
] as const
export const clothingShop = { bay: 3, railX: -6.02, spacing: 1.5 }
// Keep the amplifier beside the guitarist, clear of the boutique nameplates.
export const streetAmp: Wall = [-3.53, 0.32, -10.3, 0.67, 0.64, 0.57]
export function isVirtualShop(side: number, bay: number) {
  return side === -1 && bay === clothingShop.bay
}
export function hasAwning(bay: number) {
  return bay !== 1 && bay !== 2
}
export const poles = [
  [
    [-3.38, -24],
    [-3.38, -12],
    [-3.38, 0],
  ],
  [
    [3.38, -24],
    [3.38, -13.42],
    [5.38, 0],
  ],
] as const
export const kiosks = {
  ad: [-2.17, 1.35, 4.52],
  audio: [-2.17, 0.84, 4.52],
  adWest: [-4.58, 1.18, -5.75],
  cook: [3.082, 0.777, 4.875],
  band: [5.27, 1.34, -0.45],
  mix: [10.83, 1.306, -3.57],
  adNorth: [-2.05, 1.35, -23],
} satisfies Record<string, Point>

export const ghostSeats = [7.38, 9.24].flatMap((x) =>
  [-1, 1].map((s) => ({ x, z: -2 + 1.773 * s, s, yaw: Math.PI / 2 + s * 0.776 })),
)
// Full dimensions. Leave a walkable recess between the displays in each shop.
const eyeZ = shopCenter(eyeShop.bay)
const guitarZ = shopCenter(guitarShop.bay)
const shopWall = (side: number, start: number, end: number): Wall => [side * 5.68, 4, (start + end) / 2, 0.5, 8, end - start]
export const kioskWalls = {
  workbench: [7.35, 4, guitarZ, 0.4, 8, 1.84],
  cart: [4.32, 1.4, 3.67, 2.47, 2.8, 4.23],
  examination: shopWall(-1, -28.03, eyeZ - eyeShop.opening / 2),
  door: [5.12, 1.14, kiosks.band[2], 0.38, 2.28, 2.18],
  stage: [10.62, 0.798, kiosks.mix[2], 0.87, 1.596, 1.31],
  ad: [kiosks.ad[0], 0.85, kiosks.ad[2], 1.12, 1.71, 0.33],
  adWest: [kiosks.adWest[0], 0.76, kiosks.adWest[2], 0.46, 1.52, 1.18],
  adNorth: [kiosks.adNorth[0], 0.86, kiosks.adNorth[2], 1.16, 1.75, 0.4],
} satisfies Record<string, Wall>
export const streetWalls: Wall[] = [
  [0, -3, -7, 11.4, 6, 40],
  [0, -3, 14.76, 20, 6, 3.52],
  [0, -3, -27.5, 11.4, 6, 1],
  [9.1, -3, -2, 6.8, 6, 5.55],
  [-8.5, -3, -2, 5.65, 6, 5.55],
  [5.68, 4, -16.23, 0.5, 8, 23.6],
  shopWall(-1, eyeZ + eyeShop.opening / 2, -4.43),
  shopWall(-1, 0.46, 13.22),
  shopWall(1, 0.46, guitarZ - guitarShop.opening / 2),
  shopWall(1, guitarZ + guitarShop.opening / 2, 13.22),
  [6.35, -3, guitarZ, 1.86, 6, guitarShop.opening],
  [6.34, 5.2, guitarZ, 1.84, 5.6, 1.84],
  [-6.55, -3, eyeZ, 1.8, 6, 1.6],
  [-7.42, 4, eyeZ, 0.4, 8, 1.6],
  [-6.34, 5.19, eyeZ, 1.84, 5.62, 1.6],
  [0, 4, 16.64, 20, 8, 0.29],
  [0, 4, -28, 12, 8, 0.36],
  [-11, 4, -2, 0.23, 8, 5.75],
  [12.19, 4, -2, 0.16, 8, 5.75],
  stationEntrance,
  streetAmp,
  ...machines.map(([x, z]): Wall => [x, 1.05, z, 1, 2.1, 1.65]),
  // Deliveries, refuse and switch cabinets along the street and promenade.
  [4.18, 0.45, 6.08, 1.65, 0.9, 0.92],
  [-4.89, 0.54, 12.04, 0.72, 1.08, 1.62],
  riversideBags,
  [4.93, 0.31, -10.82, 0.68, 0.62, 0.63],
  [4.87, 0.31, -13.2, 0.62, 0.62, 0.66],
  riversideCabinet,
  [5.11, 0.58, -5.747, 0.45, 1.16, 0.96],
  ...ghostSeats.map(({ x, z }): Wall => [x, 0.706, z, 1.158, 1.412, 1.175]),
]
for (const s of [-1, 1]) {
  streetWalls.push(
    [6.34, 4, guitarZ + s * (guitarShop.opening / 2 + 0.14), 1.84, 8, 0.28],
    [-6.5, 4, eyeZ + s * (eyeShop.opening / 2 + 0.14), 1.6, 8, 0.28],
    [s * 7.67, 4, 13, 4.66, 8, 0.36],
    [s * 9.84, 4, 14.8, 0.36, 8, 4.4],
    [s * 3.78, 3, -4.98, 0.57, 6, 0.65],
    [s * 5, 2.15, 15.85, 0.2, 4.3, 0.2],
  )
  for (const z of [-4.55, 0.55]) streetWalls.push([s * 8.88, 2, z, 7.1, 4, 0.26])
  for (const [x, z] of poles[s < 0 ? 0 : 1]) streetWalls.push([x, 4, z, 0.39, 8, 0.39])
}

export const walls = [...streetWalls, ...Object.values(kioskWalls)]
