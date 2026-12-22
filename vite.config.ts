import { defineConfig, loadEnv } from 'vite'
import { read } from './server/extract.ts'

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), 'GEMINI_').GEMINI_API_KEY
  return {
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 1500 },
    plugins: [{
      name: 'local-report-api', // same behaviour as api/report.ts while developing
      configureServer(server) {
        server.middlewares.use('/api/report', (req, res) => {
          let body = ''
          req.on('data', d => { body += d })
          req.on('end', async () => {
            res.setHeader('content-type', 'application/json')
            try { res.end(JSON.stringify(await read(JSON.parse(body), key))) }
            catch (e: any) { res.statusCode = 502; res.end(JSON.stringify({ error: String(e.message ?? e) })) }
          })
        })
      },
    }],
  }
})
