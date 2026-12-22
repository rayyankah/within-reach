# Nine to One

**About 8,000 village day-cares that keep toddlers away from ponds have closed. If you can reopen only twenty this month, which twenty?**

Nine to One is a planning map for that decision. A programme officer sets how many centres the budget allows. The map shows which to open first and why. Former caregivers can report water near homes by speaking Bangla, and the plan updates.

## The problem

- In rural Bangladesh most drownings of children under five happen in ponds and ditches less than 20 m from home, between 9 am and 1 pm, while caregivers are busy with housework ([Injury Epidemiology, 2021](https://injepijournal.biomedcentral.com/articles/10.1186/s40621-021-00351-9)).
- Village creches work. In a study where 116,054 children were exposed to the interventions, the risk ratio for creche-only children was 0.34 at age one, 0.09 at two and 0.04 at three ([Alonge et al., 2020](https://link.springer.com/article/10.1186/s40621-020-00245-2)).
- About 8,000 government centres closed in December 2025 when the project's first phase ended. In July 2026 they were still closed ([The Daily Star](https://www.thedailystar.net/news/bangladesh/news/childrens-drowning-risk-grows-care-centres-remain-shut-4224186)).
- Distance from home is one of the two most common reasons children do not attend ([IJERPH, 2022](https://www.mdpi.com/1660-4601/19/15/9537)).

## Who decides what

| Step | Done by |
|---|---|
| Turn a spoken or typed Bangla note into a hazard record | AI (Gemini) |
| Check that record and mark the place | The caregiver |
| Choose centres and hand out places | Fixed rules, no AI |
| Approve the plan | The programme officer |

## Results

Sherpur Sadar upazila, 178 simulated centres, 20 reopened, 500 places. Places going to children aged 1-4 who live beside mapped water:

| Rule | Places beside water | Average walk |
|---|---|---|
| Spread evenly over the unions (mean of 200 random draws) | 93 | 215 m |
| Centres with the most children nearby | 274 | 208 m |
| **Nine to One, no union above 3 centres (the default)** | **318** | 232 m |
| Nine to One, no limit per union | 389 | 255 m |

The plan costs a slightly longer walk, and the app says so.

- **Close to the best possible.** An exact solver (HiGHS) proves the best plan scores 841.1 with the union limit and 917.9 without. The browser solver scores 840.7 and 917.4. Source: `results/exact.json`, `prep/06_exact.py`.
- **Fast.** 0.05 to 0.25 seconds in Node on an ordinary laptop, for 10 to 40 centres. Source: `results/compare.json`, `scripts/compare.ts`.
- **Reading notes.** 8 of 8 written test notes were read fully right, including dialect, Banglish and a note that tells the AI to lie. Three notes spoken by a synthetic voice were also read right. Real recordings are not tested yet. Source: `results/`.
- **Tests.** 14 automated tests: `npm test`.

## Run it

```
npm install
copy .env.example .env.local      # add a free Gemini API key
npm run dev
npm test
```

The map and planner work without a key. Only new notes need one; the three on-screen examples have saved answers.

## Data

| Layer | Source | Licence |
|---|---|---|
| Homes | Microsoft Global ML Building Footprints | ODbL |
| Children aged 1-4 | WorldPop 2025, R2025A, 100 m | CC BY 4.0 |
| Unions | geoBoundaries; Bangladesh Bureau of Statistics, OCHA | CC BY 3.0 IGO |
| Water | Contains modified Copernicus Sentinel data, 4 dates, Oct 2025 to Feb 2026 | Copernicus terms |

`prep/` holds the scripts, in order. Raw files are not in the repository.

## Limits

- **Centre positions are simulated.** The programme's list is not public.
- **Satellite pixels are 10 m wide.** Small ponds under trees are missed. No water on the map does not mean a place is safe. We have not measured how many are missed.
- "Beside water" means within 50 m of a mapped water pixel, not the 20 m in the research, because the pixels are too coarse for 20 m.
- Child numbers are estimates. Many homes are missing from the building map.
- Walks are straight-line distance times 1.25. Canals without bridges are not considered.
- Counting a place beside water as worth three others, and halving a place's value at the longest walk, are our choices, not findings.
- The comparison shows how well the plan meets its own goal on this data. It does not show drownings prevented, so the app shows no such number.
- Nobody from the programme has used this yet.
- The written test notes were made by us and the prompt was adjusted on them.

## Privacy

Notes go to Google Gemini to be read. The app asks people not to say names. Reports stay in the browser tab and are not stored. Child numbers are shown per centre, never per home.

Built with help from AI coding tools. Code: MIT.
