// Does the second reading notice a number that is used for the wrong thing? One letter the app really wrote on 23 December 2026, copies with one mistake each, and three good letters.
// Run: node --import ./scripts/ts.mjs --env-file=.env.local scripts/check-letters.ts
import fs from 'node:fs'
import { FACTS, letter, misused } from '../server/write.js'
const key = process.env.GEMINI_API_KEY!, all = Object.keys(FACTS)
const good = `Dear Friends,\n\nWe run {centres} childcare centres in {place}, with {places} places in all. Running them costs {cost} for one year.\n\nOn an average morning, {attendance} of the enrolled children come. Among children aged one and two it is {young}, and among the older ones it is {older}. During the month our carers asked {checks} times where a child was, and on a usual morning everyone was accounted for after {minutes}.\n\nWe will first visit {visit}.\n\nThe programme team`
const wrong: [string, string, string][] = [
  ['the letter from 23 December', 'During the month our carers asked {checks} times where a child was, and on a usual morning everyone was accounted for after {minutes}.', 'Every morning, if a child does not arrive, carers make {checks} calls to ask where the child is, and in {minutes} everyone is accounted for.'],
  ['a year became a month', 'Running them costs {cost} for one year.', 'Running them costs {cost} every month.'], ['all places became one centre', 'We run {centres} childcare centres in {place}, with {places} places in all.', 'We run {centres} childcare centres in {place}. Each centre has {places} places.'],
  ['the ages were swapped', 'Among children aged one and two it is {young}, and among the older ones it is {older}.', 'Among children aged one and two it is {older}, and among the older ones it is {young}.'], ['coming became missing', 'On an average morning, {attendance} of the enrolled children come.', 'On an average morning, {attendance} of the enrolled children stay away.'],
]
const bad = wrong.map(([name, a, b]) => { if (!good.includes(a)) throw new Error(name); return { name, text: good.replace(a, b) } })
const caught = await Promise.all(bad.map(async b => ({ name: b.name, said: await misused(b.text, all, key).catch(e => [`ERROR ${e.message}`]) }))), fine = await misused(good, all, key)
const written = []; for (const language of ['English', 'Spanish', 'Swahili']) { const l = await letter({ language, facts: all, sample: true, below: true }, key).catch(e => ({ text: 'ERROR ' + e.message })); written.push({ language, text: l.text }) }
fs.writeFileSync('results/letter-check.json', JSON.stringify({ measured: new Date().toISOString().slice(0, 10), wrongLetters: caught, falseAlarmsOnTheGoodLetter: fine, written }, null, 1) + '\n')
for (const c of caught) console.log(c.said.length && !c.said[0].startsWith('ERROR') ? 'caught' : 'MISSED', '|', c.name, '|', c.said.join(' ')); console.log('good letter:', fine); for (const w of written) console.log('---', w.language, '\n' + w.text)
