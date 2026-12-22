// The places on the opening globe. Data for each one is in public/data/<key>/.
export interface Place {
  key: string; name: string; country: string; lat: number; lon: number
  area: string; areas: string // what a local area is called there
  story: string; source: string; url: string
  credit: string
  tease: string // one line on the opening screen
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
export const choosePlace = (key: string | null) => { place = PLACES.find(p => p.key === key) ?? place }
