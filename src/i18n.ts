export type Lang = 'en' | 'bn'
const T = {
  name: ['Nine to One', 'নয়টা থেকে একটা'],
  introA: ['From nine to one, the pond is the danger.', 'সকাল নয়টা থেকে একটা, পুকুরই বিপদ।'],
  introB: ['In rural Bangladesh most drownings of children under five happen in these hours, in ponds and ditches less than 20 metres from home, while the adults are busy with housework.', 'গ্রামবাংলায় পাঁচ বছরের কম বয়সী বেশির ভাগ শিশু এই সময়েই ডোবে, বাড়ির ২০ মিটারের মধ্যে পুকুর বা ডোবায়, যখন বড়রা ঘরের কাজে ব্যস্ত।'],
  introC: ['About 8,000 village day-cares kept children safe through those hours. In December 2025 the project funding ended and they closed.', 'প্রায় ৮,০০০ গ্রামীণ শিশুযত্ন কেন্দ্র এই সময়ে শিশুদের নিরাপদে রাখত। ২০২৫ সালের ডিসেম্বরে প্রকল্পের টাকা শেষ হলে সেগুলো বন্ধ হয়ে যায়।'],
  introQ: ['If you could reopen twenty, which twenty?', 'যদি বিশটি খোলা যায়, কোন বিশটি?'],
  start: ['Open the map', 'মানচিত্র খুলুন'],
  sources: ['Sources', 'সূত্র'],
  reopen: ['Reopen', 'খুলুন'], centres: ['centres', 'টি কেন্দ্র'], of: ['of 178 closed in Sherpur Sadar', 'শেরপুর সদরে বন্ধ ১৭৮টির মধ্যে'],
  toWater: ['places go to children living beside water', 'এতগুলো আসন পাবে পানির পাশের শিশুরা'],
  placesTotal: ['places in all', 'টি মোট আসন'], walk: ['m average walk', 'মি. গড় হাঁটা'],
  even: ['Same number, spread evenly', 'সমান ভাগে খুললে'], plan: ['This plan', 'এই পরিকল্পনা'], walkCost: ['The plan’s average walk is {a} m. Spread evenly it would be {b} m.', 'এই পরিকল্পনায় গড় হাঁটা {a} মি.। সমান ভাগে খুললে {b} মি.।'],
  fair: ['Limit each union’s share', 'প্রতি ইউনিয়নের সীমা রাখুন'], fairNote: ['No union gets more than {n}', 'কোনো ইউনিয়ন {n}টির বেশি পাবে না'],
  first: ['Open these first', 'আগে এগুলো খুলুন'], why: ['{p} places, {n} for children beside water. Average walk {w} m. {r} children live within reach.', '{p}টি আসন, {n}টি পানির পাশের শিশুদের। গড় হাঁটা {w} মি.। নাগালে {r} জন শিশু।'],
  report: ['Report water near homes', 'বাড়ির কাছের পানির খবর দিন'], reportLead: ['A satellite cannot see a ditch under the trees. The women who ran the centres know where they are.', 'গাছের নিচের ডোবা স্যাটেলাইট দেখে না। যাঁরা কেন্দ্র চালাতেন, তাঁরা জানেন কোথায় আছে।'],
  speak: ['Record in Bangla', 'বাংলায় বলুন'], stop: ['Stop recording', 'থামুন'], type: ['Or type it', 'অথবা লিখুন'], placeholder: ['Where is the water? How far from the house? Is there a fence?', 'পানি কোথায়? ঘর থেকে কত দূরে? বেড়া আছে?'],
  tryOne: ['Try an example', 'উদাহরণ দেখুন'], read: ['Read the note', 'পড়ে দেখুন'], reading: ['Reading the note…', 'পড়া হচ্ছে…'], privacy: ['Your note is sent to Google Gemini to be read. Please do not say names.', 'আপনার কথা পড়ার জন্য গুগল জেমিনিতে পাঠানো হয়। কারও নাম বলবেন না।'],
  check: ['Is this right?', 'ঠিক আছে?'], kind: ['Water', 'পানি'], dist: ['Distance from home', 'ঘর থেকে দূরত্ব'], fence: ['Fence', 'বেড়া'], kids: ['Small children there', 'ছোট শিশু'], notSaid: ['Not said', 'বলা হয়নি'], yes: ['Yes', 'আছে'], no: ['No', 'নেই'],
  confirm: ['Yes, mark it on the map', 'হ্যাঁ, মানচিত্রে বসান'], again: ['Start again', 'আবার শুরু'], tap: ['Tap the map where the water is', 'মানচিত্রে পানির জায়গায় চাপ দিন'], cancel: ['Cancel', 'বাতিল'],
  notReport: ['This note does not describe water near homes, so nothing was added.', 'এই কথায় বাড়ির কাছের পানির খবর নেই, তাই কিছু যোগ হয়নি।'], saved: ['Saved answer from an earlier run: the AI service did not reply.', 'আগের সংরক্ষিত উত্তর: এআই সেবা সাড়া দেয়নি।'],
  added: ['Report added. Children newly counted as living beside water: {n}.', 'খবর যোগ হয়েছে। আরও {n} জন শিশু পানির পাশে গণ্য হলো।'], fencedAdded: ['Report added. The water is fenced, so priorities stay the same.', 'খবর যোগ হয়েছে। বেড়া থাকায় অগ্রাধিকার বদলায়নি।'],
  changed: ['The plan changed: {a} now opens, {b} waits.', 'পরিকল্পনা বদলেছে: {a} এখন খুলবে, {b} অপেক্ষায়।'], same: ['The plan stays the same for now. {c} moved from rank {x} to {y} of 178.', 'পরিকল্পনা আপাতত একই। {c} ১৭৮টির মধ্যে {x} থেকে {y} নম্বরে।'], noCentre: ['No centre is within walking distance of that spot.', 'ঐ জায়গার হাঁটা-দূরত্বে কোনো কেন্দ্র নেই।'],
  sample: ['Add 12 example reports', '১২টি উদাহরণ খবর যোগ করুন'], clear: ['Clear reports', 'খবর মুছুন'], sampleNote: ['These 12 are made up, to show how reports move the plan.', 'এই ১২টি বানানো, খবর কীভাবে পরিকল্পনা বদলায় তা দেখাতে।'],
  unknown: ['What this map does not know', 'এই মানচিত্র যা জানে না'],
  u1: ['Centre positions here are simulated. The real list is not public.', 'এখানে কেন্দ্রের অবস্থান কাল্পনিক। আসল তালিকা প্রকাশিত নয়।'], u2: ['Water comes from satellite pixels 10 m wide. Small ponds under trees are missed, so a place with no water shown is not known to be safe.', 'পানির তথ্য ১০ মিটার চওড়া স্যাটেলাইট ছবি থেকে। গাছের নিচের ছোট পুকুর ধরা পড়ে না। তাই পানি না দেখালেই জায়গাটি নিরাপদ নয়।'], u3: ['Child numbers are 2025 estimates, not a register. Many homes are missing from the building map.', 'শিশুর সংখ্যা ২০২৫ সালের অনুমান, নিবন্ধন নয়। অনেক বাড়ি ভবনের মানচিত্রে নেই।'], u4: ['Walks are straight lines plus a quarter. A canal with no bridge can make a real walk much longer.', 'হাঁটার পথ সোজা দূরত্বের সোয়া গুণ ধরা। সেতু ছাড়া খাল থাকলে আসল পথ অনেক লম্বা।'], u5: ['We do not show a number of lives saved. We cannot support one.', 'কত প্রাণ বাঁচবে তা দেখাই না। প্রমাণ করার উপায় আমাদের নেই।'],
  who: ['AI reads the notes. Fixed rules choose the centres. A person approves.', 'এআই শুধু খবর পড়ে। কেন্দ্র বাছে নির্দিষ্ট নিয়ম। অনুমোদন দেয় মানুষ।'],
  legHome: ['Home', 'বাড়ি'], legWater: ['Water seen by satellite', 'স্যাটেলাইটে দেখা পানি'], legOpen: ['Opens first', 'আগে খুলবে'], legClosed: ['Still closed (simulated positions)', 'এখনও বন্ধ (কাল্পনিক অবস্থান)'], legReport: ['Reported water', 'জানানো পানি'],
  print: ['Print the reopening list', 'খোলার তালিকা ছাপুন'], pond: ['Pond', 'পুকুর'], ditch: ['Ditch', 'ডোবা'], canal: ['Canal', 'খাল'], river: ['River', 'নদী'], other: ['Other', 'অন্য'], mic: ['The microphone is not available. Please type the note.', 'মাইক্রোফোন পাওয়া যায়নি। লিখে জানান।'], close: ['Close', 'বন্ধ করুন'],
} as const
export type Key = keyof typeof T
export const digits = (s: string | number, l: Lang) => l === 'bn' ? String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[+d]) : String(s)
export const tr = (k: Key, l: Lang, v: Record<string, string | number> = {}) => digits(T[k][l === 'en' ? 0 : 1].replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? '')), l)

const UNIONS: Record<string, string> = { Bajitkhila: 'বাজিতখিলা', 'Balair Char': 'বলাইরচর', 'Betmari Ghughurakandi': 'বেতমারী ঘুঘুরাকান্দি', Bhatsala: 'ভাতশালা', 'Char Mucharia': 'চরমুচারিয়া', 'Char Pakshimari': 'চরপক্ষীমারী', 'Char Sherpur': 'চরশেরপুর', Dhala: 'ধলা', 'Ghazir Khamar': 'গাজীরখামার', 'Kamarer Char': 'কামারেরচর', Kamaria: 'কামারিয়া', Lakshmanpur: 'লছমনপুর', Pakuria: 'পাকুড়িয়া', 'Rauha Betmari': 'রৌহা বেতমারী', 'Sherpur Paurashava': 'শেরপুর পৌরসভা' }
/** "Bhatsala 4" in the chosen language. */
export const place = (id: string, l: Lang) => l === 'en' ? id : digits(id.replace(/^\D+?(?=\s\d+$|$)/, n => UNIONS[n] ?? n), l)
