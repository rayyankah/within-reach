import { defineConfig, loadEnv } from 'vite'
import { ROUTES } from './server/routes.ts'

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), 'GEMINI_').GEMINI_API_KEY
  return {
    worker: { format: 'es' },
    build: { target: 'es2022', chunkSizeWarningLimit: 1500, rollupOptions: { input: ['index.html', 'centre/index.html'] } },
    plugins: [{
      name: 'local-api', // same behaviour as the functions in api/ while developing
      configureServer(server) {
        for (const [name, run] of Object.entries(ROUTES)) server.middlewares.use(`/api/${name}`, (req, res) => {
          let body = ''
          req.on('data', d => { body += d })
          req.on('end', async () => {
            res.setHeader('content-type', 'application/json')
            try { res.end(JSON.stringify(await run(JSON.parse(body), key))) }
            catch (e: any) { res.statusCode = 502; res.end(JSON.stringify({ error: String(e.message ?? e) })) }
          })
        })
      },
    }],
  }
})
