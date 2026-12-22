# Within Reach

**The water is within reach. Someone watching should be too.**

About 300,000 people drown every year, and nearly a quarter of them are children under five ([WHO, 2026](https://www.who.int/news-room/fact-sheets/detail/drowning)). The World Health Organization says supervised childcare in the community can reduce the risk, and childcare is part of the [PROTECT strategies](https://www.who.int/news/item/23-07-2026-who-launches-seven-strategies-to-prevent-drowning) it launched in July 2026. But a programme with money for twenty centres still has to decide where they go.

Within Reach is a planning map for that decision. It shows where small children live closest to open water, picks the sites that would reach them, and gives a reason for each one. People who live there can report a pond the map is missing, by speaking or typing in their own language.

## Three places, three stories

| Place | Why here |
|---|---|
| Mayuge, Uganda, on Lake Victoria | In a study of 505 lakeside households, 85.7% had experienced a drowning incident in their area, and 64.2% reported no safety measures such as signs or fences ([Injury Prevention, 2024](https://doi.org/10.1136/ip-2023-045106)). |
| Sherpur Sadar, Bangladesh | Around 8,000 village day-cares across the country were still closed in July 2026, waiting for a new project phase ([The Daily Star](https://www.thedailystar.net/news/bangladesh/news/who-launches-drowning-prevention-roadmap-bangladeshs-child-care-swimsafe-programmes-remain-stalled-4231901)). |
| Tam Nong, Vietnam, in the Mekong Delta | In 2001, 810 temporary childcare centres opened across the delta for children whose parents had to leave home to work. In Dong Thap province the idea started in this district ([case study](https://preventionweb.net/files/submissions/9958_Casestudy7.pdf)). |

The same code runs all three. To add a district, put its name and bounding box in `prep/places.py` and run the scripts in `prep/` numbered 10 to 12. They use open data that covers most countries.

There is good evidence that centres like these work. In a study in rural Bangladesh where 116,054 children were exposed to the interventions, the risk ratio for children in day-care alone was 0.34 at age one, 0.09 at two and 0.04 at three ([Alonge et al., 2020](https://link.springer.com/article/10.1186/s40621-020-00245-2)).

## Who decides what

| Step | Done by |
|---|---|
| Turn a spoken or typed note into a record of the water | AI (Gemini) |
| Mark open water in a photo | AI (Gemini) |
| Turn a question into steps the planner can run | AI (Gemini) |
| Check the record and mark the place | The person reporting |
| Say what to do about each kind of water | Fixed text, no AI |
| Choose sites and hand out places | Fixed rules, no AI |
| Approve the plan | The programme officer |

## Five stops

1. **Your turn.** You have money for five centres. Tap five doors, see how many places go to children beside water, then compare your five with an even spread and with the plan.
2. **The plan.** Move the budget and the plan moves with it, with a reason for every site it opens.
3. **One morning.** Watch 9:00 to 13:00 with the plan, with an even spread, or with no centres. Gold lights are children from beside the water walking to an open door. Red lights are children beside mapped water with no place. It is a drawing of the plan, not a record of real children.
4. **Mark water.** Say it, type it or show a photo. A person checks every report, and the plan is worked out again.
5. **Ask.** Type a question in any language, such as "Is 30 much better than 20?". AI turns it into steps from a fixed list, and the planner supplies every number. A reply from the AI that contains a digit is thrown away.

It also:

- Marks each choice as firm or close. It solves the plan again with nine mixes of the numbers I chose myself, and counts how often each site still opens. Close calls are the ones to visit first.
- Lets the officer overrule it: always open a site, or leave one out.
- Reads a note in the speaker's language and shows what it understood in English. Every field can be corrected before it counts. You can also fill the form in by hand, without AI.
- Loads a programme's own sites from a CSV file, which stays on the device, and exports the plan as CSV or a printed list.

## Results

Twenty sites open, 25 places each, 500 places in all. The numbers are places going to children aged 1-4 who live beside mapped water.

<!-- results -->
| Place | Sites to choose from | Children beside water | Spread evenly | Busiest sites first | Within Reach |
|---|---|---|---|---|---|
| Mayuge, Uganda | 160 | 0.6% | 5 | 0 | **41** |
| Sherpur Sadar, Bangladesh | 178 | 6.0% | 94 | 280 | **319** |
| Tam Nong, Vietnam | 120 | 73.6% | 271 | 487 | **496** |

Average walk, spread evenly and with this plan: Mayuge 180 m and 147 m; Sherpur Sadar 213 m and 224 m; Tam Nong 254 m and 192 m.
<!-- /results -->

In Mayuge homes are spread inland, so few small children live within 50 m of mapped water and even the best plan has few of them to reach. In Tam Nong most sites are already beside a canal, so opening the busiest ones first does nearly as well.

Even spread is the mean of 200 random draws. The plan limits how many sites one local area can get. The tables are written from the saved results by `scripts/readme-tables.ts`.

An exact solver (HiGHS) proves the best score any plan could reach under the same rules:

<!-- exact -->
| Place | Best possible score | This solver |
|---|---|---|
| Mayuge, Uganda | 485.1 | 485.1 |
| Sherpur Sadar, Bangladesh | 852.8 | 851.9 |
| Tam Nong, Vietnam | 1207.4 | 1205.8 |
<!-- /exact -->

### How well the AI reads notes

The test has 30 notes in ten languages. The notes and their answers were fixed before the current prompt read any of them, and I did not change the prompt afterwards: English, Spanish, French, Portuguese, Vietnamese, Swahili, Hindi, Indonesian, Arabic and Tagalog. It read 29 of the 30 fully right. The mistake was a Tagalog stream recorded as a pond (`results/languages.json`). Google's service was busy for three of the notes, and those answers come from asking again.

Another 30 notes, mostly Bangla, scored 25 with an older prompt and 26 with this one. I had seen their results before I changed the prompt, so they are a check that nothing broke, not a clean test (`results/heldout.json`, `results/heldout-again.json`).

The notes are short and were written for this test. Recordings of real people are not tested yet. This is why a person checks every note before it reaches the map.

### How much water the satellite misses

I compared the satellite layer with ponds, lakes and wetlands that OpenStreetMap volunteers had drawn by hand.

<!-- water -->
| Size of hand-drawn water | Mayuge: seen of drawn | Sherpur Sadar: seen of drawn |
|---|---|---|
| Under 500 m² | 0 of 5 | 0 of 27 |
| 500 to 1,000 m² | none drawn | 1 of 6 |
| 1,000 to 5,000 m² | 0 of 1 | 2 of 10 |
| Over 5,000 m² | 6 of 6 | 10 of 14 |
<!-- /water -->

The small ponds beside houses are the ones it cannot see, so people's reports matter. The map adds hand-drawn shapes under 5,000 m² and leaves larger ones to the satellite, because some of the biggest drawn shapes were almost dry in its images.

### What one report changes

In Sherpur Sadar I placed a single made-up report of an unfenced ditch at 300 random homes with no mapped water nearby. It changed which sites open 18 times (`results/demo.json`). Most of the time it takes several reports.

### How well it understands questions

The test has 20 short questions written for it, mostly in English, with a few in other languages and a few that are off topic or try to trick it. All 20 became the right steps (`results/ask-test.json`). The photo reader has only been tried on a drawing so far, not on real photos.

## Run it

```
npm install
copy .env.example .env.local      # add a free Gemini API key
npm run dev
npm test
```

The map and planner work without a key. New notes, photos and typed questions need one. The on-screen examples and suggested questions do not.

## Data

| Layer | Source | Licence |
|---|---|---|
| Homes, Bangladesh | Microsoft Global ML Building Footprints | ODbL |
| Homes, Uganda and Vietnam | Overture Maps, with Google, Microsoft and OpenStreetMap buildings | ODbL |
| Children aged 1-4 | WorldPop 2025, R2025A, 100 m | CC BY 4.0 |
| Local areas, Bangladesh | geoBoundaries; Bangladesh Bureau of Statistics, OCHA | CC BY 3.0 IGO |
| Local areas, Uganda | geoBoundaries; UNHCR | CC BY 3.0 IGO |
| Local areas, Vietnam | Overture Maps | ODbL |
| Small ponds | OpenStreetMap contributors, through Overture Maps | ODbL |
| Water | Contains modified Copernicus Sentinel data, four dates per place, Oct 2025 to Aug 2026 | Copernicus terms |
| Globe | Natural Earth | Public domain |

Raw files are not in the repository.

## Limits

- **The sites are simulated.** Real lists of childcare sites are not public.
- **Satellite pixels are 10 m wide.** Most small ponds are missed. No water on the map does not mean a place is safe.
- "Beside water" means within 50 m of mapped water. The research in Bangladesh found most drownings within 20 m of home, but the pixels are too coarse for that.
- The map keeps water seen on at least two of four dates, so it leaves the flood season out, although drowning is more common in the rainy months. In Tam Nong, water covered 38% of the satellite window in late November and about 6% from January to March (`results/satellite-dates.txt`).
- Child numbers are estimates, and "homes" are all mapped buildings, including shops and sheds. Some homes are missing.
- Walks are straight-line distance times 1.25. Canals without bridges are not considered.
- Counting a place beside water as worth three others, and halving a place's value at the longest walk, are my choices, not findings. In Sherpur Sadar, if water counts for nothing extra, only 25 places go to children beside water.
- The strongest evidence for this kind of centre comes from Bangladesh. It may not carry over unchanged to other countries. The Uganda study covers drowning at all ages.
- The comparison shows how well the plan meets its own goal on this data. It does not show drownings prevented, so the app shows no such number.
- No programme has used this yet.

## Privacy

Notes, photos and typed questions go to Google Gemini to be read, and a question is sent together with the names of the sites. The app asks people not to say names and to keep people out of photos. Photos are redrawn smaller first, which removes the location a phone stores in them. A shared plan link holds the plan, your decisions and the marked water, but not the notes. Reports and choices are saved in the browser on that device, not on a server, and can be cleared there. Child numbers are shown per site, never per home.

Built with help from AI coding tools. Code: MIT.
