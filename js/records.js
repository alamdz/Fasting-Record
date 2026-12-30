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

  const changed = () => listeners.forEach(fn => fn())

  async function save(store, map, key, value) {
    try {
      await db.put(store, value)
    } catch (err) {
      alert(`Gagal menyimpan: ${err?.message ?? err}`)
      return
    }
    map.set(key, value)
    changed()
  }

  // Penghapusan disimpan sebagai tombstone (status 0 / days 0) agar ikut tersinkron.
  const live = key => (days.get(key)?.status ? days.get(key) : undefined)
  const allDays = () => [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
  const allDebts = () => [...debts.values()].sort((a, b) => a.year - b.year)

  return {
    day: live,
    days: () => allDays().filter(r => r.status),
    debts: () => allDebts().filter(r => r.days),
    allDays,
    allDebts,
    async restore(newDays, newDebts, replace) {
      await db.restore(newDays, newDebts, replace)
      if (replace) { days.clear(); debts.clear() }
      newDays.forEach(r => days.set(r.date, r))
      newDebts.forEach(r => debts.set(r.year, r))
      changed()
    },
    setDay: (date, status, qadha) =>
      save('days', days, date, {
        date, status, qadha: status ? qadha : false,
        reminder: status === 2 ? live(date)?.reminder ?? null : null, updatedAt: Date.now(),
      }),
    setReminder: (date, reminder) =>
      save('days', days, date, { ...days.get(date), reminder, updatedAt: Date.now() }),
    setDebt: (year, count) => save('debts', debts, year, { year, days: count, updatedAt: Date.now() }),
    onChange: fn => listeners.push(fn),
  }
}
