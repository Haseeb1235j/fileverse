'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform, useInView, animate } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ErrorState, FeaturedProductCard, FeaturedProductCardSkeleton, Stars } from '@/components/fileverse/shared'
import { RainOverlay } from '@/components/fileverse/RainOverlay'
import { apiGet } from '@/lib/apiClient'
import type { Product } from '@/lib/types'
import {
  Sparkles, Store, ShieldCheck, CreditCard, Rocket, Users,
  FileText, Code, Palette, Briefcase, GraduationCap, ArrowRight, Quote,
  Download, Star, BadgeCheck, TrendingUp, Package,
} from 'lucide-react'
import { CATEGORIES } from '@/lib/categories'

/* ═══════════════════════════════════════════════════════════════════════
   HERO — "Digital Silk"
   Luminous fabric ribbons flow behind the headline like silk in zero
   gravity. They bend toward the visitor's cursor, and a soft light lens
   follows the pointer. Below the fold the page becomes a scroll story:
   parallax hero exit, a self-drawing journey thread, counting stats,
   and holographic tilt cards.
   ═══════════════════════════════════════════════════════════════════════ */

type Role = 'both' | 'buyer' | 'seller'

interface MarketplaceStats {
  products: number
  sellers: number
  sales: number
  averageRating: number | null
}

const ROLE_CONTENT: Record<Role, {
  pill: string
  h1a: string
  h1b: string
  sub: React.ReactNode
  primary: { label: string; to: string }
  secondary: { label: string; to: string }
}> = {
  both: {
    pill: 'For everyone',
    h1a: 'Create once.',
    h1b: 'Sell everywhere.',
    sub: <>FileVerse is the marketplace for templates, AI prompts, ebooks, code kits, and courses.
      Every listing is reviewed, every download is licensed and secure — and sellers keep{' '}
      <span className="text-foreground font-semibold">85% of every sale</span>.</>,
    primary: { label: 'Explore marketplace', to: '/marketplace' },
    secondary: { label: "Start selling — it's free", to: '/signup' },
  },
  buyer: {
    pill: 'For buyers',
    h1a: 'Stop building from zero.',
    h1b: 'Buy it ready-made.',
    sub: <>Reviewed templates, prompts, code kits, and courses from real creators — licensed,
      securely delivered, and saved in your library <span className="text-foreground font-semibold">forever</span>.</>,
    primary: { label: 'Browse products', to: '/marketplace' },
    secondary: { label: 'Create free account', to: '/signup' },
  },
  seller: {
    pill: 'For sellers',
    h1a: 'Your knowledge.',
    h1b: 'Your store. Your 85%.',
    sub: <>Open a free storefront and upload once. FileVerse handles secure delivery, licenses,
      and receipts — you watch the <span className="text-foreground font-semibold">earnings dashboard</span>.</>,
    primary: { label: "Start selling — it's free", to: '/signup' },
    secondary: { label: 'See the marketplace', to: '/marketplace' },
  },
}

const ROLE_ORDER: Role[] = ['both', 'buyer', 'seller']

