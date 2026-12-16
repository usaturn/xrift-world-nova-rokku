/** Vite checks these paths at startup, before any browser request. */
declare const __ROKKU_MEDIA__: Record<string, string>
const local = __ROKKU_MEDIA__
export const media: Record<string, string> = {
  rain: 'valley/rain.mp3',
  river: 'valley/river.mp3',
  // Only layer parts from the same performance over a replacement loop.
  ...(local.street
    ? { arcade: local.street }
    : { street: 'band/street.mp3', lead: 'band/lead.mp3', arcade: 'band/arcade.mp3' }),
  ...local,
}
