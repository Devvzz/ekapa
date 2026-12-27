// Turns chosen pages of a PDF into pictures. The PDF reader is big, so it is loaded only when somebody opens a PDF.
import { MAX_SIDE, PhotoError } from './image'

/** A school book as a scan is easily 100 MB; the file never leaves the device, only the chosen pages do. */
export const PDF_MAX = 200 * 1024 * 1024
export interface Pdf { name: string; pages: number; page: (n: number, side?: number) => Promise<HTMLCanvasElement>; close: () => void }

interface Doc { numPages: number; getPage: (n: number) => Promise<any> }
interface Reader { getDocument: (o: object) => { promise: Promise<Doc>; destroy: () => Promise<void> }; GlobalWorkerOptions: { workerSrc: string } }
let reader: Promise<Reader> | null = null
const file = (name: string) => new URL('pdf/' + name, document.baseURI).href
function load(): Promise<Reader> {
  reader ??= (import(/* @vite-ignore */ file('pdf.js')) as Promise<Reader>).then(r => { r.GlobalWorkerOptions.workerSrc = file('pdf.worker.js'); return r })
  // After a lost connection the next try must load it again.
  reader.catch(() => { reader = null })
  return reader
}

export const isPdf = (f: { type: string; name: string }) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

export async function openPdf(f: File): Promise<Pdf> {
  if (f.size > PDF_MAX) throw new PhotoError('bigpdf')
  let r: Reader
  try { r = await load() } catch { throw new PhotoError('nopdf') }
  // Scans are unpacked with plain JavaScript, because the page may not run WebAssembly everywhere.
  const task = r.getDocument({ data: new Uint8Array(await f.arrayBuffer()), useWasm: false, wasmUrl: file(''), isEvalSupported: false })
  let doc: Doc
  try { doc = await task.promise } catch (e: any) { void task.destroy(); throw new PhotoError(e?.name === 'PasswordException' ? 'locked' : 'badpdf') }
  return {
    name: f.name.replace(/\.pdf$/i, ''), pages: doc.numPages, close: () => void task.destroy(),
    async page(n, side = MAX_SIDE) {
      try {
        const p = await doc.getPage(n), one = p.getViewport({ scale: 1 }), viewport = p.getViewport({ scale: side / Math.max(one.width, one.height) })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(viewport.width)); canvas.height = Math.max(1, Math.round(viewport.height))
        await p.render({ canvas, viewport, background: '#fff' }).promise
        p.cleanup()
        return canvas
      } catch { throw new PhotoError('badpdf') }
    },
  }
}
