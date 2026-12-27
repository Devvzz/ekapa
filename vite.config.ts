import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { cspFor } from './server/csp'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const about = 'Mësime, kuize dhe provime prove në shqip për klasat 6 deri 12, dhe shpjegime hap pas hapi nga një foto.'
/** What only the real website needs: an icon, a name for the home screen and a short text for search engines. */
const website = (out: string): Plugin => ({
  name: 'website',
  transformIndexHtml: html => html.replace(/<meta name="claude:search"[^>]*>\n/, '').replace('<title>Ekapa</title>', `<title>Ekapa: mësime dhe provime në shqip</title>
<meta name="description" content="${about}">
<meta property="og:title" content="Ekapa"><meta property="og:description" content="${about}"><meta property="og:type" content="website"><meta property="og:locale" content="sq_AL">
<meta name="theme-color" content="#d6321d">
<link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/icon-180.png">`),
  closeBundle() { 
    cpSync('web', out, { recursive: true })
    if (out !== 'dist-static') return
    // This host sends the same security rules as our own server would. Search engines stay out until a teacher has checked the lessons.
    const headers = { 'content-security-policy': cspFor(readFileSync(out + '/index.html', 'utf8')), 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'geolocation=(), microphone=(), payment=()', 'x-robots-tag': 'noindex' }
    writeFileSync(out + '/vercel.json', JSON.stringify({ framework: null, buildCommand: null, installCommand: null, outputDirectory: '.', headers: [{ source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }] }, null, 2))
  },
})

// One self-contained index.html. "vite build" is for the claude.ai page, "--mode web" for the website, "--mode static" for the website without server and AI, "--mode app" for the phone app.
export default defineConfig(({ mode }) => ({
  plugins: [react(), viteSingleFile(), ...(mode === 'web' || mode === 'static' ? [website('dist-' + mode)] : [])],
  build: { outDir: ['web', 'static', 'app'].includes(mode) ? 'dist-' + mode : 'dist' },
  test: { include: ['tests/**/*.test.ts'] },
}))
