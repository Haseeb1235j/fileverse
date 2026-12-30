'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { World } from '@/lib/world/road'

const STOPS = [
  { nav: 'Shop', title: 'Your shop has a place here.', text: 'Sell templates, prompts and other files. Type a name and see your shop open.', button: 'Open it free' },
  { nav: 'Vault', title: 'Your files stay locked.', text: 'Only someone who bought your file can download it, using a private link that expires.' },
  { nav: 'Post', title: 'Delivered the moment they pay.', text: 'Buyers get the file, a receipt and a license straight away. You don’t have to send anything.' },
  { nav: 'Beacon', title: 'Let others spread the word.', text: 'Give people their own link to your product and choose what they earn from each sale.' },
  { nav: 'Earnings', title: 'Keep 85% of every sale.', text: 'Opening a store costs nothing. See your sales and earnings in one place.' },
  { nav: 'Join', title: '', text: 'Create a free account and keep this spot.', button: 'Create account' },
]
const FIRST_NIGHT_STOP = 4

/** The home page's 3D tour. Scrolling through this section drives the truck. */
export function WorldTour({ onOpenStore }: { onOpenStore: (storeName: string) => void }) {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const nameRef = useRef('')
  const [name, setName] = useState('')
  const [stop, setStop] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'picture'>('loading')

  useEffect(() => {
    let cancelled = false
    const progress = () => {
      const el = section.current
      return el ? -el.getBoundingClientRect().top / window.innerHeight : 0
    }
    // If neither version starts, the text still has to follow the scroll.
    const followScroll = () => setStop(Math.max(0, Math.min(STOPS.length - 1, Math.round(progress()))))

    const start = async () => {
      const options = {
        canvas: canvas.current!,
        getProgress: progress,
        onStop: setStop,
        isVisible: () => (section.current?.getBoundingClientRect().bottom ?? 0) > 0,
        fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif',
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      }
      // Without 3D the visitor gets a film of the same world, which also turns by scrolling.
      const has3D = !!document.createElement('canvas').getContext('webgl2')
      if (has3D) {
        const { createWorld } = await import('@/lib/world/createWorld')
        return cancelled ? null : createWorld(options)
      }
      const { createFilm } = await import('@/lib/world/createFilm')
      return cancelled ? null : createFilm(options)
    }
    start()
      .then((created) => {
        if (!created) return
        if (cancelled) return created.dispose()
        world.current = created
        created.setName(nameRef.current)
        setState('ready')
      })
      .catch(() => {
        if (cancelled) return
        setState('picture')
        followScroll()
        window.addEventListener('scroll', followScroll, { passive: true })
      })

    return () => {
      cancelled = true
      window.removeEventListener('scroll', followScroll)
      world.current?.dispose()
      world.current = null
    }
  }, [])

  const rename = (value: string) => {
    nameRef.current = value
    setName(value)
    world.current?.setName(value)
  }
  const goTo = (i: number) => {
    const el = section.current
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + i * window.innerHeight })
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onOpenStore(name.trim())
  }

  // On the picture the sky does not change, so the text stays dark.
  const night = state !== 'picture' && stop >= FIRST_NIGHT_STOP

  return (
    <section ref={section} aria-label="What FileVerse does" className="relative flex flex-col" style={{ height: `${STOPS.length * 100}vh` }}>
      <div className={`sticky top-0 h-screen overflow-hidden bg-[#a5daf0] transition-colors duration-500 ${night ? 'text-white' : 'text-[#0d2c44]'}`}>
        {state === 'picture' && (
          <div className="absolute inset-0 bg-cover bg-[position:62%_100%]" style={{ backgroundImage: 'url(/world/day.jpg)' }} />
        )}
        <canvas
          ref={canvas}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`}
        />

        {STOPS.map((s, i) => {
          const Heading = i === 0 ? 'h1' : 'h2'
          return (
            <div
              key={s.nav}
              className={`absolute top-28 sm:top-[19vh] left-5 right-5 sm:right-auto sm:left-[max(2.5rem,calc((100vw-80rem)/2+1.5rem))] sm:w-[min(31rem,44vw)] transition-[opacity,transform,visibility] duration-500 ${
                stop === i ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible translate-y-6'
              }`}
            >
              <Heading className="text-[clamp(2.1rem,4.5vw,4rem)] leading-[1.05] text-balance break-words">
                {s.title || `${name.trim() || 'Your shop'} is ready for you.`}
              </Heading>
              <p className="mt-4 text-[17px] sm:text-[19px] leading-normal max-w-[27em]">{s.text}</p>
              {s.button && (
                <form onSubmit={submit} className="mt-6 flex gap-2 bg-white p-1.5 rounded-[18px] max-w-[29rem] focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-current">
                  <label htmlFor={`store-name-${i}`} className="sr-only">Your store name</label>
                  <input
                    id={`store-name-${i}`}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                    maxLength={24}
                    placeholder="Your store name"
                    autoComplete="off"
                    className="flex-1 min-w-0 px-3.5 bg-transparent text-[17px] font-semibold text-[#0d2c44] placeholder:text-[#5b7486] outline-none focus-visible:shadow-none"
                  />
                  <Button type="submit" className="h-12 px-5 text-base rounded-xl">{s.button}</Button>
                </form>
              )}
            </div>
          )
        })}

      </div>

        {/* Outside the scene, so it stays on screen even while the demo banner pushes the scene down */}
        <nav aria-label="Tour stops" className="sticky bottom-5 mt-auto self-center z-10 flex bg-white text-[#0d2c44] rounded-2xl p-1">
       {STOPS.map((s, i) => (
         <button
           key={s.nav}
           type="button"
           onClick={() => goTo(i)}
           aria-current={stop === i}
           className={`px-2 sm:px-4 py-2.5 rounded-xl text-[13px] sm:text-[15px] font-semibold transition-colors ${stop === i ? 'bg-[#0d2c44] text-white' : 'hover:bg-[#0d2c44]/10'}`}
         >
           {s.nav}
         </button>
       ))}
        </nav>
    </section>
  )
}