// ── "Digital Silk" canvas — flowing luminous ribbons, cursor-aware ──
function SilkCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0, h = 0, raf = 0, t = 0

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width; h = r.height
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Theme colors — silk recolors live when the theme changes
    const hexRgb = (hex: string): [number, number, number] | null => {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
      if (!m) return null
      const n = parseInt(m[1], 16)
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    }
    let c1: [number, number, number] = [124, 58, 237]
    let c2: [number, number, number] = [8, 145, 178]
    let lightTheme = false
    const readTheme = () => {
      const cs = getComputedStyle(document.documentElement)
      c1 = hexRgb(cs.getPropertyValue('--fv-g1')) || c1
      c2 = hexRgb(cs.getPropertyValue('--fv-g2')) || c2
      lightTheme = !document.documentElement.classList.contains('dark')
    }
    readTheme()
    const mo = new MutationObserver(readTheme)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    // Cursor with lag — the silk leans, it doesn't snap
    const mouse = { x: w * 0.5, y: h * 0.45, lx: w * 0.5, ly: h * 0.45 }
    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect()
      mouse.x = e.clientX - r.left
      mouse.y = e.clientY - r.top
    }
    window.addEventListener('mousemove', onMove)

    // Three silk ribbons — layered sine waves with independent drift
    const RIBBONS = [
      { yb: 0.36, a1: 0.105, f1: 1.1, a2: 0.045, f2: 2.4, sp: 0.010, wd: 0.150, dir: 1 },
      { yb: 0.56, a1: 0.130, f1: 0.85, a2: 0.038, f2: 3.0, sp: -0.007, wd: 0.105, dir: -1 },
      { yb: 0.72, a1: 0.080, f1: 1.35, a2: 0.055, f2: 1.9, sp: 0.006, wd: 0.075, dir: 1 },
    ]
    const STEPS = 64
    const TAU = Math.PI * 2

    // Slow-rising light dust for depth (specks, not a network)
    const dust = Array.from({ length: 30 }, () => ({
      x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.4, s: 0.0004 + Math.random() * 0.0008,
    }))

    const draw = () => {
      t += 1
      mouse.lx += (mouse.x - mouse.lx) * 0.05
      mouse.ly += (mouse.y - mouse.ly) * 0.05

      ctx.clearRect(0, 0, w, h)
      const alpha = lightTheme ? 0.09 : 0.14
      ctx.globalCompositeOperation = lightTheme ? 'source-over' : 'lighter'

      for (const rb of RIBBONS) {
        const ph = t * rb.sp
        const top: [number, number][] = []
        const bot: [number, number][] = []
        for (let i = 0; i <= STEPS; i++) {
          const u = i / STEPS
          const x = u * w
          // cursor influence: silk bends toward the pointer, strongest nearby
          const dx = (x - mouse.lx) / w
          const lens = Math.exp(-dx * dx * 16) * ((mouse.ly / h) - rb.yb) * h * 0.10 * rb.dir
          const y = h * rb.yb
            + Math.sin(u * rb.f1 * TAU + ph) * h * rb.a1
            + Math.sin(u * rb.f2 * TAU - ph * 1.6) * h * rb.a2
            + lens
          const wd = h * rb.wd * (0.55 + 0.45 * Math.sin(u * 3.2 + ph * 1.3))
          top.push([x, y - wd / 2])
          bot.push([x, y + wd / 2])
        }
        const grad = ctx.createLinearGradient(0, 0, w, 0)
        grad.addColorStop(0, `rgba(${c1[0]},${c1[1]},${c1[2]},0)`)
        grad.addColorStop(0.22, `rgba(${c1[0]},${c1[1]},${c1[2]},${alpha})`)
        grad.addColorStop(0.78, `rgba(${c2[0]},${c2[1]},${c2[2]},${alpha})`)
        grad.addColorStop(1, `rgba(${c2[0]},${c2[1]},${c2[2]},0)`)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.moveTo(top[0][0], top[0][1])
        for (const [x, y] of top) ctx.lineTo(x, y)
        for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1])
        ctx.closePath()
        ctx.fill()
      }

      // dust — faint rising specks
      ctx.globalCompositeOperation = 'source-over'
      for (const d of dust) {
        d.y -= d.s
        if (d.y < -0.02) { d.y = 1.02; d.x = Math.random() }
        const col = d.x < 0.5 ? c1 : c2
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${lightTheme ? 0.18 : 0.28})`
        ctx.beginPath()
        ctx.arc(d.x * w, d.y * h, d.r, 0, TAU)
        ctx.fill()
      }

      // light lens following the cursor
      const lensGrad = ctx.createRadialGradient(mouse.lx, mouse.ly, 0, mouse.lx, mouse.ly, 280)
      lensGrad.addColorStop(0, `rgba(${c1[0]},${c1[1]},${c1[2]},${lightTheme ? 0.05 : 0.07})`)
      lensGrad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = lensGrad
      ctx.fillRect(0, 0, w, h)

      if (!reduced) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
      mo.disconnect()
    }
  }, [])

  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />
}

// ── Holographic tilt — cards lean toward the cursor in 3D ──
function Tilt({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tr, setTr] = useState('')
  return (
    <div
      ref={ref}
      className={className}
      style={{
        transform: tr || 'perspective(900px) rotateX(0deg) rotateY(0deg)',
        transition: tr ? 'transform 130ms ease-out' : 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
        willChange: 'transform',
      }}
      onMouseMove={(e) => {
        const r = ref.current?.getBoundingClientRect()
        if (!r) return
        const px = (e.clientX - r.left) / r.width - 0.5
        const py = (e.clientY - r.top) / r.height - 0.5
        setTr(`perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`)
      }}
      onMouseLeave={() => setTr('')}
    >
      {children}
    </div>
  )
}

// ── Numbers that count up when they enter the viewport ──
function CountUp({ value, prefix = '', suffix = '', decimals = 0 }: { value: number; prefix?: string; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(v),
    })
    return () => controls.stop()
  }, [inView, value])
  return (
    <span ref={ref}>
      {prefix}{display.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}
    </span>
  )
}

// ── Floating marketplace activity chips ──
function ActivityChip({ icon, title, sub, className, delay, floatDelay }: {
  icon: React.ReactNode; title: string; sub: string; className: string; delay: number; floatDelay: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay }}
      className={`absolute hidden lg:flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl glass-card fv-float ${className}`}
      style={{ animationDelay: floatDelay }}
      aria-hidden="true"
    >
      <span className="w-8 h-8 rounded-lg fv-gradient-primary flex items-center justify-center flex-shrink-0">{icon}</span>
      <span className="text-left">
        <span className="block text-xs font-semibold leading-tight">{title}</span>
        <span className="block text-[10px] text-muted-foreground leading-tight mt-0.5">{sub}</span>
      </span>
    </motion.div>
  )
}

const heroStagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
}
const rise = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] as const } },
}

function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay }}
    >
      {children}
    </motion.div>
  )
}

export function LandingPage({ navigate }: { navigate: (to: string) => void }) {
  const [featured, setFeatured] = useState<Product[] | null>(null)
  const [featuredError, setFeaturedError] = useState<string | null>(null)
  const [stats, setStats] = useState<MarketplaceStats | null>(null)
  const [role, setRole] = useState<Role>('both')
  const [userPicked, setUserPicked] = useState(false)

  const loadFeatured = () => {
    setFeatured(null)
    setFeaturedError(null)
    apiGet<{ products: Product[] }>('/api/products/featured')
      .then((d) => setFeatured(d.products))
      .catch((e) => setFeaturedError(e instanceof Error ? e.message : 'Could not load products.'))
  }

  useEffect(() => {
    loadFeatured()
    apiGet<MarketplaceStats>('/api/stats').then(setStats).catch(() => setStats(null))
  }, [])

  // Auto-cycle audiences until the visitor chooses one
  useEffect(() => {
    if (userPicked) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => {
      setRole((r) => ROLE_ORDER[(ROLE_ORDER.indexOf(r) + 1) % ROLE_ORDER.length])
    }, 4600)
    return () => clearInterval(t)
  }, [userPicked])

  // Scroll story: the hero sinks away as you scroll past it
  const { scrollY } = useScroll()
  const heroOpacity = useTransform(scrollY, [0, 480], [1, 0.1])
  const heroScale = useTransform(scrollY, [0, 480], [1, 0.955])
  const heroShift = useTransform(scrollY, [0, 480], [0, 70])

  // Journey thread through "How it works"
  const journeyRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress: journeyProgress } = useScroll({
    target: journeyRef,
    offset: ['start 0.85', 'end 0.55'],
  })
  const threadDraw = useTransform(journeyProgress, [0, 1], [0, 1])
  const orbLeft = useTransform(journeyProgress, [0, 1], ['8%', '92%'])

  return (
    <div>
      {/* Realistic rain over the whole page (fixed, click-through, motion-safe) */}
      <RainOverlay />

      {/* ── HERO — Digital Silk ── */}
      <section className="relative overflow-hidden">
        {/* Theme aurora base */}
        <div className="absolute -top-40 -right-20 w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none fv-pulse-glow" style={{ background: 'var(--fv-aura-1)' }} />
        <div className="absolute -bottom-40 -left-20 w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none fv-pulse-glow" style={{ background: 'var(--fv-aura-2)', animationDelay: '1.5s' }} />

        {/* Flowing silk ribbons + light lens */}
        <SilkCanvas />

        {/* Floating marketplace activity — buyers AND sellers, live */}
        <motion.div style={{ opacity: heroOpacity }} className="absolute inset-0 pointer-events-none">
          <ActivityChip icon={<TrendingUp size={14} className="text-white" />} title="Payment received" sub="+ ₹846 · seller earnings" className="left-[6%] top-[24%]" delay={1.1} floatDelay="0s" />
          <ActivityChip icon={<Download size={14} className="text-white" />} title="resume-pack.zip" sub="secure download delivered" className="right-[6%] top-[30%]" delay={1.3} floatDelay="1.2s" />
          <ActivityChip icon={<Star size={14} className="text-white" />} title="★★★★★ new review" sub="“exactly what I needed”" className="left-[10%] bottom-[16%]" delay={1.5} floatDelay="2.1s" />
          <ActivityChip icon={<BadgeCheck size={14} className="text-white" />} title="License issued" sub="commercial · lifetime" className="right-[9%] bottom-[20%]" delay={1.7} floatDelay="0.7s" />
        </motion.div>

        <motion.div
          style={{ opacity: heroOpacity, scale: heroScale, y: heroShift }}
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-24 sm:pt-24 sm:pb-32 relative"
        >
          <motion.div className="text-center max-w-3xl mx-auto" variants={heroStagger} initial="hidden" animate="show">

            {/* Audience switcher — the hero rewrites itself for each side */}
            <motion.div variants={rise} className="inline-flex items-center p-1 rounded-full glass border border-white/10 gap-0.5 mb-8 backdrop-blur-md">
              {ROLE_ORDER.map((r) => (
                <button
                  key={r}
                  onClick={() => { setRole(r); setUserPicked(true) }}
                  className={`relative px-4 py-1.5 text-xs font-medium rounded-full transition-colors duration-300 ${role === r ? 'text-white' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {role === r && (
                    <motion.span
                      layoutId="role-pill"
                      className="absolute inset-0 rounded-full fv-gradient-primary"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="relative">{ROLE_CONTENT[r].pill}</span>
                </button>
              ))}
            </motion.div>

            {/* Morphing headline block — all three variants stay mounted in the
                same grid cell, so the container height NEVER changes and the
                page stays perfectly stable while the content cross-morphs. */}
            <motion.div variants={rise}>
              <div className="grid">
                {ROLE_ORDER.map((r) => {
                  const c = ROLE_CONTENT[r]
                  const active = role === r
                  return (
                    <motion.div
                      key={r}
                      className="[grid-area:1/1]"
                      initial={false}
                      animate={active
                        ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                        : { opacity: 0, y: 12, filter: 'blur(6px)' }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      style={{ pointerEvents: active ? 'auto' : 'none' }}
                      aria-hidden={!active}
                    >
                      <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">
                        {c.h1a}
                        <br />
                        <span className="gradient-text">{c.h1b}</span>
                      </h1>
                      <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                        {c.sub}
                      </p>
                      <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                        <Button
                          size="lg"
                          tabIndex={active ? 0 : -1}
                          onClick={() => navigate(c.primary.to)}
                          className="gap-2 fv-gradient-primary btn-shine border-0 h-12 px-7 text-base font-semibold active:scale-[0.98] transition-transform"
                        >
                          {c.primary.label} <ArrowRight size={16} />
                        </Button>
                        <Button
                          size="lg"
                          variant="outline"
                          tabIndex={active ? 0 : -1}
                          onClick={() => navigate(c.secondary.to)}
                          className="h-12 px-7 text-base border-white/15 hover:border-primary/40 hover:bg-primary/5 backdrop-blur-sm"
                        >
                          {c.secondary.label}
                        </Button>
                      </div>
                      {/* Trust chips live inside each variant so the gap below the
                          buttons is identical for every audience (no jump). */}
                      <div className="mt-10 flex items-center justify-center gap-6 text-xs text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-400" /> Licensed, secure downloads</span>
                        <span className="flex items-center gap-1.5"><CreditCard size={14} className="text-cyan-400" /> Sellers keep 85%</span>
                        <span className="flex items-center gap-1.5"><Users size={14} className="text-violet-400" /> Every listing reviewed</span>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </section>

      {/* CATEGORIES — staggered pop-in on scroll */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CATEGORIES.slice(0, 12).map((c, i) => (
            <motion.button
              key={c.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: (i % 6) * 0.06 }}
              onClick={() => navigate(`/marketplace?category=${c.id}`)}
              className="holo-card p-4 text-left glow-border transition group"
            >
              <div className="text-2xl mb-2 opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-transform duration-300">
                <CategoryIcon name={c.icon} />
              </div>
              <div className="text-sm font-medium leading-tight">{c.name}</div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* FEATURED PRODUCTS — premium curated grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <Reveal>
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2.5 text-[11px] font-semibold text-primary/80 uppercase tracking-[0.22em] mb-3">
                <span className="h-px w-6 bg-gradient-to-r from-transparent to-primary/60" />
                Curated selection
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Featured products</h2>
              <p className="text-muted-foreground mt-2 max-w-md leading-relaxed">
                Hand-picked, top-rated digital products — reviewed and ready to download.
              </p>
            </div>
            <button
              onClick={() => navigate('/marketplace')}
              className="group hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 text-sm font-medium bg-white/[0.02] hover:border-primary/40 hover:bg-primary/[0.06] transition-all duration-300"
            >
              View all
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform duration-300" />
            </button>
          </div>
        </Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredError
            ? <div className="col-span-full"><ErrorState message={featuredError} onRetry={loadFeatured} /></div>
            : !featured
            ? Array.from({ length: 4 }).map((_, i) => <FeaturedProductCardSkeleton key={i} />)
            : featured.length === 0
              ? <p className="text-muted-foreground col-span-full text-center py-12">No featured products yet.</p>
              : featured.slice(0, 4).map((p, i) => (
                <Reveal key={p.id} delay={i * 0.08}>
                  <FeaturedProductCard product={p} onClick={() => navigate(`/product/${p.slug}`)} />
                </Reveal>
              ))}
        </div>
        {/* mobile view all */}
        <div className="mt-8 sm:hidden">
          <Button variant="outline" className="w-full h-11 rounded-full" onClick={() => navigate('/marketplace')}>
            View all products <ArrowRight size={15} className="ml-1" />
          </Button>
        </div>
      </section>

      {/* FOR CREATORS — stats count up from zero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <Reveal>
          <Card className="glass-card p-8 sm:p-12">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <Badge variant="outline" className="mb-3 border-cyan-400/40 text-cyan-200 bg-cyan-500/10">
                  <Store size={12} className="mr-1" /> For sellers
                </Badge>
                <h2 className="text-3xl font-bold mb-3">Turn your knowledge into a business.</h2>
                <p className="text-muted-foreground mb-5">
                  Open a free storefront, upload your digital products, track your earnings,
                  create affiliate links, and grow your audience — all in one premium dashboard.
                </p>
                <ul className="space-y-2 text-sm mb-6">
                  {[
                    'Your own branded store page and product studio',
                    'Real-time earnings, sales, and download stats',
                    'Affiliate program with custom commissions',
                    'Trust & safety review on every submission',
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <ShieldCheck size={14} className="text-emerald-400" /> {f}
                    </li>
                  ))}
                </ul>
                <Button onClick={() => navigate('/signup')} className="gap-2 fv-gradient-primary border-0">
                  Open your store <ArrowRight size={14} />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Tilt><StatTile label="Products live" value={stats ? <CountUp value={stats.products} /> : '—'} icon={<Package size={18} />} accent="violet" /></Tilt>
                <Tilt><StatTile label="Total sales" value={stats ? <CountUp value={stats.sales} /> : '—'} icon={<Rocket size={18} />} accent="cyan" /></Tilt>
                <Tilt><StatTile label="Avg rating" value={stats?.averageRating ? <><CountUp value={stats.averageRating} decimals={1} /> ★</> : '—'} icon={<Sparkles size={18} />} accent="emerald" /></Tilt>
                <Tilt><StatTile label="Active sellers" value={stats ? <CountUp value={stats.sellers} /> : '—'} icon={<Store size={18} />} accent="amber" /></Tilt>
              </div>
            </div>
          </Card>
        </Reveal>
      </section>

      {/* HOW IT WORKS — the journey thread draws itself as you scroll */}
      <section ref={journeyRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-12 relative">
        <Reveal>
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold">How FileVerse works</h2>
            <p className="text-muted-foreground mt-2">A safe, fast, premium experience for buyers and sellers.</p>
          </div>
        </Reveal>

        {/* The journey thread — draws from Discover to Download while scrolling */}
        <div className="absolute left-0 right-0 top-[152px] hidden md:block pointer-events-none" aria-hidden="true">
          <svg className="w-full h-3 overflow-visible">
            <defs>
              <linearGradient id="fv-thread" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--fv-g1)" />
                <stop offset="100%" stopColor="var(--fv-g2)" />
              </linearGradient>
            </defs>
            <motion.line
              x1="8%" y1="6" x2="92%" y2="6"
              stroke="url(#fv-thread)" strokeWidth="2" strokeLinecap="round"
              style={{ pathLength: threadDraw, opacity: 0.55 }}
            />
          </svg>
          {/* Traveling energy orb riding the thread */}
          <motion.div
            className="absolute -top-[3px] w-3 h-3 rounded-full"
            style={{ left: orbLeft, background: 'var(--fv-g2)', boxShadow: '0 0 14px var(--fv-glow), 0 0 28px var(--fv-glow)' }}
          />
        </div>

        <div className="grid md:grid-cols-3 gap-6 relative">
          {[
            { n: '01', t: 'Discover', d: 'Search and filter across 18+ categories. Reviewed listings, secure-download badges, and ratings help you buy with confidence.' },
            { n: '02', t: 'Checkout', d: 'Pay securely and get instant access. Your order, receipt, and license certificate are created automatically the moment payment completes.' },
            { n: '03', t: 'Download', d: 'Your library is always available. Files are delivered through secure, expiring download links — private files are never publicly exposed.' },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 0.12}>
              <Tilt>
                <Card className="glass-card fv-lift p-7 h-full">
                  <div className="text-3xl font-bold gradient-text w-fit">{s.n}</div>
                  <h3 className="text-lg font-semibold mt-3">{s.t}</h3>
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{s.d}</p>
                </Card>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {/* TESTIMONIAL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <Reveal>
          <Card className="glass-card p-8 sm:p-10 relative overflow-hidden">
            <Quote size={120} className="absolute -top-4 -right-4 text-primary/5" />
            <div className="relative">
              <Stars rating={5} size={18} />
              <p className="mt-4 text-lg sm:text-xl leading-relaxed max-w-3xl">
                &ldquo;FileVerse gave me a polished storefront, licensed downloads, and an affiliate program in a single weekend.
                My first product crossed 50 sales in three weeks.&rdquo;
              </p>
              <div className="mt-5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full fv-gradient-primary flex items-center justify-center font-bold">
                  H
                </div>
                <div>
                  <div className="font-semibold">Haseeb Rahman</div>
                  <div className="text-xs text-muted-foreground">Founder, Haseeb Digital Labs</div>
                </div>
              </div>
            </div>
          </Card>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 pb-20">
        <Reveal>
          <Card className="glass-card p-10 text-center relative overflow-hidden">
            <div className="absolute inset-0 pointer-events-none opacity-50" style={{ background: 'radial-gradient(600px 200px at 50% 0%, var(--fv-aura-1), transparent 70%)' }} />
            <div className="relative">
              <h2 className="text-3xl font-bold mb-3">Ready to ship your digital product?</h2>
              <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                Join FileVerse today. Open a free storefront, list your first product, and start earning.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button size="lg" onClick={() => navigate('/signup')} className="fv-gradient-primary btn-shine border-0">Create free account</Button>
                <Button size="lg" variant="outline" onClick={() => navigate('/marketplace')}>Browse marketplace</Button>
              </div>
            </div>
          </Card>
        </Reveal>
      </section>
    </div>
  )
}

function StatTile({ label, value, icon, accent }: { label: string; value: React.ReactNode; icon: React.ReactNode; accent: 'violet' | 'cyan' | 'emerald' | 'amber' }) {
  const map = {
    violet: 'from-violet-500/30 to-violet-500/5 text-violet-200',
    cyan: 'from-cyan-500/30 to-cyan-500/5 text-cyan-200',
    emerald: 'from-emerald-500/30 to-emerald-500/5 text-emerald-200',
    amber: 'from-amber-500/30 to-amber-500/5 text-amber-200',
  }
  return (
    <Card className="glass-card p-5">
      <div className={`inline-flex p-2 rounded-lg bg-gradient-to-br ${map[accent]} mb-3`}>{icon}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </Card>
  )
}

function CategoryIcon({ name }: { name: string }) {
  const map: Record<string, React.ReactNode> = {
    FileText: <FileText size={26} className="text-violet-300" />,
    Code: <Code size={26} className="text-cyan-300" />,
    Palette: <Palette size={26} className="text-fuchsia-300" />,
    Briefcase: <Briefcase size={26} className="text-emerald-300" />,
    GraduationCap: <GraduationCap size={26} className="text-amber-300" />,
    Sparkles: <Sparkles size={26} className="text-violet-300" />,
  }
  return map[name] || <Sparkles size={26} className="text-violet-300" />
}
