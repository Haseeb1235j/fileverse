'use client'

import { useEffect, useState, useRef } from 'react'

interface Props {
  name: string
  role: 'buyer' | 'seller' | 'admin'
  /** Called at the moment the screen is fully covered by the zooming logo —
   *  navigate here so the destination renders UNDERNEATH the overlay. */
  onReveal?: () => void
  /** Called when the reveal fade finishes — unmount the overlay here. */
  onComplete: () => void
}

const ROLE_LABELS: Record<string, string> = {
  buyer: 'Buyer',
  seller: 'Seller',
  admin: 'Admin',
}

const ROLE_COLORS: Record<string, { primary: string; secondary: string; glow: string }> = {
  buyer: { primary: '#22d3ee', secondary: '#06b6d4', glow: 'rgba(34, 211, 238, 0.6)' },
  seller: { primary: '#c084fc', secondary: '#a855f7', glow: 'rgba(192, 132, 252, 0.6)' },
  admin: { primary: '#fb7185', secondary: '#f43f5e', glow: 'rgba(251, 113, 133, 0.6)' },
}

/**
 * Cinematic login success animation — v2.
 *
 * Sequence (~4.6s):
 *  1. Fade in over starfield
 *  2. Energy rings converge
 *  3. Orb materializes with particle burst; progress ring starts drawing; orbiters spin up
 *  4. "ACCESS GRANTED" + name reveals letter-by-letter; role badge slides in
 *  5. Checkmark draws inside the orb; light sweep; progress ring completes
 *  6. The logo flies OUT OF THE SCREEN toward the viewer, covering everything;
 *     `onReveal` fires at full cover — the app navigates while hidden
 *  7. The overlay fades away, smoothly revealing the user's dashboard underneath
 *
 * Performance notes:
 *  - Canvas starfield mounts ONCE and reads phase from a ref (no restarts)
 *  - Only transform/opacity are animated (GPU-composited)
 */
