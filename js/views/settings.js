// Tab Settings: backup JSON, restore, dan export CSV.
import { dateKey, fromKey } from '../records.js'
import { getReminder } from './plans.js'
import { getBells } from './home.js'
import { incoming } from '../sync-merge.js'
import { getLocation, validLocation } from '../location.js'

const $ = id => document.getElementById(id)
// Penanda format di file backup/sync. Sengaja tetap nama lama agar file lama masih bisa dibaca.
const APP = 'fasting-record'
const SCHEMA = 2
const read = key => { try { return localStorage.getItem(key) } catch { return null } }

function download(name, text, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Pengingat yang tidak dikenal dibuang (kembali ke default).
const cleanReminder = (r, core, kinds) =>
  (kinds.includes(r?.kind) && core.validLead(r.lead) ? { kind: r.kind, lead: r.lead } : null)

// Memeriksa seluruh isi file. Satu baris rusak = seluruh file ditolak.
export function parseBackup(text, core) {
  let data
  try { data = JSON.parse(text) } catch { throw new Error('File bukan JSON yang utuh.') }
  if (data?.app !== APP) throw new Error('File ini bukan backup Fasting Tracker.')
  if (data.schema !== 1 && data.schema !== SCHEMA) throw new Error(`Versi skema ${data.schema} tidak didukung.`)
  if (!Array.isArray(data.days) || !Array.isArray(data.debts)) throw new Error('Daftar data tidak ditemukan.')
  const int = Number.isInteger
  const time = t => (int(t) && t > 0 && t < 4e12 ? t : 0)

  const days = data.days.map((r, i) => {
    const m = typeof r?.date === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(r.date)
    if (!m || !int(r.status) || r.status < 0 || typeof r.qadha !== 'boolean'
      || !core.validDay(+m[1], +m[2], +m[3], r.status || 1, r.qadha)) throw new Error(`Data puasa ke-${i + 1} tidak valid.`)
    const reminder = cleanReminder(r.reminder, core, ['notify', 'alarm', 'off'])
    return { date: r.date, status: r.status, qadha: r.qadha, reminder, updatedAt: time(r.updatedAt) }
  })
  const debts = data.debts.map((r, i) => {
    if (!int(r?.year) || !int(r.days) || r.year < 0 || r.days < 0 || !core.validDebt(r.year, r.days || 1)) {
      throw new Error(`Data utang ke-${i + 1} tidak valid.`)
    }
    return { year: r.year, days: r.days, updatedAt: time(r.updatedAt) }
  })
  if (new Set(days.map(r => r.date)).size !== days.length || new Set(debts.map(r => r.year)).size !== debts.length) {
    throw new Error('Ada data ganda di dalam file.')
  }

  const c = data.settings?.calendar ?? {}
  const settings = {
    theme: ['light', 'dark'].includes(data.settings?.theme) ? data.settings.theme : null,
    reminder: cleanReminder(data.settings?.reminder, core, ['notify', 'alarm']),
    bells: Array.isArray(data.settings?.bells) && data.settings.bells.length === 6 ? data.settings.bells.map(b => b === true) : null,
    location: validLocation(data.settings?.location) ? data.settings.location : null,
    calendar: {
      mode: c.mode === 0 ? 0 : 1,
      adjust: [-1, 0, 1].includes(c.adjust) ? c.adjust : 0,
      daud: c.daud === true,
      anchor: /^\d{4}-\d\d-\d\d$/.test(c.anchor) ? c.anchor : '',
    },
  }
  return { days, debts, settings }
}

export function initSettings(core, records, calendar) {
  const say = text => { $('data-message').textContent = text }
  let pending = null

  function backup(prefix = 'fasting-backup') {
    let calendarSettings = {}
    try { calendarSettings = JSON.parse(read('calendar')) ?? {} } catch {}
    const data = {
      app: APP, schema: SCHEMA, exportedAt: new Date().toISOString(),
      settings: { theme: read('theme'), calendar: calendarSettings, location: getLocation(), reminder: getReminder(), bells: getBells() },
      days: records.allDays(), debts: records.allDebts(),
    }
    download(`${prefix}-${dateKey(new Date())}.json`, JSON.stringify(data, null, 2), 'application/json')
  }

  function csv(name, rows) {
    const sep = $('separator').value
    const cell = v => {
      const s = String(v)
      return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
    }
    const text = rows.map(row => row.map(cell).join(sep)).join('\r\n')
    download(`${name}-${dateKey(new Date())}.csv`, `\uFEFF${text}\r\n`, 'text/csv;charset=utf-8')
  }

  function closePreview() {
    pending = null
    $('preview').hidden = true
    $('file').value = ''
  }

  async function apply(replace) {
    if (!pending) return
    const { days, debts, settings } = pending
    // Gabung: yang lebih baru menang, termasuk penghapusan.
    const newer = (rows, mine, key, deleted) => incoming(mine, rows, key, deleted, core.mergePick)
    // Timpa: isi file menjadi yang terbaru; data lain ditandai terhapus agar tidak kembali saat sync.
    const now = Date.now()
    const stamp = (rows, mine, key, empty) => [
      ...mine.filter(o => !rows.some(r => r[key] === o[key])).map(o => ({ ...o, ...empty, updatedAt: now })),
      ...rows.map(r => ({ ...r, updatedAt: now })),
    ]
    try {
      if (replace) {
        backup('sebelum-restore')
        await records.restore(stamp(days, records.allDays(), 'date', { status: 0, qadha: false, reminder: null }),
          stamp(debts, records.allDebts(), 'year', { days: 0 }), true)
      } else {
        await records.restore(newer(days, records.allDays(), 'date', r => !r.status),
          newer(debts, records.allDebts(), 'year', r => !r.days), false)
      }
    } catch (err) {
      say(`Restore gagal, data tidak diubah: ${err?.message ?? err}`)
      return
    }
    if (replace) {
      try {
        localStorage.setItem('calendar', JSON.stringify(settings.calendar))
        if (settings.location) localStorage.setItem('location', JSON.stringify(settings.location))
        if (settings.reminder) localStorage.setItem('reminder', JSON.stringify(settings.reminder))
        if (settings.bells) localStorage.setItem('bells', JSON.stringify(settings.bells))
        if (settings.theme) localStorage.setItem('theme', settings.theme)
        else localStorage.removeItem('theme')
      } catch {}
    }
    location.reload()
  }

  $('export-json').onclick = () => backup()
  $('export-history').onclick = () => csv('riwayat-puasa', [
    ['Tanggal', 'Hijriah', 'Status', 'Qadha', 'Penanda kalender'],
    ...records.days().map(r => {
      const date = fromKey(r.date)
      const info = calendar.describe(date)
      return [date.toLocaleDateString('en-GB'), info.hijri,
        ['', 'Sudah', 'Direncanakan', 'Terlewat'][r.status], r.qadha ? 'Ya' : 'Tidak', info.kind]
    }),
  ])
  $('export-debts').onclick = () => csv('utang-qadha', [
    ['Tahun Hijriah', 'Hari'],
    ...records.debts().map(d => [d.year || 'Total / lainnya', d.days]),
  ])

  $('file').onchange = async () => {
    const file = $('file').files[0]
    if (!file) return
    try {
      if (file.size > 5e6) throw new Error('File terlalu besar (maksimal 5 MB).')
      pending = parseBackup(await file.text(), core)
    } catch (err) {
      closePreview()
      say(err.message)
      return
    }
    say('')
    $('summary').textContent = `Di file: ${pending.days.filter(r => r.status).length} catatan puasa, ${pending.debts.filter(r => r.days).length} utang. `
      + `Di perangkat ini: ${records.days().length} catatan, ${records.debts().length} utang.`
    $('preview').hidden = false
  }
  $('merge').onclick = () => apply(false)
  $('replace').onclick = () => apply(true)
  $('cancel').onclick = closePreview
}
