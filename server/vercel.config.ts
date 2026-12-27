import { defineConfig } from 'vite'
// Everything in one file. "pg" would like to have a faster helper in C, which we do not use.
export default defineConfig({ publicDir: false, ssr: { noExternal: true, external: ['pg-native', 'pg-cloudflare'] }, build: { ssr: true, outDir: 'dist-function', target: 'node22', rollupOptions: { input: { vercel: 'server/vercel.ts' }, output: { codeSplitting: false } } } })
