import { defineConfig } from 'vite'
export default defineConfig({ publicDir: false, ssr: { noExternal: true, external: ['playwright-core'] }, build: { ssr: true, outDir: 'dist-eval', target: 'node22', rollupOptions: { input: { run: 'eval/run.ts' } } } })
