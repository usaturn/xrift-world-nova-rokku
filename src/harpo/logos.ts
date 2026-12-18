// Logo images for canvas HUDs, loaded without suspending: draw one only once `ready` says it has arrived.
const images = new Map<string, HTMLImageElement>()

export function logoImage(url: string) {
  let image = images.get(url)
  if (!image) {
    image = new Image()
    image.decoding = 'async'
    // The published world serves its files from a CDN on another origin: without CORS the image would taint the HUD canvas
    image.crossOrigin = 'anonymous'
    image.src = url
    images.set(url, image)
  }
  return image
}

export const ready = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0
