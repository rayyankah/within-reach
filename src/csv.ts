// Read a programme's own list of centres, and write the plan back out.

export interface Row { name: string; lat: number; lon: number }
export interface Parsed { rows: Row[]; problems: { line: number; why: 'columns' | 'position' | 'name' }[] }

export function splitCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
    else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  row.push(cell); rows.push(row)
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean))
}

export function parseCentres(text: string, limit = 1000): Parsed {
  const table = splitCsv(text), head = (table[0] ?? []).map(h => h.toLowerCase())
  const at = (...names: string[]) => head.findIndex(h => names.includes(h))
  const n = at('name', 'centre', 'center', 'id'), a = at('lat', 'latitude'), o = at('lon', 'lng', 'long', 'longitude')
  if (n < 0 || a < 0 || o < 0) return { rows: [], problems: [{ line: 1, why: 'columns' }] }
  const rows: Row[] = [], problems: Parsed['problems'] = []
  table.slice(1, limit + 1).forEach((r, i) => {
    const lat = r[a] ? Number(r[a]) : NaN, lon = r[o] ? Number(r[o]) : NaN
    if (!r[n]) problems.push({ line: i + 2, why: 'name' })
    else if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) problems.push({ line: i + 2, why: 'position' })
    else rows.push({ name: r[n].slice(0, 80), lat, lon })
  })
  return { rows, problems }
}

/** Quote where needed, and stop a spreadsheet from running a name that starts like a formula. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => { let s = String(v); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  return '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
