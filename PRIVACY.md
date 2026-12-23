# Privacy

Within Reach has no accounts, no analytics, no advertising and no database of children.

**What stays on the caregiver's phone.** The names, ages, phone numbers and daily marks of the children are saved in that phone's browser and nowhere else. If the browser data is cleared, they are gone.

**What the office receives.** The caregiver sends a count: how many children are enrolled, here, at home, not known yet or being looked for, how many are aged one or two, and how many minutes it took until everyone was accounted for. The count holds no names.

**How the count travels.** The code that the caregiver scans holds a key that only the office and that phone have. The phone locks every count with it (AES-GCM) and sends the locked count to this app's server on Vercel, which keeps the newest one for each centre for up to 12 hours. The server never receives the key, so it cannot read the count or the name of the centre. The caregiver can also send the count by a message, and then it passes through the messaging app that they choose.

**What stays in the planner's browser.** Reports of water, choices, checklists, costs and counts are saved on that device. A shared plan link holds the plan, the decisions, the child number if it was corrected, and the marked water, but not the notes. A file with your own sites is read in the browser and is not uploaded.

**What goes to Google Gemini.** Notes, recordings, photos, typed questions (together with the names of the sites), messages to be translated, and the request for a letter. The letter request holds the names of the gaps and says whether attendance is below the target, but it holds no counts. The free version of Gemini may use what it receives to improve Google's products, so the app asks people to leave out names and to keep people out of photos. Photos are redrawn smaller first, which also removes the location that a phone stores in them. This app does not store or log any of it.

**What goes to map services.** To build a map or show the weather, the browser asks Overture Maps, the European Commission's Global Surface Water service, WorldPop and Open-Meteo about the place that you chose. If Open-Meteo doesn't know a name, Photon is asked too. This app's own server asks for the child counts. "Use my location" only runs when you press it.

Children are shown as estimates for a whole centre, never for one home.
