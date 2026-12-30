// Jembatan ke core Blood (WASM). Semua akses WASM lewat file ini.
export async function loadCore(url = 'core.wasm') {
  const res = await fetch(url, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`core.wasm tidak ditemukan (${res.status})`)
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer())
  const x = instance.exports
  x.__wasm_call_ctors?.()
  if (x.core_version() !== 9) throw new Error('core.wasm masih versi lama')
  const ymd = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  return {
    mergePick: (localAt, remoteAt, localDeleted, remoteDeleted) =>
      x.merge_pick(localAt, remoteAt, +localDeleted, +remoteDeleted) === 1,
    canMark: (category, status, qadha, future) => x.can_mark(category, status, +qadha, +future) === 1,
    qadha(debts, records) {
      const total = debts.reduce((sum, d) => x.qadha_add(sum, d.days) >>> 0, 0)
      const paid = records.reduce((sum, r) => x.qadha_pay(sum, r.status, +r.qadha) >>> 0, 0)
      return { total, paid, remaining: x.qadha_remaining(total, paid) >>> 0 }
    },
    validDay: (y, m, d, status, qadha) => x.valid_day(y, m, d, status, +qadha) === 1,
    validDebt: (year, days) => x.valid_debt(year, days) === 1,
    takeIncoming: (current, incoming) => x.take_incoming(Math.floor(current / 1000), Math.floor(incoming / 1000)) === 1,
    // Waktu shalat hitungan offline sebagai Date; null bila tak bisa dihitung.
    prayer(date, lat, lng, which) {
      const minutes = x.prayer_minutes(...ymd(date), lat, lng, which)
      if (!Number.isFinite(minutes)) return null
      return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + minutes * 60000)
    },
    validLead: minutes => Number.isInteger(minutes) && minutes > 0 && minutes <= 2880 && x.valid_lead(minutes) === 1,
    reminderState: (now, fajr, lead) => x.reminder_state(Math.floor(now / 60000), Math.floor(fajr / 60000), lead),
    recapAdd: (total, record, info, bucket, bit) =>
      x.recap_add(total, record.status, +record.qadha, info.category, info.mask, bucket, bit) >>> 0,
    hijri(date, mode, adjust) {
      const r = x.hijri_date(...ymd(date), mode, adjust + 1) >>> 0
      if (!r) return null
      const h = r % 100000000
      return { year: Math.floor(h / 10000), month: Math.floor(h / 100) % 100, day: h % 100, estimated: r >= 100000000 }
    },
    fasting(date, mode, adjust, daud) {
      const r = x.fasting_day(...ymd(date), mode, adjust + 1, daud) >>> 0
      return { category: r >>> 16, mask: r & 0xffff }
    },
  }
}