export function LoginSuccessAnimation({ name, role, onReveal, onComplete }: Props) {
  const [phase, setPhase] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Use a ref for phase inside the canvas effect so it doesn't restart the animation
  const phaseRef = useRef(0)
  const colorsRef = useRef(ROLE_COLORS[role] || ROLE_COLORS.buyer)

  // Keep refs in sync with latest values (in useEffect, not during render)
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => {
    colorsRef.current = ROLE_COLORS[role] || ROLE_COLORS.buyer
  }, [role])

  const colors = ROLE_COLORS[role] || ROLE_COLORS.buyer
  const firstName = name.split(' ')[0]

  // Callbacks in refs so the timeline NEVER restarts when the parent re-renders
  // (navigation at onReveal re-renders the Shell, which recreates the callback
  // props — depending on them would restart all timers and replay the animation)
  const onRevealRef = useRef(onReveal)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onRevealRef.current = onReveal }, [onReveal])
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    timers.push(setTimeout(() => setPhase(1), 100))
    timers.push(setTimeout(() => setPhase(2), 500))
    timers.push(setTimeout(() => setPhase(3), 1000))
    timers.push(setTimeout(() => setPhase(4), 1600))
    timers.push(setTimeout(() => setPhase(5), 2700))
    timers.push(setTimeout(() => setPhase(6), 3400))                  // logo zooms out of the screen
    timers.push(setTimeout(() => onRevealRef.current?.(), 4050))       // screen fully covered → navigate now
    timers.push(setTimeout(() => setPhase(7), 4100))                   // fade overlay → dashboard revealed
    timers.push(setTimeout(() => onCompleteRef.current(), 4900))
    return () => timers.forEach(clearTimeout)
  }, []) // mount once — the sequence must play exactly one time

  // Starfield canvas — runs ONCE on mount, reads phase from ref (no restart)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w = canvas.width = window.innerWidth
    let h = canvas.height = window.innerHeight
    let raf = 0

    type Star = { x: number; y: number; z: number; px: number; py: number }
    const STARS = 260
    const stars: Star[] = []
    const resetStar = (s: Star, init = false) => {
      s.x = (Math.random() - 0.5) * w
      s.y = (Math.random() - 0.5) * h
      s.z = init ? Math.random() * w : w
      s.px = 0
      s.py = 0
    }
    for (let i = 0; i < STARS; i++) {
      const s = { x: 0, y: 0, z: 0, px: 0, py: 0 }
      resetStar(s, true)
      stars.push(s)
    }

    const onResize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    // Smoothly ramp warp speed instead of jumping (feels far more cinematic)
    let speed = 5
    const draw = () => {
      const currentPhase = phaseRef.current
      const currentColors = colorsRef.current

      const targetSpeed = currentPhase >= 6 ? 75 : currentPhase >= 5 ? 10 : 5
      speed += (targetSpeed - speed) * 0.08

      ctx.fillStyle = 'rgba(6, 6, 18, 0.28)'
      ctx.fillRect(0, 0, w, h)

      ctx.save()
      ctx.translate(w / 2, h / 2)

      const tint = currentPhase >= 5 ? currentColors.primary : '#ffffff'
      const rgb = hexToRgb(tint)

      for (const s of stars) {
        s.px = s.x / s.z * w
        s.py = s.y / s.z * h
        s.z -= speed
        if (s.z < 1) {
          resetStar(s)
          continue
        }
        const sx = s.x / s.z * w
        const sy = s.y / s.z * h
        const size = (1 - s.z / w) * 2.5
        const alpha = Math.min(1, (1 - s.z / w) * 1.5)

        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.85})`
        ctx.lineWidth = size
        ctx.beginPath()
        ctx.moveTo(s.px, s.py)
        ctx.lineTo(sx, sy)
        ctx.stroke()
      }
      ctx.restore()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, []) // Empty deps — runs once, reads phase from ref

  // Compute the transition shorthand value based on phase (NO non-shorthand props)
  // Phase 7 = the reveal: overlay fades away, dashboard is already rendered underneath.
  const containerTransition = phase === 0
    ? 'opacity 400ms ease-in'
    : phase >= 7
      ? 'opacity 750ms cubic-bezier(0.4, 0, 0.2, 1)'
      : 'none'

  // Progress ring geometry
  const RING_R = 66
  const RING_C = 2 * Math.PI * RING_R

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      style={{
        background: 'radial-gradient(ellipse at center, #0a0a1a 0%, #050510 60%, #000005 100%)',
        opacity: phase === 0 ? 0 : phase >= 7 ? 0 : 1,
        transition: containerTransition,
        pointerEvents: phase >= 7 ? 'none' : 'auto',
        willChange: 'opacity',
      }}
    >
      {/* Starfield canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Role-tinted aurora glow behind everything */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(600px 400px at 50% 42%, ${colors.primary}14, transparent 70%)`,
          opacity: phase >= 3 ? 1 : 0,
          transition: 'opacity 900ms ease',
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.6) 100%)' }}
      />

      {/* Center content */}
      <div className="relative flex flex-col items-center" style={{ zIndex: 10 }}>
        {/* Logo orb with energy rings */}
        <div className="relative" style={{ width: 160, height: 160 }}>
          {/* SVG progress ring — draws while the scene builds, completes at checkmark */}
          <svg
            className="absolute"
            width="160" height="160" viewBox="0 0 160 160"
            style={{ inset: 0, transform: 'rotate(-90deg)', opacity: phase >= 3 ? 1 : 0, transition: 'opacity 400ms' }}
          >
            <circle cx="80" cy="80" r={RING_R} fill="none" stroke={`${colors.primary}1e`} strokeWidth="2" />
            <circle
              cx="80" cy="80" r={RING_R} fill="none"
              stroke={colors.primary}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={RING_C}
              strokeDashoffset={phase >= 5 ? 0 : phase >= 3 ? RING_C * 0.25 : RING_C}
              style={{
                transition: phase >= 5
                  ? 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'stroke-dashoffset 1800ms cubic-bezier(0.4, 0, 0.4, 1)',
                filter: `drop-shadow(0 0 6px ${colors.glow})`,
              }}
            />
          </svg>

          {/* Outer rotating ring (counter-clockwise) */}
          <div
            className="absolute rounded-full"
            style={{
              inset: 10,
              border: `1px solid ${colors.primary}40`,
              borderTopColor: colors.primary,
              borderRightColor: `${colors.primary}80`,
              opacity: phase >= 2 ? 1 : 0,
              transform: phase >= 2 ? 'scale(1)' : 'scale(2.5)',
              transition: 'transform 700ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms',
              animation: phase >= 2 ? 'fv-spin-ccw 8s linear infinite' : 'none',
              willChange: 'transform, opacity',
            }}
          />
          {/* Middle rotating ring (clockwise, dashed) */}
          <div
            className="absolute rounded-full"
            style={{
              inset: 22,
              border: `1px dashed ${colors.secondary}60`,
              borderBottomColor: colors.secondary,
              opacity: phase >= 2 ? 0.8 : 0,
              transform: phase >= 2 ? 'scale(1) rotate(0deg)' : 'scale(2)',
              transition: 'transform 700ms cubic-bezier(0.16, 1, 0.3, 1) 100ms, opacity 400ms',
              animation: phase >= 2 ? 'fv-spin-cw 6s linear infinite' : 'none',
              willChange: 'transform, opacity',
            }}
          />
          {/* Inner pulsing ring */}
          <div
            className="absolute rounded-full"
            style={{
              inset: 34,
              border: `2px solid ${colors.primary}`,
              opacity: phase >= 3 ? 0.4 : 0,
              transform: phase >= 3 ? 'scale(1)' : 'scale(0)',
              transition: 'transform 500ms ease-out, opacity 500ms ease-out',
              animation: phase >= 3 ? 'fv-pulse-ring 2s ease-in-out infinite' : 'none',
              willChange: 'transform, opacity',
            }}
          />

          {/* Orbiting satellite particles */}
          {phase >= 3 && (
            <>
              {[
                { size: 5, dur: 3.2, delay: 0, radius: 70 },
                { size: 4, dur: 4.4, delay: -1.5, radius: 78 },
                { size: 3, dur: 5.6, delay: -3, radius: 62 },
              ].map((p, i) => (
                <div
                  key={i}
                  className="absolute top-1/2 left-1/2"
                  style={{
                    width: 0,
                    height: 0,
                    animation: `fv-orbit ${p.dur}s linear infinite`,
                    animationDelay: `${p.delay}s`,
                  }}
                >
                  <div
                    className="rounded-full"
                    style={{
                      width: p.size,
                      height: p.size,
                      background: colors.primary,
                      boxShadow: `0 0 10px ${colors.glow}, 0 0 20px ${colors.glow}`,
                      transform: `translateX(${p.radius}px) translate(-50%, -50%)`,
                    }}
                  />
                </div>
              ))}
            </>
          )}

          {/* Particle burst on orb materialization */}
          {phase >= 3 && (
            <>
              {[...Array(16)].map((_, i) => (
                <div
                  key={i}
                  className="absolute top-1/2 left-1/2 rounded-full"
                  style={{
                    width: i % 2 === 0 ? 5 : 3,
                    height: i % 2 === 0 ? 5 : 3,
                    background: i % 3 === 0 ? '#ffffff' : colors.primary,
                    boxShadow: `0 0 8px ${colors.glow}`,
                    animation: `fv-burst-${i} 900ms cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                  }}
                />
              ))}
            </>
          )}

          {/* Logo orb core — at phase 6 it flies OUT OF THE SCREEN toward the viewer */}
          <div
            className="absolute rounded-2xl flex items-center justify-center"
            style={{
              inset: 46,
              background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`,
              boxShadow: `0 0 40px ${colors.glow}, 0 0 90px ${colors.glow}, inset 0 0 20px rgba(255,255,255,0.25)`,
              opacity: phase >= 3 ? 1 : 0,
              transform: phase >= 6
                ? 'scale(36) rotate(0deg)'
                : phase >= 3 ? 'scale(1) rotate(0deg)' : 'scale(0) rotate(-180deg)',
              transition: phase >= 6
                ? 'transform 800ms cubic-bezier(0.5, 0, 0.75, 0.2)'
                : 'transform 600ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 600ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              zIndex: 30,
              willChange: 'transform, opacity',
            }}
          >
            {/* Sparkle — visible until the checkmark takes over */}
            <svg
              width="30" height="30" viewBox="0 0 24 24" fill="none"
              style={{
                position: 'absolute',
                filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.6))',
                opacity: phase >= 5 ? 0 : 1,
                transform: phase >= 5 ? 'scale(0.4) rotate(90deg)' : 'scale(1) rotate(0deg)',
                transition: 'opacity 300ms ease, transform 300ms ease',
              }}
            >
              <path
                d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
                fill="white"
                style={{
                  transformOrigin: 'center',
                  animation: phase >= 3 ? 'fv-sparkle 2s ease-in-out infinite' : 'none',
                }}
              />
              <circle cx="12" cy="10" r="1.5" fill="white" opacity="0.8" />
            </svg>

            {/* Checkmark — draws itself in at phase 5 (success confirmed) */}
            <svg
              width="34" height="34" viewBox="0 0 24 24" fill="none"
              style={{
                position: 'absolute',
                opacity: phase >= 5 ? 1 : 0,
                transform: phase >= 5 ? 'scale(1)' : 'scale(0.5)',
                transition: 'opacity 250ms ease 150ms, transform 400ms cubic-bezier(0.34, 1.56, 0.64, 1) 150ms',
                filter: 'drop-shadow(0 0 6px rgba(255,255,255,0.7))',
              }}
            >
              <path
                d="M5 12.5L10 17.5L19 7"
                stroke="white"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  strokeDasharray: 24,
                  strokeDashoffset: phase >= 5 ? 0 : 24,
                  transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1) 200ms',
                }}
              />
            </svg>
          </div>
        </div>

        {/* Welcome text — fades quickly when the logo starts flying out */}
        <div
          className="mt-8 text-center"
          style={{
            opacity: phase >= 6 ? 0 : phase >= 4 ? 1 : 0,
            transform: phase >= 4 ? 'translateY(0)' : 'translateY(20px)',
            transition: phase >= 6
              ? 'opacity 300ms ease-out'
              : 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1), opacity 600ms cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'transform, opacity',
          }}
        >
          <p
            className="text-xs uppercase tracking-[0.45em] font-light mb-3"
            style={{
              color: `${colors.primary}cc`,
              textShadow: `0 0 12px ${colors.glow}`,
            }}
          >
            {phase >= 5 ? 'Access Granted' : 'Authenticating'}
          </p>

          {/* Name — letter-by-letter reveal */}
          <h2 className="text-4xl sm:text-5xl font-bold tracking-tight" aria-label={firstName}>
            {firstName.split('').map((ch, i) => (
              <span
                key={i}
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  whiteSpace: 'pre',
                  background: `linear-gradient(135deg, #ffffff 0%, ${colors.primary} 55%, #ffffff 100%)`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                  backgroundSize: '200% 100%',
                  filter: `drop-shadow(0 0 18px ${colors.glow})`,
                  opacity: 0,
                  animation: phase >= 4
                    ? `fv-letter-in 480ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 45}ms forwards, fv-shimmer 3s ease-in-out ${600 + i * 45}ms infinite`
                    : 'none',
                }}
              >
                {ch}
              </span>
            ))}
          </h2>

          {/* Role badge */}
          <div
            className="mt-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full"
            style={{
              background: `${colors.primary}15`,
              border: `1px solid ${colors.primary}40`,
              backdropFilter: 'blur(8px)',
              opacity: phase >= 4 ? 1 : 0,
              transform: phase >= 4 ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.9)',
              transition: 'opacity 500ms ease 300ms, transform 500ms cubic-bezier(0.16, 1, 0.3, 1) 300ms',
            }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{
                background: colors.primary,
                boxShadow: `0 0 8px ${colors.glow}`,
                animation: 'fv-pulse-dot 1.2s ease-in-out infinite',
              }}
            />
            <span className="text-xs font-medium tracking-wide" style={{ color: `${colors.primary}ee` }}>
              {phase >= 5 ? `${ROLE_LABELS[role]} dashboard ready` : `${ROLE_LABELS[role]} dashboard initializing`}
            </span>
          </div>
        </div>
      </div>

      {/* Light sweep across screen */}
      {phase >= 5 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(105deg, transparent 40%, ${colors.primary}30 50%, transparent 60%)`,
            backgroundSize: '300% 100%',
            animation: 'fv-sweep 800ms ease-out forwards',
          }}
        />
      )}

      {/* Success flash — a quick full-screen pulse when the checkmark lands */}
      {phase >= 5 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at center, ${colors.primary}18, transparent 60%)`,
            animation: 'fv-flash 700ms ease-out forwards',
          }}
        />
      )}

      {/* Zoom cover — seals the screen in the orb gradient as the logo flies past
          the camera, so the navigation underneath is completely hidden */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`,
          opacity: phase >= 6 ? 1 : 0,
          transition: 'opacity 450ms ease-in 350ms',
          zIndex: 40,
          pointerEvents: 'none',
        }}
      />

      {/* Inline keyframes + particle burst paths */}
      <style jsx>{`
        @keyframes fv-spin-cw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fv-spin-ccw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
        @keyframes fv-pulse-ring {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.15); opacity: 0.1; }
        }
        @keyframes fv-sparkle {
          0%, 100% { transform: scale(1) rotate(0deg); }
          50% { transform: scale(1.2) rotate(180deg); }
        }
        @keyframes fv-shimmer {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes fv-pulse-dot {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.4); opacity: 0.6; }
        }
        @keyframes fv-sweep {
          0% { background-position: 100% 50%; }
          100% { background-position: -100% 50%; }
        }
        @keyframes fv-flash {
          0% { opacity: 0; }
          25% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes fv-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes fv-letter-in {
          from { opacity: 0; transform: translateY(18px) scale(0.8); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        ${[...Array(16)].map((_, i) => {
          const angle = (i * 22.5) * Math.PI / 180
          const dist = 85 + (i % 3) * 14
          const x = Math.cos(angle) * dist
          const y = Math.sin(angle) * dist
          return `
            @keyframes fv-burst-${i} {
              0% { transform: translate(-50%, -50%) translate(0px, 0px) scale(1); opacity: 1; }
              100% { transform: translate(-50%, -50%) translate(${x}px, ${y}px) scale(0); opacity: 0; }
            }
          `
        }).join('')}
      `}</style>
    </div>
  )
}

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r}, ${g}, ${b}`
}
