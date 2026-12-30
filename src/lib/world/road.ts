// FileVerse: what the 3D world and its filmed version have in common.

export interface World {
  /** Text on the shop's sign. */
  setName: (name: string) => void
  dispose: () => void
}

export interface WorldOptions {
  canvas: HTMLCanvasElement
  /** Position on the road: 0 is the first stop, LAST_STOP the final one. */
  getProgress: () => number
  /** Called when another stop becomes the nearest one. */
  onStop: (stop: number) => void
  /** Reports whether the canvas can be seen, so hidden frames are skipped. */
  isVisible: () => boolean
  fontFamily: string
  reducedMotion: boolean
}

export const LAST_STOP = 5
export const DEFAULT_SIGN = 'Your shop'
export const SIGN_WIDTH = 1024
export const SIGN_HEIGHT = 200

export const clampToRoad = (n: number) => Math.max(0, Math.min(LAST_STOP, n))

/** Each stop holds for a moment instead of sliding straight past. */
export function holdAtStops(position: number) {
  const whole = Math.floor(position)
  const t = Math.max(0, Math.min(1, (position - whole - 0.12) / 0.76))
  return whole + t * t * (3 - 2 * t)
}

export function drawSign(canvas: HTMLCanvasElement, text: string, fontFamily: string) {
  canvas.width = SIGN_WIDTH
  canvas.height = SIGN_HEIGHT
  const c = canvas.getContext('2d')
  if (!c) return
  c.fillStyle = '#0d2c44'
  c.fillRect(0, 0, SIGN_WIDTH, SIGN_HEIGHT)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  let size = 128
  do {
    c.font = `${size}px ${fontFamily}`
    size -= 4
  } while (size > 30 && c.measureText(text).width > 940)
  c.fillText(text, SIGN_WIDTH / 2, 106)
}
