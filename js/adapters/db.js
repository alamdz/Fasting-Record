// Adapter IndexedDB. Store: days (kunci tanggal), debts (kunci tahun Hijriah).
const wait = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

export async function openDb() {
  const open = indexedDB.open('fasting-record', 1)
  open.onupgradeneeded = () => {
    open.result.createObjectStore('days', { keyPath: 'date' })
    open.result.createObjectStore('debts', { keyPath: 'year' })
  }
  const db = await wait(open)
  db.onversionchange = () => db.close()

  // Tulis dianggap berhasil setelah transaksi selesai, bukan hanya request.
  const write = (name, action) => new Promise((resolve, reject) => {
    const tx = db.transaction(name, 'readwrite')
    action(tx.objectStore(name))
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })

  return {
    // Satu transaksi untuk dua store: kalau gagal, tidak ada yang berubah.
    restore: (days, debts, replace) => new Promise((resolve, reject) => {
      const tx = db.transaction(['days', 'debts'], 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      for (const [name, rows] of [['days', days], ['debts', debts]]) {
        const store = tx.objectStore(name)
        if (replace) store.clear()
        rows.forEach(row => store.put(row))
      }
    }),
    all: name => wait(db.transaction(name).objectStore(name).getAll()),
    put: (name, value) => write(name, s => s.put(value)),
    remove: (name, key) => write(name, s => s.delete(key)),
  }
}
