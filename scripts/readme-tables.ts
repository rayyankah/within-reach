// Write the README result tables from the saved results, so no number is copied by hand. Run: node scripts/readme-tables.ts
import fs from 'node:fs'
const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), places = [['mayuge', 'Mayuge, Uganda'], ['sherpur', 'Sherpur Sadar, Bangladesh'], ['tam-nong', 'Tam Nong, Vietnam']]
const tag = (p: string) => (p === 'sherpur' ? '' : '-' + p), r = Math.round
const rows = places.map(([p, name]) => {
  const c = json(`results/compare${tag(p)}.json`).filter((q: any) => q.k === 20 && q.waterWeight === 3), get = (s: string) => c.find((q: any) => q.rule.startsWith(s))
  const a = json(`public/data/${p}/area.json`), sum = (i: number) => a.cells.reduce((t: number, q: number[]) => t + q[i], 0), e = json(`results/exact${tag(p)}.json`)[1]
  const even = get('even'), busy = get('busiest'), ours = get('solver, max')
  return { name, share: ((100 * sum(2)) / (sum(2) + sum(3))).toFixed(1), sites: a.centres.length, even, busy, ours, exact: e }
})
const results = `| Place | Sites to choose from | Children beside water | Spread evenly | Busiest sites first | Within Reach |\n|---|---|---|---|---|---|\n` +
  rows.map(q => `| ${q.name} | ${q.sites} | ${q.share}% | ${r(q.even.besideWater)} | ${r(q.busy.besideWater)} | **${r(q.ours.besideWater)}** |`).join('\n') +
  `\n\nAverage walk, spread evenly and with this plan: ` + rows.map(q => `${q.name.split(',')[0]} ${q.even.meanWalk} m and ${q.ours.meanWalk} m`).join('; ') + '.'
const exact = `| Place | Best possible score | This solver |\n|---|---|---|\n` + rows.map(q => `| ${q.name} | ${q.exact.exactValue} | ${q.ours.value} |`).join('\n')
const sat = [['Mayuge', 'satellite-check-mayuge'], ['Sherpur Sadar', 'satellite-check']].map(([n, f]) => [n, json(`results/${f}.json`)] as const)
const water = `| Size of hand-drawn water | ${sat.map(s => `${s[0]}: seen of drawn`).join(' | ')} |\n|---|${sat.map(() => '---|').join('')}\n` +
  sat[0][1].map((q: any, i: number) => `| ${q.size.replace(/^./, (c: string) => c.toUpperCase()).replace('m2', 'm²')} | ${sat.map(s => (s[1][i].drawn ? `${s[1][i].seen} of ${s[1][i].drawn}` : 'none drawn')).join(' | ')} |`).join('\n')
let md = fs.readFileSync('README.md', 'utf8')
const cell = (q: any) => `${q.water} (${q.walk} m)`
const simple = `| Place | Spread evenly | Busiest sites first | Sorted by children beside water | Within Reach |\n|---|---|---|---|---|\n` + json('results/simple-rules.json').map((q: any) => `| ${q.place} | ${cell(q.even)} | ${cell(q.busiest)} | ${cell(q.waterFirst)} | **${cell(q.plan)}** |`).join('\n')
for (const [k, v] of Object.entries({ results, exact, water, simple })) { const m = new RegExp(`(<!-- ${k} -->)[\\s\\S]*?(<!-- /${k} -->)`); if (!m.test(md)) throw new Error(k); md = md.replace(m, (_, a, b) => `${a}\n${v}\n${b}`) }
fs.writeFileSync('README.md', md); console.log([results, exact, water, simple].join('\n\n'))
