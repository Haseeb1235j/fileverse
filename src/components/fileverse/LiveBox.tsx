'use client'

import { useEffect, useRef, useState } from 'react'
import { ProductBox } from '@/components/fileverse/ProductBox'

interface Props {
  title: string
  description: string
  paint: string
  image: string | null
  category: string
  price: string
  hasFile: boolean
  uploading: boolean
  /** Shorter, for the top of the form on phones. */
  compact?: boolean
}

/**
 * The seller's product, building itself while they fill in the form: the title
 * is printed on the box, the description fills in, and the file goes inside.
 */
export function LiveBox({ title, description, paint, image, category, price, hasFile, uploading, compact = false }: Props) {
  const lines = Math.min(3, Math.ceil(description.trim().length / 45))
  const next = !title.trim()
    ? 'Give your product a name and watch the box.'
    : !description.trim()
      ? 'Good name! Now say what is inside.'
      : uploading
        ? 'Your file is going into the box…'
        : !hasFile
          ? 'Looking good. Now add your file under “Files”.'
          : 'All packed. It is ready to send!'

  // Replay the nudge whenever something on the box changes.
  const stamp = [title.trim(), lines, paint, image, category, hasFile].join('|')
  const [nudge, setNudge] = useState(0)
  const seen = useRef(stamp)
  useEffect(() => {
    if (seen.current === stamp) return
    const t = setTimeout(() => {
      seen.current = stamp
      setNudge((n) => n + 1)
    }, 120)
    return () => clearTimeout(t)
  }, [stamp])

  return (
    <div>
    <p role="status" className="mb-3 font-semibold">{next}</p>
    <div className={`fv-stage rounded-2xl ${compact ? 'h-56' : 'h-80'}`}>
      <div key={nudge} className={`absolute left-[46%] -translate-x-1/2 ${compact ? 'bottom-9' : 'bottom-14'}`}>
        <div className={nudge ? 'fv-nudge origin-bottom' : ''}>
          <ProductBox
            title={title.trim() || '?'}
            paint={paint}
            image={image}
            label={category}
            lines={lines}
            width={compact ? '6.2rem' : '9rem'}
            open={!hasFile}
            sheetOut={uploading || (!hasFile && !!description.trim())}
          />
        </div>
      </div>
      <span className="absolute bottom-4 right-4 bg-[#0d2c44] text-white font-bold text-lg px-3 py-1 rounded-lg">{price}</span>
    </div>
    </div>
  )
}
