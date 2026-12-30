// Diuji di Node bersama core.wasm.
// Penggabungan murni untuk sync (tanpa DOM dan jaringan).
export const SETTING_KEYS = ['theme', 'calendar', 'location', 'reminder', 'bells']

// Baris dari luar yang harus ditulis ke perangkat ini. pick(lokalAt, luarAt, lokalHapus, luarHapus).
export function incoming(mine, theirs, key, deleted, pick) {
  const best = new Map(mine.map(r => [r[key], r]))
  const take = new Map()
  for (const r of theirs) {
    const old = best.get(r[key])
    if (old && !pick(old.updatedAt, r.updatedAt, deleted(old), deleted(r))) continue
    best.set(r[key], r)
    take.set(r[key], r)
  }
  return [...take.values()]
}

// current: nilai di perangkat; meta: nilai saat sync terakhir; remotes: isi file di Drive.
export function mergeSettings(current, meta, remotes, now, pick) {
  const merged = {}
  for (const key of SETTING_KEYS) {
    let remote
    for (const r of remotes) {
      const item = r?.[key]
      if (!item || !Number.isFinite(item.at) || !(item.v === null || (typeof item.v === 'string' && item.v.length < 500))) continue
      if (!remote || item.at > remote.at) remote = item
    }
    const value = current[key] ?? null
    const known = meta[key]
    if (value === null && !known && !remote) continue
    // Belum pernah sync: waktu 0 supaya data akun menang. Berubah sejak sync terakhir: waktu sekarang.
    const at = !known ? (remote ? 0 : now) : known.v === value ? known.at : now
    merged[key] = remote && pick(at, remote.at, false, false) ? { v: remote.v, at: remote.at } : { v: value, at }
  }
  return merged
}
