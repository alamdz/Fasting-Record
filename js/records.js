// Data puasa dan utang qadha: salinan di memori + IndexedDB.
import { openDb } from './adapters/db.js'

export const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromKey = key => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export async function loadRecords() {
  const db = await openDb()
  navigator.storage?.persist?.().catch(() => {})
  const days = new Map((await db.all('days')).map(r => [r.date, r]))
  const debts = new Map((await db.all('debts')).map(r => [r.year, r]))
  const listeners = []

  async function save(store, map, key, value) {
    try {
      if (value) await db.put(store, value)
      else await db.remove(store, key)
    } catch (err) {
      alert(`Gagal menyimpan: ${err?.message ?? err}`)
      return
    }
    if (value) map.set(key, value)
    else map.delete(key)
    listeners.forEach(fn => fn())
  }

  return {
    restore: (newDays, newDebts, replace) => db.restore(newDays, newDebts, replace),
    day: key => days.get(key),
    days: () => [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    debts: () => [...debts.values()].sort((a, b) => a.year - b.year),
    setDay: (date, status, qadha) =>
      save('days', days, date, status
        ? { date, status, qadha, reminder: status === 2 ? days.get(date)?.reminder ?? null : null, updatedAt: Date.now() }
        : null),
    setReminder: (date, reminder) =>
      save('days', days, date, { ...days.get(date), reminder, updatedAt: Date.now() }),
    setDebt: (year, count) =>
      save('debts', debts, year, count ? { year, days: count, updatedAt: Date.now() } : null),
    onChange: fn => listeners.push(fn),
  }
}
