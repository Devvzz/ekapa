import { defineConfig } from 'vite'
// The server as two plain files with everything inside, so the computer it runs on needs only Node.
export default defineConfig({
  publicDir: false, ssr: { noExternal: true },
  build: { ssr: true, outDir: 'dist-server', target: 'node22', rollupOptions: { input: { main: 'server/main.ts', admin: 'server/admin.ts' } } },
})
