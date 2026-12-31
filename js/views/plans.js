// Rencana puasa mendatang, pengingat, dan ekspor ke kalender.
import { notify, startAlarm, stopAlarm, unlockAudio, askPermission } from '../adapters/notify.js'
import { getLocation, onLocationChange } from '../location.js'
import { dateKey, fromKey } from '../records.js'

const $ = id => document.getElementById(id)
const KINDS = { notify: 'Notifikasi', alarm: 'Alarm', off: 'Mati' }

export function getReminder() {
  try {
    const r = JSON.parse(localStorage.getItem('reminder'))
    if (['notify', 'alarm'].includes(r?.kind) && Number.isInteger(r.lead) && r.lead >= 5 && r.lead <= 2880) return r
  } catch {}
  return { kind: 'notify', lead: 60 }
}

// UTC dalam format iCalendar: 20270101T210000Z
const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
const clock = d => d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

export function initPlans(core, records) {
  const upcoming = () => records.days().filter(r => r.status === 2 && r.date >= dateKey(new Date()))

  // Acara dimulai tepat saat pengingat, supaya tetap berguna bila VALARM diabaikan.
  function event(record) {
    const { lat, lng } = getLocation()
    const fajr = core.prayer(fromKey(record.date), lat, lng, 0)
    if (!fajr) return null
    const lead = (record.reminder ?? getReminder()).lead
    const start = new Date(fajr - lead * 60000)
    return {
      date: record.date, fajr, lead, start, end: new Date(+start + 15 * 60000),
      title: `Pengingat puasa (Subuh ${clock(fajr)})`,
      details: `Puasa ${fromKey(record.date).toLocaleDateString('id-ID', { dateStyle: 'full' })}. Jam Subuh hasil hitungan offline.`,
    }
  }

  function downloadIcs(list) {
    const events = list.map(event).filter(Boolean)
    if (!events.length) return
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fasting Tracker//ID']
    for (const e of events) {
      lines.push('BEGIN:VEVENT', `UID:${e.date}@fasting-record`, `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`, `SUMMARY:${e.title}`, `DESCRIPTION:${e.details}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e.title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT')
    }
    lines.push('END:VCALENDAR', '')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
    link.download = events.length === 1 ? `puasa-${events[0].date}.ics` : 'rencana-puasa.ics'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  const el = (tag, props) => Object.assign(document.createElement(tag), props)

  function row(record) {
    const li = el('li', {})
    li.dataset.date = record.date
    const date = fromKey(record.date).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    const kind = el('select', { ariaLabel: `Jenis pengingat ${date}` })
    kind.append(new Option('Default', ''), ...Object.entries(KINDS).map(([value, label]) => new Option(label, value)))
    kind.value = record.reminder?.kind ?? ''
    const lead = el('input', { type: 'number', min: 5, max: 2880, ariaLabel: `Menit sebelum Subuh ${date}` })
    lead.value = (record.reminder ?? getReminder()).lead
    lead.disabled = !record.reminder || record.reminder.kind === 'off'
    const save = () => {
      const minutes = Number(lead.value)
      if (!kind.value) return records.setReminder(record.date, null)
      records.setReminder(record.date, { kind: kind.value, lead: core.validLead(minutes) ? minutes : getReminder().lead })
    }
    kind.onchange = lead.onchange = save

    const ics = el('button', { type: 'button', textContent: 'Tambahkan ke Kalender' })
    ics.onclick = () => downloadIcs([record])
    li.append(el('strong', { textContent: date }), kind, lead, el('span', { textContent: 'menit sebelum Subuh' }), ics)
    const e = event(record)
    if (e) {
      const query = new URLSearchParams({ action: 'TEMPLATE', text: e.title, details: e.details, dates: `${stamp(e.start)}/${stamp(e.end)}` })
      li.append(el('a', { href: `https://calendar.google.com/calendar/render?${query}`, target: '_blank', rel: 'noopener', textContent: 'Buka di Google Calendar' }))
    }
    return li
  }

  function render() {
    const list = upcoming()
    $('plans').replaceChildren(...list.slice(0, 10).map(row))
    $('plans-empty').hidden = list.length > 0
    $('ics-all').hidden = list.length === 0
  }

  function readFired() {
    try { return JSON.parse(localStorage.getItem('fired')) ?? [] } catch { return [] }
  }
  let fired = readFired()

  // Diperiksa berkala selama aplikasi aktif.
  function check() {
    const { lat, lng } = getLocation()
    for (const record of upcoming()) {
      const { kind, lead } = record.reminder ?? getReminder()
      const id = `${record.date}|${lead}`
      if (kind === 'off' || fired.includes(id)) continue
      const fajr = core.prayer(fromKey(record.date), lat, lng, 0)
      if (!fajr || core.reminderState(new Date(), fajr, lead) !== 1) continue
      fired = [...fired, id].slice(-50)
      try { localStorage.setItem('fired', JSON.stringify(fired)) } catch {}
      const text = `Subuh ${clock(fajr)}. Saatnya bersiap sahur.`
      $('alert-text').textContent = text
      $('alert').hidden = false
      notify('Pengingat puasa', text)
      if (kind === 'alarm') startAlarm()
    }
  }

  function showSettings() {
    const { kind, lead } = getReminder()
    $('rem-kind').value = kind
    $('rem-lead').value = lead
  }

  $('rem-save').onclick = () => {
    const reminder = { kind: $('rem-kind').value, lead: Number($('rem-lead').value) }
    if (!core.validLead(reminder.lead)) {
      $('rem-message').textContent = 'Isi 5 sampai 2880 menit.'
      return
    }
    try { localStorage.setItem('reminder', JSON.stringify(reminder)) } catch {}
    $('rem-message').textContent = 'Tersimpan.'
    render()
    check()
  }
  $('rem-permission').onclick = async () => { $('rem-message').textContent = `Izin notifikasi: ${await askPermission()}` }
  $('rem-test').onclick = () => {
    unlockAudio()
    $('alert-text').textContent = 'Tes alarm'
    $('alert').hidden = false
    notify('Tes pengingat', 'Notifikasi berfungsi.')
    startAlarm()
  }
  $('alert-stop').onclick = () => { stopAlarm(); $('alert').hidden = true }
  $('ics-all').onclick = () => downloadIcs(upcoming())
  addEventListener('pointerdown', unlockAudio, { once: true })

  records.onChange(() => { render(); check() })
  onLocationChange(render)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
  setInterval(check, 15000)
  showSettings()
  render()
  check()
}
