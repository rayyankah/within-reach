// Where the map is. Three places are prepared in public/data/<key>/; any other place on earth is built live (src/live.ts).
export interface Place {
  key: string; name: string; country: string; lat: number; lon: number
  area: string; areas: string // what a local area is called there
  story: string; source: string; url: string
  credit: string
  tease: string // one line on the opening screen
  live?: boolean
}
export const PLACES: Place[] = [
  {
    key: 'mayuge', tease: 'Hard: the water hides in a few corners', name: 'Mayuge', country: 'Uganda', lat: 0.35, lon: 33.5, area: 'subcounty', areas: 'subcounties',
    story: 'On the shore of Lake Victoria. In a study of 505 households here, 86% had experienced a drowning incident in their area.',
    source: 'Injury Prevention, 2024', url: 'https://doi.org/10.1136/ip-2023-045106',
    credit: 'Homes: Overture Maps, with Google, Microsoft and OpenStreetMap data (ODbL). Areas: geoBoundaries, UNHCR (CC BY 3.0 IGO).',
  },
  {
    key: 'tam-nong', tease: 'Homes in long lines beside canals', name: 'Tam Nong', country: 'Vietnam', lat: 10.73, lon: 105.52, area: 'commune', areas: 'communes',
    story: 'In 2001, 810 temporary childcare centres opened across the Mekong Delta for children whose parents had to leave home to work in the flood season. In Dong Thap province the idea started in this district.',
    source: 'Mekong Delta case study, PreventionWeb', url: 'https://preventionweb.net/files/submissions/9958_Casestudy7.pdf',
    credit: 'Homes and areas: Overture Maps, with Google, Microsoft and OpenStreetMap data (ODbL).',
  },
  {
    key: 'sherpur', tease: 'Ponds scattered through the villages', name: 'Sherpur Sadar', country: 'Bangladesh', lat: 25.0, lon: 90.0, area: 'union', areas: 'unions',
    story: 'Around 8,000 village day-cares across the country were still closed in July 2026, waiting for a new project phase. Which should reopen first?',
    source: 'The Daily Star, 25 July 2026', url: 'https://www.thedailystar.net/news/bangladesh/news/who-launches-drowning-prevention-roadmap-bangladeshs-child-care-swimsafe-programmes-remain-stalled-4231901',
    credit: 'Homes: Microsoft (ODbL). Areas: geoBoundaries, BBS, OCHA (CC BY 3.0 IGO).',
  },
]
export let place: Place = PLACES[0]
export const choosePlace = (p: Place) => { place = p }
/** Called while a live map is being built, so the opening screen can show what has been found so far. */
export const progress: { run: (stage: string, n: number) => void } = { run: () => {} }

export function livePlace(name: string, country: string, lat: number, lon: number): Place {
  return {
    key: `live/${lat.toFixed(3)},${lon.toFixed(3)}`, name, country, lat, lon, area: 'part', areas: 'parts', tease: '', live: true, story: '', source: '', url: '',
    credit: 'Homes, places and water shapes: Overture Maps, with OpenStreetMap, Google, Microsoft and Meta data (ODbL, CDLA Permissive). Children: WorldPop 2020 (CC BY 4.0). Satellite water: EC JRC and Google, 1984 to 2021.',
  }
}
/** The part of the address that says which place is open. */
export const placeQuery = (p = place) => (p.live ? `?${new URLSearchParams({ at: `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`, name: p.name, country: p.country })}` : `?place=${p.key}`)
export function placeFrom(query: string): Place | null {
  const q = new URLSearchParams(query), [lat, lon] = (q.get('at') ?? '').split(',').map(Number)
  if (q.get('at') && Math.abs(lat) <= 80 && Math.abs(lon) <= 180) return livePlace((q.get('name') ?? '').slice(0, 60) || 'This place', (q.get('country') ?? '').slice(0, 40), lat, lon)
  return PLACES.find(p => p.key === q.get('place')) ?? null
}
