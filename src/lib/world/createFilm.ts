// FileVerse: the home page's world for browsers without WebGL.
// The same scene, photographed at 24 angles between every two stops and played
// back by scrolling. Snow and the shop's sign are drawn live on top.
import { clampToRoad, DEFAULT_SIGN, drawSign, holdAtStops, LAST_STOP, SIGN_HEIGHT, SIGN_WIDTH, type World, type WorldOptions } from './road'

interface Film {
  frames: number
  width: number
  height: number
  /** Per frame, the sign's top left, top right and bottom left corner in pixels. */
  signs: ([number, number, number, number, number, number] | null)[]
}

const FLAKES = 110

export async function createFilm({ canvas, getProgress, onStop, isVisible, fontFamily, reducedMotion }: WorldOptions): Promise<World> {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas')

  const folder = `/world/${window.innerWidth / window.innerHeight < 0.95 ? 'tall' : 'wide'}`
  const response = await fetch(`${folder}/film.json`)
  if (!response.ok) throw new Error('No film')
  const film: Film = await response.json()

  const images: (HTMLImageElement | undefined)[] = []
  let disposed = false
  const load = async (i: number) => {
    const image = new Image()
    image.src = `${folder}/${i}.webp`
    await image.decode()
    images[i] = image
  }
  await load(0)
  // Coarse steps first, so the globe turns at once and gets smoother as it loads.
  const queue: number[] = []
  for (const step of [12, 6, 3, 1]) {
    for (let i = 0; i < film.frames; i += step) if (i && !queue.includes(i)) queue.push(i)
  }
  const worker = async () => {
    while (queue.length && !disposed) await load(queue.shift()!).catch(() => {})
  }
  for (let i = 0; i < 6; i++) void worker()

  const nearestLoaded = (wanted: number) => {
    for (let away = 0; away < film.frames; away++) {
      if (images[wanted - away]) return wanted - away
      if (images[wanted + away]) return wanted + away
    }
    return 0
  }

  const sign = document.createElement('canvas')
  let signText = DEFAULT_SIGN
  drawSign(sign, signText, fontFamily)
  document.fonts.load(`80px ${fontFamily}`).then(() => drawSign(sign, signText, fontFamily)).catch(() => {})

  const flakes = Array.from({ length: FLAKES }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 1 + (i % 3) * 0.6, speed: 0.03 + (i % 5) * 0.008 }))

  let current = clampToRoad(getProgress())
  let stop = -1
  let last = 0
  let request = 0

  const frame = (ms: number) => {
    request = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (ms - last) / 1000)
    last = ms
    if (!isVisible()) return

    const goal = holdAtStops(clampToRoad(getProgress()))
    current += (goal - current) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6))
    const nearest = Math.round(current)
    if (nearest !== stop) onStop((stop = nearest))

    const ratio = Math.min(window.devicePixelRatio, 1.5)
    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    // Cover the canvas, keeping the globe (right of the middle) in view.
    const i = nearestLoaded(Math.round((current / LAST_STOP) * (film.frames - 1)))
    const scale = Math.max(width / film.width, height / film.height)
    const left = (width - film.width * scale) * 0.66
    const top = height - film.height * scale
    context.setTransform(scale, 0, 0, scale, left, top)
    context.drawImage(images[i]!, 0, 0, film.width, film.height)

    const corners = film.signs[i]
    if (corners) {
      const [x0, y0, x1, y1, x2, y2] = corners
      context.transform((x1 - x0) / SIGN_WIDTH, (y1 - y0) / SIGN_WIDTH, (x2 - x0) / SIGN_HEIGHT, (y2 - y0) / SIGN_HEIGHT, x0, y0)
      context.drawImage(sign, 0, 0)
    }

    context.setTransform(1, 0, 0, 1, 0, 0)
    context.fillStyle = '#ffffff'
    for (const flake of flakes) {
      if (!reducedMotion) flake.y = (flake.y + flake.speed * dt * 2) % 1
      context.beginPath()
      context.arc(flake.x * width, flake.y * height, flake.r * ratio, 0, Math.PI * 2)
      context.fill()
    }
  }
  request = requestAnimationFrame(frame)

  return {
    setName(name) {
      signText = name.trim() || DEFAULT_SIGN
      drawSign(sign, signText, fontFamily)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(request)
    },
  }
}
