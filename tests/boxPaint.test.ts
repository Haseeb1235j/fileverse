import { describe, expect, it } from 'vitest'
import { BOX_PAINTS, getBoxPaint, getCoverImage, paintToCover } from '@/lib/boxPaint'

describe('product box paint', () => {
  it.each(BOX_PAINTS)('gives back the paint the seller chose (%s)', (paint) => {
    // The builder stores the paint in both cover fields when there is no picture.
    const cover = paintToCover(paint)
    expect(getBoxPaint({ title: 'Any', coverGradient: cover, coverImageUrl: cover })).toBe(paint)
    expect(getCoverImage({ coverImageUrl: cover })).toBeNull()
  })

  it('always gives an older product the same paint', () => {
    const old = { title: 'Resume pack', coverGradient: 'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)' }
    expect(BOX_PAINTS).toContain(getBoxPaint(old))
    expect(getBoxPaint(old)).toBe(getBoxPaint({ ...old }))
  })

  it('works for a product with no cover at all', () => {
    expect(BOX_PAINTS).toContain(getBoxPaint({}))
  })

  it('uses an uploaded picture as the front of the box', () => {
    expect(getCoverImage({ coverImageUrl: 'https://example.com/a.png' })).toBe('https://example.com/a.png')
  })
})
