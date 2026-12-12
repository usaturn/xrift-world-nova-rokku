/** Vite checks these paths at startup, before any browser request. */
declare const __ROKKU_MEDIA__: Record<string, string>
export const hasLead = !__ROKKU_MEDIA__.street || !!__ROKKU_MEDIA__.lead
export const media: Record<string, string> = {
  rain: 'valley/rain.mp3',
  river: 'valley/river.mp3',
  street: 'band/street.mp3',
  lead: 'band/lead.mp3',
  arcade: 'band/arcade.mp3',
  ...__ROKKU_MEDIA__,
}
