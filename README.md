# Nine to One

**About 8,000 village day-cares that keep toddlers away from ponds have closed. If you can reopen only twenty this month, which twenty?**

Nine to One is a planning map for that decision. A programme officer sets how many centres the budget allows. The map shows which to open first and why. Former caregivers can report water near homes by speaking Bangla, and the plan updates.

## The problem

- In rural Bangladesh most drownings of children under five happen in ponds and ditches less than 20 m from home, between 9 am and 1 pm, while caregivers are busy with housework ([Injury Epidemiology, 2021](https://injepijournal.biomedcentral.com/articles/10.1186/s40621-021-00351-9)).
- Village creches work. In a study where 116,054 children were exposed to the interventions, the risk ratio for creche-only children was 0.34 at age one, 0.09 at two and 0.04 at three ([Alonge et al., 2020](https://link.springer.com/article/10.1186/s40621-020-00245-2)).
- The first phase of the government's day-care project ended in December 2025 ([Prothom Alo](https://en.prothomalo.com/opinion/op-ed/xc7ej3lqr5)). In July 2026 around 8,000 centres were still closed, waiting for the second phase to be approved ([The Daily Star](https://www.thedailystar.net/news/bangladesh/news/who-launches-drowning-prevention-roadmap-bangladeshs-child-care-swimsafe-programmes-remain-stalled-4231901)).
- Distance from home is one of the two most common reasons children do not attend ([IJERPH, 2022](https://www.mdpi.com/1660-4601/19/15/9537)).

## Who decides what

| Step | Done by |
|---|---|
| Turn a spoken or typed Bangla note into a hazard record | AI (Gemini) |
| Check that record and mark the place | The caregiver |
| Choose centres and hand out places | Fixed rules, no AI |
| Approve the plan | The programme officer |

## What the app does

- Moves the plan as you change the budget, and gives a reason for every centre it opens.
- Marks each choice as firm or close. It solves the plan again with nine mixes of the numbers I chose myself, and counts how often each centre still opens. Close calls are the ones to visit first.
- Lets the officer overrule it: always open a centre, or leave one out.
- Reads a caregiver's Bangla note and shows what it understood. Every field can be corrected before it counts. You can also fill the form in by hand, without AI.
- Loads a programme's own centres from a CSV file, which stays on the device, and exports the plan as CSV or a printed list.
- Works in English and Bangla, on a phone or a laptop.

## Results

These numbers are for Sherpur Sadar upazila: 178 simulated centres, 20 reopened, 500 places. The middle column counts places going to children aged 1-4 who live beside mapped water.

| Rule | Places beside water | Average walk |
|---|---|---|
| Spread evenly over the unions (mean of 200 random draws) | 94 | 213 m |
| Centres with the most children nearby | 280 | 204 m |
| Nine to One, no union above 3 centres (the default) | 319 | 224 m |
| Nine to One, no limit per union | 391 | 247 m |

Children walk a little further under the plan, and the app says so.

An exact solver (HiGHS) proves that the best possible plan scores 852.8 with the union limit and 932.3 without it. The solver in the browser gets 851.9 and 931.5 (`results/exact.json`, `results/compare.json`).

### How well the AI reads notes

I wrote 30 more notes before running the AI on any of them, and did not change the prompt afterwards. They cover dialect, Banglish, English, notes that are not reports, and one that tries to give the AI orders. It read 25 of the 30 fully right. The five mistakes:

- a ditch that had already been filled in was accepted as a hazard
- "there is no pond near us" was accepted as a report
- a fish enclosure was called "other" where I expected "pond"
- "not even one metre" was left without a distance
- an open pit was marked as unfenced, though the note never mentioned a fence

This is why a person checks every note before it reaches the map. I wrote the notes myself; they were not collected from caregivers. Three notes spoken by a synthetic voice were read right, but recordings of real people are not tested yet (`results/heldout.json`, `scripts/notes-heldout.json`).

### How much water the satellite misses

I compared the satellite layer with 57 ponds and wetlands that OpenStreetMap volunteers had drawn by hand.

| Size of hand-drawn water | Drawn | Satellite saw any water |
|---|---|---|
| Under 500 m² | 27 | 0 |
| 500 to 1,000 m² | 6 | 1 |
| 1,000 to 5,000 m² | 10 | 2 |
| Over 5,000 m² | 14 | 10 |

The small ponds beside houses are the ones it cannot see, so the caregivers' reports matter. The map adds the hand-drawn shapes under 5,000 m². It leaves larger ones to the satellite, because the four biggest were at most 10% wet in its images (`results/satellite-check.json`, `prep/08_satellite_check.py`).

### What one report changes

I placed a single made-up report of an unfenced ditch at 300 random homes with no mapped water nearby. It changed which centres open 18 times (`results/demo.json`, `scripts/demo-numbers.ts`). Most of the time it takes several reports.

## Run it

```
npm install
copy .env.example .env.local      # add a free Gemini API key
npm run dev
npm test                          # 23 tests
```

The map and planner work without a key. Only new notes need one; the three on-screen examples have saved answers.

## Data

| Layer | Source | Licence |
|---|---|---|
| Homes | Microsoft Global ML Building Footprints | ODbL |
| Children aged 1-4 | WorldPop 2025, R2025A, 100 m | CC BY 4.0 |
| Unions | geoBoundaries; Bangladesh Bureau of Statistics, OCHA | CC BY 3.0 IGO |
| Small ponds | OpenStreetMap contributors, through Overture Maps | ODbL |
| Water | Contains modified Copernicus Sentinel data, 4 dates, Oct 2025 to Feb 2026 | Copernicus terms |

`prep/` holds the scripts, in order. Raw files are not in the repository.

## Limits

- **Centre positions are simulated.** The programme's list is not public.
- **Satellite pixels are 10 m wide.** Most small ponds are missed, as shown above, and the images are from October to February, so monsoon water is not there. No water on the map does not mean a place is safe.
- "Beside water" means within 50 m of a mapped water pixel, not the 20 m in the research, because the pixels are too coarse for 20 m.
- Child numbers are estimates. Many homes are missing from the building map.
- Walks are straight-line distance times 1.25. Canals without bridges are not considered.
- Counting a place beside water as worth three others, and halving a place's value at the longest walk, are my choices, not findings. If water counts for nothing extra, the plan changes completely: only 25 places go to children beside water. The nine versions in the app do not include that case.
- The comparison shows how well the plan meets its own goal on this data. It does not show drownings prevented, so the app shows no such number.
- Nobody from the programme has used this yet.
- I adjusted the prompt on 8 earlier notes, which it now reads right. Those 8 are not evidence of accuracy.

## Privacy

Notes go to Google Gemini to be read. The app asks people not to say names. Reports and choices are saved in the browser on that device, not on a server, and can be cleared there. Child numbers are shown per centre, never per home.

Built with help from AI coding tools. Code: MIT.
