// Lets node run the .ts files directly: './x.js' and './x' fall back to './x.ts'. Use: node --import ./scripts/ts.mjs <script>
import { registerHooks } from 'node:module'
registerHooks({ resolve(name, ctx, next) { try { return next(name, ctx) } catch (e) { if (name.startsWith('.') && !name.endsWith('.ts')) return next(name.replace(/(\.js)?$/, '.ts'), ctx); throw e } } })
