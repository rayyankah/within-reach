// Keep built maps on this device, so a place opens at once the second time and also without a connection.
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('within-reach', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('places')
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T | null> => {
  try { const db = await open(); return await new Promise((ok, no) => { const q = f(db.transaction('places', mode).objectStore('places')); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => no(q.error) }) } catch { return null } // private mode: build again next time
}
const VERSION = 4 // raise this when the shape of a map changes
export const recall = <T>(key: string) => run<T>('readonly', s => s.get(`${VERSION}/${key}`))
export const remember = (key: string, value: unknown) => run('readwrite', s => s.put(value, `${VERSION}/${key}`))
