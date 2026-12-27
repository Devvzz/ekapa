// A real Postgres in the memory of this computer, only for tests.
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
const s = new PGLiteSocketServer({ db: await PGlite.create(), port: Number(process.env.PORT), host: '127.0.0.1', maxConnections: 20 })
await s.start(); console.log('ready')
