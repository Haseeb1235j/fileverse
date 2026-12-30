import type { CSSProperties } from 'react'
import { inkOn } from '@/lib/boxPaint'

interface Props {
  title: string
  paint: string
  /** Any CSS length. */
  width: string
  image?: string | null
  label?: string
  /** Lines of text shown on the box, from 0 to 3. */
  lines?: number
  open?: boolean
  sheetOut?: boolean
  className?: string
}

/** A product as a 3D box. Built with CSS, so a page can show dozens of them. */
export function ProductBox({ title, paint, width, image, label, lines = 0, open = false, sheetOut = false, className = '' }: Props) {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length), 1)
  const size = Math.min(0.125, 1.15 / longest, title.length > 36 ? 0.085 : title.length > 22 ? 0.1 : 1)
  return (
    <div
      className={`fv-box ${className}`}
      data-open={open}
      data-sheet={sheetOut ? 'out' : 'in'}
      style={{ '--w': width, '--paint': paint } as CSSProperties}
      aria-hidden="true"
    >
      <div className="fv-box-turn">
        <div className="fv-box-face fv-box-back" />
        <div className="fv-box-face fv-box-inside" />
        {(open || sheetOut) && <div className="fv-box-sheet" />}
        <div className="fv-box-face fv-box-side fv-box-left" />
        <div className="fv-box-face fv-box-side fv-box-right" />
        <div
          className="fv-box-face fv-box-front bg-cover bg-center overflow-hidden text-left"
          style={{ backgroundImage: image ? `url("${image}")` : undefined, color: inkOn(paint), padding: 'calc(var(--w) * 0.08)' }}
        >
          <span className="fv-box-tape h-[15%]" />
          {!image && (
            <div className="h-full flex flex-col" style={{ paddingTop: 'calc(var(--w) * 0.1)' }}>
              <span className={`font-display leading-[1.08] ${lines ? 'line-clamp-2' : 'line-clamp-4'}`} style={{ fontSize: `calc(var(--w) * ${size})` }}>{title}</span>
              <span className="mt-auto flex flex-col" style={{ gap: 'calc(var(--w) * 0.035)' }}>
                {Array.from({ length: lines }, (_, i) => (
                  <span key={i} className="block rounded-full bg-current opacity-45" style={{ height: 'calc(var(--w) * 0.028)', width: `${[86, 72, 48][i]}%` }} />
                ))}
                {label && <span className="font-semibold leading-tight truncate" style={{ fontSize: 'calc(var(--w) * 0.078)' }}>{label}</span>}
              </span>
            </div>
          )}
        </div>
        <div className="fv-box-face fv-box-lid"><span className="fv-box-tape h-full" /></div>
      </div>
    </div>
  )
}
