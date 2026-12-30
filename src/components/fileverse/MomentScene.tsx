'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ProductBox } from '@/components/fileverse/ProductBox'
import { useMoments, type Moment } from '@/lib/moments'

const SCENE_MS = { published: 3000, bought: 3400, signedIn: 2100 }
const COVERED_MS = 400
/** Centre of the hill, measured from the truck's box: turning around it follows the road. */
const HILL = 'calc(100% + 110vmax)'

/** Plays the current moment above everything else. A click or any key skips it. */
export function MomentScene({ navigate }: { navigate: (to: string) => void }) {
  const moment = useMoments((s) => s.moment)
  return <AnimatePresence>{moment && <Scene key={moment.kind} moment={moment} navigate={navigate} />}</AnimatePresence>
}

function Scene({ moment, navigate }: { moment: Moment; navigate: (to: string) => void }) {
  const clear = useMoments((s) => s.clear)
  const still = useReducedMotion() ?? false
  const opened = useRef(false)
  const go = useRef(navigate)
  useEffect(() => { go.current = navigate }, [navigate])

  useEffect(() => {
    const openNextPage = () => {
      if (moment.to && !opened.current) go.current(moment.to)
      opened.current = true
    }
    const end = () => { openNextPage(); clear() }
    const cover = setTimeout(openNextPage, COVERED_MS)
    const finish = setTimeout(end, still ? 1600 : SCENE_MS[moment.kind])
    window.addEventListener('keydown', end)
    window.addEventListener('pointerdown', end)
    return () => {
      clearTimeout(cover)
      clearTimeout(finish)
      window.removeEventListener('keydown', end)
      window.removeEventListener('pointerdown', end)
    }
  }, [moment, clear, still])

  const night = moment.kind === 'signedIn'
  return (
    <motion.div
      role="status"
      className={`fixed inset-0 z-[100] overflow-hidden pointer-events-auto ${night ? 'bg-[#0f3350] text-white' : 'bg-[#a5daf0] text-[#0d2c44]'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="absolute inset-x-6 top-[14vh] text-center">
        <motion.p className="font-display text-4xl sm:text-6xl leading-[1.05] break-words" initial={still ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2, duration: 0.45 }}>
          {moment.title}
        </motion.p>
        {moment.text && <p className="mt-4 text-lg max-w-md mx-auto">{moment.text}</p>}
      </div>

      {/* The hill, with a road along the top */}
      <div className={`absolute left-1/2 -translate-x-1/2 top-[74%] w-[220vmax] h-[220vmax] rounded-full border-t-[3.4rem] border-[#4d6b7e] ${night ? 'bg-[#6f9cc4]' : 'bg-white'}`} />

      <div className="absolute left-1/2 top-[74%]">
        {moment.kind === 'signedIn' ? <Shop still={still} /> : <Delivery moment={moment} still={still} />}
      </div>
    </motion.div>
  )
}

/** The box and the truck. Both stand on the road at the middle of the screen. */
function Delivery({ moment, still }: { moment: Moment; still: boolean }) {
  const leaving = moment.kind === 'published'
  const [landed, setLanded] = useState(still)
  useEffect(() => {
    if (still) return
    const t = setTimeout(() => setLanded(true), leaving ? 850 : 1900)
    return () => clearTimeout(t)
  }, [leaving, still])
  const box = moment.box ?? { title: 'Your file', paint: '#ff5a36' }

  if (leaving) {
    // The box drops onto the truck, the lid shuts, and the truck drives off.
    return (
      <motion.div className="absolute bottom-0 -left-32 w-64" style={{ transformOrigin: `50% ${HILL}` }} initial={{ rotate: 0 }} animate={still ? undefined : { rotate: [0, 0, -0.5, 60] }} transition={{ duration: 2.8, times: [0, 0.48, 0.56, 1], ease: 'easeIn' }}>
        <motion.div className="absolute left-6 bottom-[4.4rem]" initial={still ? false : { y: -420 }} animate={{ y: 0 }} transition={{ delay: 0.3, duration: 0.55, ease: [0.5, 0, 0.9, 0.6] }}>
          <ProductBox title={box.title} paint={box.paint} image={box.image} width="7.4rem" open={!landed} />
        </motion.div>
        <Truck flatbed />
      </motion.div>
    )
  }

  // The truck stops, the parcel hops off, and it opens.
  return (
    <>
      <motion.div className="absolute bottom-0 -left-72 w-64" style={{ transformOrigin: `18rem ${HILL}` }} initial={still ? false : { rotate: -60 }} animate={{ rotate: 0 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.3, 1] }}>
        <Truck />
      </motion.div>
      <motion.div
        className="absolute bottom-4 left-6 sm:left-12"
        initial={still ? false : { x: -190, y: -30, scale: 0.4, opacity: 0 }}
        animate={still ? undefined : { x: [-190, -80, 0], y: [-30, -170, 0], scale: [0.4, 0.8, 1], opacity: [0, 1, 1] }}
        transition={{ delay: 1.15, duration: 0.65 }}
      >
        <ProductBox title={box.title} paint={box.paint} image={box.image} width="9rem" open={landed} sheetOut={landed} />
      </motion.div>
    </>
  )
}

function Truck({ flatbed = false }: { flatbed?: boolean }) {
  return (
    <svg viewBox="0 0 256 130" className="block w-full overflow-visible" aria-hidden="true">
      <path d="M6 92h238v16H6z" fill="#0d2c44" />
      {flatbed ? <path d="M6 76h150v16H6z" fill="#fff" /> : <><path d="M6 14h152v78H6z" fill="#fff" /><path d="M6 44h152v16H6z" fill="#ff4a26" /></>}
      <path d="M164 34h48l34 30v28h-82z" fill="#ff4a26" />
      <path d="M184 44h25l20 20h-45z" fill="#bfe6f7" />
      <path d="M239 72h7v11h-7z" fill="#ffd23f" />
      {[52, 204].map((x) => (
        <g key={x}><circle cx={x} cy="107" r="22" fill="#0d2c44" /><circle cx={x} cy="107" r="9" fill="#fff" /></g>
      ))}
    </svg>
  )
}

function Shop({ still }: { still: boolean }) {
  const light = still ? { fill: '#ffd873' } : { fill: ['#26506d', '#26506d', '#ffd873', '#26506d', '#ffd873'] }
  const dark = still ? false : { fill: '#26506d' }
  const flicker = { duration: 1, times: [0, 0.5, 0.55, 0.62, 0.7] }
  return (
    <svg viewBox="0 0 300 230" className="absolute bottom-0 -left-36 w-72 max-w-none overflow-visible" aria-hidden="true">
      <path d="M214 8h32v44h-32z" fill="#c9401f" /><path d="M208 2h44v11h-44z" fill="#fff" />
      <path d="M22 60h256v170H22z" fill="#ff5a36" />
      <path d="M10 42h280v20H10z" fill="#fff" />
      <path d="M18 62h264v42H18z" fill="#0d2c44" />
      <text x="150" y="92" textAnchor="middle" fill="#fff" fontSize="25" className="font-display">FileVerse</text>
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${18 + i * 33} 104h33l-3 24h-33z`} fill={i % 2 ? '#fff' : '#ffd23f'} />)}
      <motion.path d="M40 146h64v56H40z" initial={dark} animate={light} transition={flicker} />
      <motion.path d="M196 146h64v56h-64z" initial={dark} animate={light} transition={flicker} />
      <motion.path d="M126 140h48v90h-48z" initial={dark} animate={light} transition={flicker} />
    </svg>
  )
}
