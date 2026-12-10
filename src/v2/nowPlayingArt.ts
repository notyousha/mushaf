import type { SurahView } from '../catalog/types'

const SIZE = 512

/**
 * Lock-screen artwork for the surah playing: the player's own art (name in
 * Amiri on the warm dark tile, "SURAH N" beneath), drawn on a canvas so it
 * works offline and needs no image per surah. Null if the canvas or font fails;
 * the caller then keeps the app mark.
 */
export async function surahArtwork(view: SurahView, sub: string): Promise<string | null> {
  try {
    await document.fonts?.load(`150px Amiri`, view.name)
    const c = document.createElement('canvas')
    c.width = c.height = SIZE
    const ctx = c.getContext('2d')
    if (!ctx) return null
    const g = ctx.createRadialGradient(SIZE * 0.3, SIZE * 0.15, 0, SIZE * 0.3, SIZE * 0.15, SIZE * 1.15)
    g.addColorStop(0, '#4a3d27')
    g.addColorStop(0.7, '#1c1810')
    g.addColorStop(1, '#1c1810')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.textAlign = 'center'
    ctx.direction = 'rtl'
    // Shrink long names (e.g. "الشعراء") to fit, never past the tile's margin.
    let fs = 150
    ctx.font = `${fs}px Amiri`
    const w = ctx.measureText(view.name).width
    if (w > SIZE * 0.82) fs = Math.floor((fs * SIZE * 0.82) / w)
    ctx.font = `${fs}px Amiri`
    ctx.fillStyle = '#e5d3ac'
    ctx.textBaseline = 'alphabetic'
    // Leave room under the baseline for kasras, as the player's tall line box does.
    ctx.fillText(view.name, SIZE / 2, SIZE * 0.53)
    ctx.direction = 'ltr'
    ctx.font = `500 24px 'Instrument Sans', system-ui, sans-serif`
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '5px'
    ctx.fillStyle = '#bfae8a'
    ctx.fillText(sub, SIZE / 2, SIZE * 0.53 + fs * 0.62 + 34)
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}
