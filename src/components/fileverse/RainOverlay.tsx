'use client'

/**
 * FileVerse — realistic rain overlay.
 *
 * A single fixed, pointer-events:none canvas over the whole page (so it rains
 * on every section, button and card as you scroll — not just empty space).
 *
 * Three layers, tuned for realism:
 *  1. Angled falling rain with depth parallax + motion blur (rain in the air).
 *  2. Water beads that cling to the "glass", grow, then slide down leaving wet
 *     trails — this is what makes it feel like rain is ON the UI surfaces.
 *  3. Impact splashes along the bottom.
 *
 * Wind gusts slowly shift the fall angle so it never looks looped.
 * One rAF loop, a pre-rendered bead sprite (drawImage) for performance,
 * particle counts scale with viewport area, and reduced-motion renders nothing.
 */

import { useEffect, useRef } from 'react'

interface Drop { x: number; y: number; spd: number; len: number }
interface DropGroup { thick: number; alpha: number; splash: boolean; drops: Drop[] }
interface Bead { x: number; y: number; r: number; vy: number; slide: boolean; life: number; maxLife: number }
interface Splash { x: number; y: number; vx: number; vy: number; life: number }

export function RainOverlay() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Cap DPR at 1.5 — halves the per-frame clear/draw pixel work vs 2x with
    // no visible quality loss for thin rain.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let W = 0, H = 0, raf = 0
    // Rain leans down-right, so drops must spawn well off the LEFT edge to feed
    // the bottom-left of the screen (otherwise that corner stays dry).
    let leftPad = 0
    const mobile = window.innerWidth < 640

    // ── Pre-rendered water-bead sprite (drawn once, scaled per bead) ──
    const SP = 64
    const sprite = document.createElement('canvas')
    sprite.width = SP; sprite.height = SP
    const sctx = sprite.getContext('2d')!
    const cx = SP * 0.5, cy = SP * 0.5, R = SP * 0.44
    // dark bottom shadow (bead lenses light downward)
    sctx.beginPath(); sctx.arc(cx, cy + 2, R, 0, Math.PI * 2)
    sctx.fillStyle = 'rgba(20,35,60,0.20)'; sctx.fill()
    // body — cool translucent gradient, brighter top-left
    const g = sctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R)
    g.addColorStop(0, 'rgba(228,242,255,0.62)')
    g.addColorStop(0.55, 'rgba(170,200,240,0.30)')
    g.addColorStop(1, 'rgba(120,150,200,0.08)')
    sctx.beginPath(); sctx.arc(cx, cy, R, 0, Math.PI * 2)
    sctx.fillStyle = g; sctx.fill()
    // bright refraction rim (bottom-right)
    sctx.beginPath(); sctx.arc(cx, cy, R * 0.92, Math.PI * 0.05, Math.PI * 0.55)
    sctx.strokeStyle = 'rgba(255,255,255,0.45)'; sctx.lineWidth = SP * 0.03; sctx.stroke()
    // specular highlight (top-left)
    const hg = sctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, 0, cx - R * 0.4, cy - R * 0.45, R * 0.4)
    hg.addColorStop(0, 'rgba(255,255,255,0.85)')
    hg.addColorStop(1, 'rgba(255,255,255,0)')
    sctx.beginPath(); sctx.arc(cx - R * 0.4, cy - R * 0.45, R * 0.4, 0, Math.PI * 2)
    sctx.fillStyle = hg; sctx.fill()

    let groups: DropGroup[] = []
    const beads: Bead[] = []
    const splashes: Splash[] = []
    let maxBeads = 0

    const LAYERS = [
      { spd: [3.5, 6], lenMul: 1.8, thick: 0.9, a: [0.12, 0.22], dens: 8200 },  // far
      { spd: [6, 10], lenMul: 2.2, thick: 1.3, a: [0.22, 0.36], dens: 6200 },   // mid
      { spd: [10, 15], lenMul: 2.6, thick: 1.9, a: [0.34, 0.55], dens: 5400 },  // near
    ]

    const rand = (a: number, b: number) => a + Math.random() * (b - a)

    const build = () => {
      // Use the viewport directly — a canvas's layout can fall back to its
      // intrinsic attribute size, so measuring it is unreliable.
      W = window.innerWidth; H = window.innerHeight
      leftPad = Math.ceil(H * 0.6)   // covers the angled drift down the full height
      canvas.width = W * dpr; canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const area = W * H
      // Group drops by layer + 2 alpha buckets → only 6 stroke() calls per frame.
      groups = []
      for (const L of LAYERS) {
        // scale by the left-pad ratio so on-screen density stays constant
        const n = Math.min(560, Math.floor((area / (L.dens * (mobile ? 2.4 : 1))) * (1 + leftPad / W)))
        for (let b = 0; b < 2; b++) {
          const alpha = L.a[0] + (b === 0 ? 0.35 : 0.8) * (L.a[1] - L.a[0])
          const g: DropGroup = { thick: L.thick, alpha, splash: L.thick > 1.2, drops: [] }
          for (let i = 0; i < Math.floor(n / 2); i++) {
            const spd = rand(L.spd[0], L.spd[1])
            g.drops.push({ x: rand(-leftPad, W + 40), y: rand(-H, H), spd, len: spd * L.lenMul })
          }
          groups.push(g)
        }
      }
      maxBeads = Math.min(mobile ? 80 : 240, Math.floor(area / 8000))
    }
    build()
    window.addEventListener('resize', build)

    let t = 0
    const baseAngle = 0.28   // ~16° lean
    const gust = 0.09

    const spawnBead = (big: boolean) => {
      if (beads.length >= maxBeads) return
      const r = big ? rand(6, 13) : rand(1.8, 4)
      beads.push({ x: rand(0, W), y: rand(0, H), r, vy: 0, slide: big, life: 0, maxLife: big ? 100000 : rand(280, 620) })
    }
    // seed the glass so it already looks rained-on
    for (let i = 0; i < maxBeads * 0.6; i++) spawnBead(Math.random() < 0.22)

    const frame = () => {
      t += 1
      ctx.clearRect(0, 0, W, H)

      // ── falling rain (batched: one stroke per group) ──
      const ang = baseAngle + Math.sin(t * 0.006) * gust
      const sinA = Math.sin(ang), cosA = Math.cos(ang)
      ctx.lineCap = 'round'
      for (const g of groups) {
        ctx.strokeStyle = `rgba(198,220,255,${g.alpha})`
        ctx.lineWidth = g.thick
        ctx.beginPath()
        for (const d of g.drops) {
          d.x += d.spd * sinA
          d.y += d.spd * cosA
          if (g.splash && d.y >= H - 2 && Math.random() < 0.4 && splashes.length < 120) {
            for (let k = 0; k < 3; k++) splashes.push({ x: d.x, y: H - 1, vx: rand(-1.2, 1.2), vy: rand(-2.6, -0.8), life: rand(10, 20) })
          }
          // Rain only ever exits bottom or right (wind is always rightward),
          // so respawn across the full left-padded width for even coverage.
          if (d.y > H + 10 || d.x > W + 40) {
            d.y = rand(-30, -4); d.x = rand(-leftPad, W + 40)
          }
          ctx.moveTo(d.x, d.y)
          ctx.lineTo(d.x - d.len * sinA, d.y - d.len * cosA)
        }
        ctx.stroke()
      }

      // ── splashes ──
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i]
        s.vy += 0.22; s.x += s.vx; s.y += s.vy; s.life -= 1
        if (s.life <= 0 || s.y > H) { splashes.splice(i, 1); continue }
        ctx.fillStyle = `rgba(205,225,255,${Math.max(0, s.life / 22) * 0.5})`
        ctx.beginPath(); ctx.arc(s.x, s.y, 1.1, 0, Math.PI * 2); ctx.fill()
      }

      // ── glass beads ──
      // condensation: keep spawning small beads, occasional big sliding ones
      if (Math.random() < 0.45) spawnBead(false)
      if (Math.random() < 0.07) spawnBead(true)

      for (let i = beads.length - 1; i >= 0; i--) {
        const b = beads[i]
        b.life += 1
        // small beads occasionally grow big enough to start sliding
        if (!b.slide && b.r > 4 && Math.random() < 0.02) b.slide = true

        if (b.slide) {
          b.vy += 0.015 * b.r
          b.vy = Math.min(b.vy, b.r * 0.55)
          b.y += b.vy
          b.x += Math.sin((b.y + b.x) * 0.02) * 0.25 // faint wobble as it runs
          // leave a wet trail
          if (Math.random() < 0.5 && beads.length < maxBeads) {
            beads.push({ x: b.x + rand(-1, 1), y: b.y - b.r, r: rand(0.8, 1.7), vy: 0, slide: false, life: 0, maxLife: rand(120, 300) })
          }
          b.r *= 0.994
        }

        if (b.y > H + b.r || b.r < 0.6 || (!b.slide && b.life > b.maxLife)) { beads.splice(i, 1); continue }

        // fade in/out via life for static beads
        let alpha = 1
        if (!b.slide) {
          const fadeIn = Math.min(1, b.life / 25)
          const fadeOut = Math.min(1, (b.maxLife - b.life) / 60)
          alpha = Math.max(0, Math.min(fadeIn, fadeOut))
        }
        ctx.globalAlpha = alpha
        ctx.drawImage(sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2)
        ctx.globalAlpha = 1
      }

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', build)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      className="fixed inset-0 w-full h-full z-[60] pointer-events-none"
      aria-hidden="true"
      // Promote to its own GPU layer so scrolling the page underneath never
      // repaints the rain — this is what keeps scroll perfectly smooth.
      style={{ transform: 'translateZ(0)', willChange: 'transform', contain: 'paint' }}
    />
  )
}
