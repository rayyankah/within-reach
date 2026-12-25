![SLAYHACKS 2026: Within Reach, childcare that keeps small children away from water](docs/images/slayhacks.jpg)

# Within Reach

I built this for SLAYHACKS 2026. Within Reach helps a childcare programme choose where to open its centres, get each one ready, and find out every morning which child has not arrived. It works for any town or village on earth.

![One morning on the caregiver's phone](docs/images/morning.gif)

**Open it: [within-reach-inky.vercel.app](https://within-reach-inky.vercel.app)** · [Video, 2:58](https://youtu.be/AnPFpOIYn0c) · [Story on Devpost](https://devpost.com/software/within-reach-d6hqou) · [Judges' guide](docs/JUDGES.md) · [Privacy](PRIVACY.md)

About 300,000 people drown every year, and nearly a quarter of them are children under five ([WHO, 2026](https://www.who.int/news-room/fact-sheets/detail/drowning)). In the Mekong floods of 2000 and 2001, 642 children died. Drowning was the main cause, and many of the children who drowned had been left at home while their parents were out looking for help, food or work. In 2001, 810 temporary childcare centres opened across the delta ([case study](https://preventionweb.net/files/submissions/9958_Casestudy7.pdf)).

The World Health Organization says that childcare in the community can reduce the risk. In a study in rural Bangladesh where 116,054 children were exposed to the interventions, the risk ratio for children in day-care alone was 0.34 at age one, 0.09 at two and 0.04 at three ([Alonge et al., 2020](https://link.springer.com/article/10.1186/s40621-020-00245-2)). But a centre only protects the children who come. When researchers followed 400 of these centres, daily attendance was below the 80% target, and children aged one and two, who are most at risk, came least regularly ([Injury Prevention, 2022](https://doi.org/10.1136/injuryprev-2020-044066)).

That is why this app does not stop at the map.

## The five steps

1. **Find.** Type any place. The app builds a map from open data while you wait. The six towns below took 24 to 36 seconds on my home connection, and Kisumu is kept ready so that it opens at once. The map shows every mapped home, estimates of how many small children live there, water, and the schools, halls and places of worship that could be asked for a room. Homes beside water are red. People can report a pond that the map missed, by speaking or typing in their own language, or with a photo. If you know the real number of children, you can correct the estimate.
2. **Choose.** Set the budget and the planner picks the centres that reach the most children beside water, with a reason for each one and the cost for a year. You can overrule it. You can also play a short game first, where you try to pick five centres yourself. And you can bring the water up to 100 metres closer, as in a flood, and watch the centres and the cost change.
3. **Get ready.** A chosen building is not a safe centre yet, so each one gets a list to work through: the room, the gate, the water, two trained carers and the families. AI looks for water that a child could reach in a photo of the yard, and each thing it finds becomes a step on the list. It also writes the invitation in the parents' language. When everything is done, the caregiver scans a code and gets the register on a phone.
4. **Every morning.** The caregiver taps each child who arrives. At half past nine the phone lists the children who are missing, with the youngest ones who live beside water first. The caregiver calls the family. If nobody answers, someone goes to look, starting with the water, and the clock runs until the child is safe. The morning cannot be closed while a child is unaccounted for. The page works without internet, in twelve languages. Each new count goes to the office by itself within a few seconds, or as soon as there is a connection again. It is locked on the phone, so the office sees numbers, the server sees nothing it can read, and nobody else sees a name.
5. **Report.** After a month the app shows how many children came, how the youngest compare with the others, and which centres need a visit first. AI drafts a letter to the people who pay for the centres, with gaps that the app fills with the real counts.

You can also ask a question in any language at any step, such as "Is 30 much better than 20?".

## Who decides what

| Step | Done by |
|---|---|
| Turn a spoken or typed note into a record of the water | AI (Gemini) |
| Mark open water in a photo | AI (Gemini) |
| Turn a question into steps the planner can run | AI (Gemini) |
| Translate a message to parents, translate it back and compare the facts | AI (Gemini), three separate calls |
| Draft the letter, with gaps instead of numbers | AI (Gemini) |
| Say what to do about each kind of water, and what to do when a child is missing | Fixed text, no AI |
| Choose sites, hand out places, decide who is missing, add up the month | Fixed rules, no AI |
| Check every report, tick every step, approve the plan, send every message | A person |

## Results

### Three prepared places

These three have fixed data in this repository, so the numbers can be checked again. The sites in them are simulated.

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

### Six places built live

On 23 December 2026 I opened these in the app as a visitor would. The sites are real buildings on open maps, or groups of homes that have none nearby.

| Place | Mapped homes | Children beside water | Spread evenly | Busiest sites first | Within Reach |
|---|---|---|---|---|---|
| Kisumu, Kenya | 55,522 | 1,034 | 134 | 104 | **473** |
| Porto-Novo, Benin | 116,915 | 973 | 77 | 162 | **409** |
| Thatta, Pakistan | 33,696 | 395 | 49 | 26 | **256** |
| Iquitos, Peru | 63,812 | 343 | 94 | 8 | **256** |
| Dhaka, Bangladesh | 85,421 | 11,660 | 409 | 431 | **500** |
| Butterworth, Malaysia | 54,055 | 12,432 | 374 | 489 | **500** |

Twenty centres, about 500 places, average of 200 even spreads (`results/live-places.json`). As long as the open data stays the same, the app builds the same map for the same town every time, so you can type any of these and check the numbers. In Dhaka and Butterworth so many children live beside water that almost any choice does well. In Iquitos the app itself warns that the child number looks too low for so many homes.

### What does the planner add to a simple list?

Someone could sort the sites by how many children beside water live near each one, and open the first twenty. That list needs this app's map, and it is the strongest simple rule I could think of. Both follow the same limit for each area. The number is places for children beside water, with the average walk after it.

<!-- simple -->
| Place | Spread evenly | Busiest sites first | Sorted by children beside water | Within Reach |
|---|---|---|---|---|
| Kisumu, Kenya | 134 (167 m) | 104 (82 m) | 433 (223 m) | **473 (204 m)** |
| Sherpur Sadar, Bangladesh | 94 (213 m) | 280 (204 m) | 316 (239 m) | **319 (224 m)** |
| Mayuge, Uganda | 5 (180 m) | 0 (136 m) | 42 (200 m) | **41 (147 m)** |
| Tam Nong, Vietnam | 271 (254 m) | 487 (196 m) | 486 (197 m) | **496 (192 m)** |
<!-- /simple -->

So most of the gain comes from knowing who lives beside water. In Kisumu the planner then adds 40 more of these places and makes the average walk 19 metres shorter. In Tam Nong it adds ten. In Mayuge the list gets one place more than the plan, with an average walk that is 53 metres longer. In Sherpur Sadar the list and the plan both lose places to the limit for each area. Without the limit the plan reaches 391 and the list 381, and the limit can be switched off in the app (`scripts/simple-rules.ts`).

### What if the water comes closer?

![The water comes 60 metres closer in Kisumu, and the centres move](docs/images/high-water.gif)

In Kisumu I moved the edge of all mapped water 60 metres outwards. The children beside water went from 1,034 to 2,993. The same 20 centres had a place for 46 of every 100 of them before, and for 17 of every 100 after. Five centres moved. To protect the same share as before, the plan would need about 60 centres, which is $24,960 a year at $416 for each one (`results/high-water.json`).

The water spreads by the same distance everywhere, because the app does not know how high the ground is. So this is a question you can ask the plan, and it is not a flood forecast.

### Can the child numbers be trusted?

The prepared places use WorldPop's 2025 estimate. Live places use a different source, which counts children under five in 30 m squares. I compared the two where I had both:

| Place | WorldPop 2025, ages 1 to 4 | Live source, four fifths of under-fives |
|---|---|---|
| Mayuge | 54,803 | 54,883 |
| Sherpur Sadar | 48,479 | 45,761 |
| Tam Nong | 3,482 | 6,146 |

They agree well in two places and not in the third. This is why the number can be corrected.

### Does the planner always keep its rules?

I ran it on 4,000 small random maps and compared each answer with every possible choice. No rule was broken. It found the best choice in 3,999 of them, and in the other one it reached 99.4% of the best score (`scripts/random-cases.ts`). Another 3,000 random mornings check that the register always counts every child exactly once (`test/kit.test.ts`).

### Does it notice a bad translation?

On 23 December the AI translated an invitation into Luganda, and the translation said that the centre was closing, with the wrong hours. So the app now compares the facts and stops the message if one has changed. I gave it that translation and seven others in which I had changed one fact. It caught all 8, and it raised no alarm on three good ones (`results/translation-check.json`). This is a small test, and a person who speaks the language should still read every message.

The letter to the people who pay had a similar problem. One draft said that carers make 2,889 calls every morning, and that was the total for the whole month. So a second reading now checks that every number is used for what it means, and a letter that fails is written again. I gave it that sentence and four other mistakes, such as a yearly cost written as a monthly one. It caught all 5, and it raised no alarm on the correct letter (`results/letter-check.json`). This is a small test too, so the app asks you to read the letter before you send it.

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

The test has 20 short questions written for it, mostly in English, with a few in other languages and a few that are off topic or try to trick it. All 20 became the right steps (`results/ask-test.json`). The photo reader has been tried on three real photos and one drawing. It marked a river and a pot of water, found nothing in a dry yard, and found a pond (`results/photo-test.json`). That is far too few to say how often it is right.

## Run it

```
npm install
copy .env.example .env.local      # add a free Gemini API key
npm run dev
npm test
```

The map, the planner, the checklist, the register and the report work without a key. New notes, photos, typed questions, translations and letters need one.

## Data

| Layer | Source | Licence |
|---|---|---|
| Homes, Bangladesh | Microsoft Global ML Building Footprints | ODbL |
| Homes, Uganda and Vietnam | Overture Maps, with Google, Microsoft and OpenStreetMap buildings | ODbL |
| Children aged 1-4, prepared places | WorldPop 2025, R2025A, 100 m | CC BY 4.0 |
| Children under five, live places | High Resolution Settlement Layer, Meta and CIESIN (Columbia University), 30 m. WorldPop 2020 where it has no data | CC BY 4.0 |
| Local areas, Bangladesh | geoBoundaries; Bangladesh Bureau of Statistics, OCHA | CC BY 3.0 IGO |
| Local areas, Uganda | geoBoundaries; UNHCR | CC BY 3.0 IGO |
| Local areas, Vietnam | Overture Maps | ODbL |
| Small ponds | OpenStreetMap contributors, through Overture Maps | ODbL |
| Homes, sites, water shapes and names, live places | Overture Maps, newest release, read in the browser | ODbL and CDLA Permissive 2.0 |
| Water from satellites, live places | Global Surface Water, European Commission Joint Research Centre, 1984 to 2021, 30 m | Free to use with credit |
| Place search | Open-Meteo, with GeoNames data. Photon by komoot, with OpenStreetMap data, when the first is down or doesn't know the name | CC BY 4.0, ODbL |
| Tomorrow's rain | Open-Meteo | CC BY 4.0 |
| Water, prepared places | Contains modified Copernicus Sentinel data, four dates per place, Oct 2025 to Aug 2026 | Copernicus terms |
| Globe | Natural Earth | Public domain |

Raw files are not in the repository.

The photo in `docs/images/photo.jpg` is a still from a Pexels video by khanhhoangminh.

## Limits

- **No childcare programme has used this yet.** The register and the monthly report have only been tried with made-up classes.
- **The sites in the three prepared places are simulated.** Elsewhere they are real buildings, but nobody has asked their owners.
- **Satellite pixels are 10 m wide, and 30 m in live places.** Most small ponds are missed. No water on the map does not mean a place is safe.
- "Beside water" means within 50 m of mapped water. The research in Bangladesh found most drownings within 20 m of home, but the pixels are too coarse for that.
- The map keeps water seen on at least two of four dates, so it leaves the flood season out, although drowning is more common in the rainy months. In Tam Nong, water covered 38% of the satellite window in late November and about 6% from January to March (`results/satellite-dates.txt`).
- Child numbers are estimates, and "homes" are all mapped buildings, including shops and sheds. Some homes are missing.
- The rising water ignores hills and river banks. It shows how the plan would change, and it cannot say where a flood will go.
- Walks are straight-line distance times 1.25. Canals without bridges are not considered.
- Counting a place beside water as worth three others, and halving a place's value at the longest walk, are my choices, not findings. In Sherpur Sadar, if water counts for nothing extra, only 25 places go to children beside water.
- The strongest evidence for this kind of centre comes from Bangladesh. It may not carry over unchanged to other countries. The Uganda study covers drowning at all ages.
- The comparison shows how well the plan meets its own goal on this data. It does not show drownings prevented, so the app shows no such number.
- The checklist follows how the Anchal centres in Bangladesh are set up. A programme should compare it with its own rules and with local law.
- The advice to look in the water first comes from the American Academy of Pediatrics, which writes about pools ([healthychildren.org](https://www.healthychildren.org/English/safety-prevention/at-play/pages/pool-dangers-drowning-prevention-when-not-swimming-time.aspx)). The app applies it to open water.
- The caregiver page was translated by AI and translated back as a check. Native speakers have not read it yet.
- Live maps read Overture's public tile files, which Overture makes mainly for its own map viewer. A programme that relies on this app should keep its own copy of them.
- Counts from the phones pass through a short-lived cache at Vercel, which may drop one early. The phone shows when its count was sent, and it can still send the count as a message.
- If the open map service is down, a new town cannot be built. Kisumu then opens from a saved copy, and the screen says so. The three prepared places always work.
- The AI has a free limit for each minute and each day. When it is used up, the app says so, and every step can still be done by hand.

## Privacy

Children's names stay on the caregiver's phone. The office gets numbers only, locked with a key that the server never receives. There are no accounts, no analytics and no database of children. The [privacy page](PRIVACY.md) lists everything that leaves the device.

Built with help from AI coding tools. Code: MIT.
