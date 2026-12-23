# SLAYHACKS 2026 judges' guide: the whole app in five minutes

Open [within-reach-inky.vercel.app](https://within-reach-inky.vercel.app). You do not need an account.

1. **Find (1 minute).** Press **Kisumu**, which opens at once because the app built its map earlier. Homes beside water are red. To see a map being built, go back and type a town that you know. Most towns take 10 to 40 seconds, and very large cities take longer.
2. **Choose (1 minute).** Press "Choose where to open". Pick five doors yourself and compare them with the plan. Then move the slider and watch the centres and the yearly cost change. Tap any door to overrule the plan. Under "If the water rises", press "Watch the water rise" and see the lake spread and the centres move.
3. **Get ready (1 minute).** Open the third step and choose a centre. Tick the list. Press "Write the invitation in any language", type a language that you speak and check the result. When every step is ticked, the code for the caregiver's phone appears.
4. **Every morning (1 minute).** Scan the code on the screen with your own phone, or press "Take the register yourself" if you have no phone at hand. Children arrive on their own. At half past nine three of them are missing. Press "Nobody answers" for Isaac and watch the computer: a few seconds later the office sees that someone is out looking. Then mark Musa as at home and Eli as on the way.
5. **Report (1 minute).** See the month, the centres to visit first, and the letter.

Things worth trying: report a pond in your own language, ask "Is 30 much better than 20?", switch the caregiver page to another language, and open the caregiver page on a phone in flight mode after loading it once.

The morning and the month are made up until a real centre is open, and the app says so on the screen. The AI has a free limit for each minute, so if it says that it is busy, wait a moment and try again.

| What to check | Where |
|---|---|
| Choosing the centres | `src/solver.ts` |
| Building a map anywhere | `src/live.ts`, `server/children.ts` |
| Moving the water's edge | `src/high-water.ts`, `src/distance.ts` |
| The map for computers without 3D graphics (add `?flat` to the address to see it) | `src/flat-map.ts` |
| Who is missing, and when a morning may be closed | `src/kit.ts` |
| How a count travels, and why the server cannot read it | `src/desk.ts`, `server/desk.ts`, `test/desk.test.ts` |
| Every AI request, its limits and its checks | `server/` |
| Tests | `test/`, run on every push |
| Every measured number | `results/`, made by `scripts/` |
