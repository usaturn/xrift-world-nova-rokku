// Artwork for physical, unlit panels. All coordinates are faceplate pixels.
export const ink = '#08111e',
  ice = '#e8f7ff',
  aqua = '#58ffed',
  rose = '#ff4679',
  mist = '#a2bed1'
export type Pen = CanvasRenderingContext2D

export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')!
}

export function plate(c: Pen, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, r = 0) {
  c.fillStyle = fill
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

export function panelFont(size: number) {
  return 'bold ' + size + 'px Arial, "Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif'
}

export function text(
  c: Pen,
  label: string,
  x: number,
  y: number,
  size: number,
  color = ice,
  width = 1440,
  center = false,
) {
  c.fillStyle = color
  c.font = panelFont(size)
  c.textAlign = center ? 'center' : 'left'
  c.textBaseline = 'middle'
  c.fillText(label, x, y, width)
}

export function brand(c: Pen, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.transform(1, 0, -0.2, 1, 0, 0)
  const bars = [28, 54, 78, 40, 62]
  bars.forEach((height, i) => plate(c, i * 16, -height / 2, 11, height, i < 3 ? rose : aqua, 4))
  c.shadowColor = '#48e7ff88'
  c.shadowBlur = 14
  text(c, 'STREAM', 95, 2, 80, ice, 342)
  c.restore()
}

// Keep sleeves recognizable when only a subset of the recordings is installed.
const sleeveColors: Record<string, [string, string, string]> = {
  'blakk-blade': ['#180e32', '#d41947', '#ffbd55'],
  'cucumber-pudding': ['#00826b', '#c0f749', '#ffef9d'],
  'cd-love': ['#8923a0', '#ff558d', '#ffc1df'],
  'kaze-midnight': ['#160945', '#1453c9', '#6bffff'],
  'kaze-ignition': ['#44104c', '#fa3643', '#ffe19a'],
  'midnight-cruise': ['#151049', '#135ed4', '#9afcff'],
  'cross-the-line': ['#290463', '#676aff', '#62ffcc'],
  'sora-ni-sasagu-live': ['#82246d', '#f68440', '#ffefba'],
  'cucumber-pudding-aya': ['#ca1967', '#fba899', '#fff9a6'],
  'move-on': ['#280606', '#ab3c00', '#fff2b7'],
  'rain-song': ['#122c64', '#5899cb', '#9afff4'],
  rip: ['#1a234b', '#736482', '#f1eaff'],
  'sora-ni-sasagu': ['#225a91', '#f99591', '#fff3d3'],
  'towa-no-uta': ['#28259a', '#af82ff', '#fff0c8'],
  'wake-up-the-dead': ['#2c1036', '#9617cb', '#c0ff8c'],
  'woman-from-mars': ['#711331', '#d75121', '#ffbc78'],
}
export function sleeve(c: Pen, x: number, y: number, size: number, id: string) {
  c.save()
  c.translate(x, y)
  c.scale(size / 160, size / 160)
  const night = ['red-moon', 'Street', 'kaze-midnight', 'midnight-cruise', 'sora-ni-sasagu', 'move-on'].includes(id)
  const [start, end, accent] =
    sleeveColors[id] ?? (night ? ['#3e123a', '#ff4262', '#ff9367'] : ['#032669', '#1bdfd0', aqua])
  const sky = c.createLinearGradient(0, 0, 120, 160)
  sky.addColorStop(0, start)
  sky.addColorStop(1, end)
  plate(c, 0, 0, 160, 160, sky)
  c.translate(80, 80)
  c.fillStyle = night ? accent : ink
  c.beginPath()
  c.arc(0, -7, 59, 0, Math.PI * 2)
  c.fill()
  if (night) {
    for (let i = 0; i < 10; i++) plate(c, -70, 3 + i * 6, 140, 2, end)
    for (let i = 0; i < 16; i++) {
      const top = Math.round(25 * Math.sin(i * 5) + 25)
      plate(c, i * 10 - 80, top, 11, 80 - top, ink)
      plate(c, i * 10 - 78, top + 4, 4, 3, '#ffbd72')
    }
    plate(c, -45, -26, 3, 64, ink)
    plate(c, -51, 0, 15, 9, ink)
  } else if (id === 'rain-song') {
    c.strokeStyle = accent
    c.lineWidth = 3
    for (const r of [19, 36, 51]) {
      c.beginPath()
      c.ellipse(0, 29, r, r / 4, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = accent
    c.beginPath()
    c.moveTo(0, -52)
    c.bezierCurveTo(-63, 30, 63, 30, 0, -52)
    c.fill()
  } else if (['blakk-blade', 'cross-the-line', 'wake-up-the-dead', 'kaze-ignition'].includes(id)) {
    c.rotate(0.49)
    for (let i = -1; i <= 1; i++) {
      const offset = i * 26
      c.fillStyle = i === 0 ? ice : accent
      c.beginPath()
      c.moveTo(offset + 4, -74)
      c.lineTo(offset - 11, 11)
      c.lineTo(offset + 6, -3)
      c.lineTo(offset - 5, 75)
      c.lineTo(offset + 17, -22)
      c.lineTo(offset, -6)
      c.closePath()
      c.fill()
    }
  } else if (['cd-love', 'cucumber-pudding', 'cucumber-pudding-aya'].includes(id)) {
    c.strokeStyle = accent
    c.lineWidth = 3
    for (const r of [24, 35, 43, 51]) {
      c.beginPath()
      c.arc(0, -7, r, 0, Math.PI * 2)
      c.stroke()
    }
    text(c, '♥', 0, -5, 32, end, 35, true)
  } else {
    c.rotate(-0.48)
    c.strokeStyle = accent
    c.lineWidth = 2
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.ellipse(0, 0, 78 - i * 7, 19 + i * 7, i * 0.28, 0, Math.PI * 2)
      c.stroke()
    }
    plate(c, -13, -13, 26, 26, ice, 13)
    plate(c, 48, -23, 15, 15, rose, 8)
  }
  c.restore()
}

export function direction(label: string, angle: number) {
  const c = surface(1024, 320)
  plate(c, 0, 0, 1024, 320, '#30394a')
  plate(c, 7, 7, 1010, 306, ink, 16)
  plate(c, 17, 17, 990, 286, aqua, 10)
  plate(c, 22, 22, 980, 276, '#081322', 8)
  for (let i = 0; i < 8; i++) plate(c, 52 + 19 * i, 44, 12, 12, rose)
  text(c, 'ASAKUSA   /   LIVE HOUSE', 232, 51, 25, mist)
  c.save()
  c.translate(62, 135)
  c.scale(1.39, 1.39)
  brand(c, 0, 0)
  c.restore()
  text(c, '無料試聴　' + label, 58, 245, 48, ice, 625)
  c.translate(848, 160)
  c.rotate(angle)
  c.shadowColor = rose
  c.shadowBlur = 28
  c.strokeStyle = rose
  c.lineWidth = 35
  c.beginPath()
  c.moveTo(-109, 0)
  c.lineTo(97, 0)
  c.moveTo(7, -91)
  c.lineTo(98, 0)
  c.lineTo(7, 91)
  c.stroke()
  return c.canvas
}
