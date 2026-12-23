// Every word a caregiver or a family reads. public/lang holds the translations; {x} marks what the page fills in.
export const EN = {
  here: '{n} of {t} children are here', tap: 'Tap each child who arrives', undo: 'Tap again to undo',
  missing: '{n} children have not arrived', missing1: 'One child has not arrived', missingLead: 'Ask about the youngest first, and about children who live beside water.',
  allGood: 'You know where every child is.', checkAt: 'The page will ask about missing children at {time}.', checkNow: 'Check now who is missing',
  age1: '1 year old', ageN: '{n} years old', water: 'Lives beside water', adult: 'Family: {name}', noPhone: 'No phone number',
  call: 'Call', message: 'Send a message', isHome: 'At home with an adult', isComing: 'On the way', noAnswer: 'Nobody answers',
  lookTitle: 'Send someone to look for {name} now', lookLead: 'Look in the water near the home first. Then look along the path to the centre.', lookFor: 'Looking for {m} minutes', found: '{name} is safe',
  goingHome: 'Going home', goingLead: 'Tap each child when an adult has come to take them home.', wentHome: 'Went home at {time}', close: 'Everyone has gone home', closeNot: 'You can finish when every child has gone home with an adult.', closed: 'The morning is finished. Thank you.',
  send: 'Send the count to the office', sendNote: 'The office gets numbers only. The names stay on this phone.', sent: 'The count is ready to send.', wired: 'The office has this count. It was sent at {time}.', unwired: 'There is no connection. The count will go to the office by itself later.',
  children: 'Children', add: 'Add a child', name: 'Name', age: 'Age', beside: 'There is water near the home', family: 'Who to call', phone: 'Phone number', save: 'Save', remove: 'Remove', cancel: 'Cancel', none: 'No children are on the list yet.',
  morning: 'Morning', offline: 'This page works without internet.', count: 'Good morning. This is the count from {centre}: {n} of {t} children are here.',
  sms: 'Good morning. {child} has not arrived at {centre} today. Is {child} with you? Please answer now.',
} as const
export type Word = keyof typeof EN
export type Words = Record<Word, string>
export const LANGUAGES: [string, string][] = [['en', 'English'], ['sw', 'Kiswahili'], ['vi', 'Tiếng Việt'], ['bn', 'বাংলা'], ['es', 'Español'], ['fr', 'Français'], ['pt', 'Português'], ['hi', 'हिन्दी'], ['ur', 'اردو'], ['id', 'Bahasa Indonesia'], ['tl', 'Filipino'], ['ar', 'العربية']]
export const RTL = ['ar', 'ur']
export const fill = (s: string, v: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))
