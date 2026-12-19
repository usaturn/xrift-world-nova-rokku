export const columns = 11

// Image numbers start at one and travel with the story if the running order changes.
export function tileRect(image: number, width: number) {
  const size = width / columns
  return { x: ((image - 1) % columns) * size, y: Math.floor((image - 1) / columns) * size / 2, size }
}
