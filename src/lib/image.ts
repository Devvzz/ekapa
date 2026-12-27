// Turns, crops and shrinks a photo. Drawing it again also drops hidden data such as the location.

/** Small print stays readable: the AI looks at up to 2576 pixels, but not at more than about 3.7 million in all. */
export const MAX_SIDE = 2200
/** Three pages must fit into one request of 4.5 MB, and they grow by a third on the way. */
export const MAX_SENT = 1_000_000
export const MAX_BYTES = 30 * 1024 * 1024
export interface Crop { x: number; y: number; w: number; h: number } // parts of 1

export class PhotoError extends Error {
  constructor(public code: 'type' | 'big' | 'broken' | 'bigpdf' | 'badpdf' | 'locked' | 'nopdf') { super('photo: ' + code) }
}

export function checkFile(f: { type: string; size: number; name: string }) {
  const looksLikeImage = f.type.startsWith('image/') || (!f.type && /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name))
  if (!looksLikeImage || f.type === 'image/svg+xml') throw new PhotoError('type')
  if (f.size > MAX_BYTES) throw new PhotoError('big')
  if (!f.size) throw new PhotoError('broken')
}

export async function openPhoto(f: File): Promise<HTMLCanvasElement> {
  checkFile(f)
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { throw new PhotoError('broken') }
  // Kept a little larger than needed, so a cropped part is still sharp.
  const k = Math.min(1, 3000 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c
}

export function rotate(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = src.height; c.height = src.width
  const g = c.getContext('2d')!
  g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0)
  return c
}

export async function finish(src: HTMLCanvasElement, crop: Crop | null, side = MAX_SIDE): Promise<Blob> {
  const r = crop ?? { x: 0, y: 0, w: 1, h: 1 }
  const sw = Math.max(1, r.w * src.width), sh = Math.max(1, r.h * src.height)
  const k = Math.min(1, side / Math.max(sw, sh))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k))
  c.getContext('2d')!.drawImage(src, r.x * src.width, r.y * src.height, sw, sh, 0, 0, c.width, c.height)
  for (const quality of [0.88, 0.75, 0.6]) {
    const b = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', quality))
    if (!b) throw new PhotoError('broken')
    if (b.size <= MAX_SENT) return b
  }
  return finish(src, crop, side * 0.75)
}
