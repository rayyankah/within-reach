// How long each stage takes when a map is built from open data. Run: node --import ./scripts/ts.mjs scripts/time-live.ts <lat> <lon>
import { children } from '../server/children.ts'
import { build, release, source } from '../src/live.ts'
source.children = async b => children(b)
if (process.argv[4]) release.name = process.argv[4] // pretend that an old release is gone
const [lat, lon] = process.argv.slice(2).map(Number), t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1), last: Record<string, string> = {}
const b = await build(lon, lat, (s, n) => { last[s] = `${n} at ${at()} s` }, async () => null, () => '')
console.log(release.name, lat, lon, 'ready at', at(), 's', JSON.stringify(last), JSON.stringify(b.notes), 'json MB', (JSON.stringify(b).length / 1e6).toFixed(1), 'heap MB', Math.round(process.memoryUsage().rss / 1e6))
