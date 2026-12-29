import { dateKey } from './records.js'

const MONTHS = ['Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir',
  'Rajab', 'Sya’ban', 'Ramadhan', 'Syawal', 'Dzulqa’dah', 'Dzulhijjah']
const SHORT = ['Muh', 'Saf', 'Rbw', 'Rbk', 'Jmw', 'Jmk', 'Rjb', 'Syb', 'Rmd', 'Syw', 'Dzq', 'Dzh']
const REASONS = [[1, 'Arafah'], [2, 'Tarwiyah'], [4, 'Asyura'], [8, 'Tasu’a'], [16, 'Ayyamul Bidh'],
  [32, 'Sunnah 1–7 Dzulhijjah'], [64, 'Senin–Kamis'], [128, 'Bisa untuk 6 hari Syawal'], [256, 'Puasa Daud'],
  [512, 'Idul Fitri'], [1024, 'Idul Adha'], [2048, 'Hari Tasyrik'], [4096, 'Ramadhan']]

const $ = id => document.getElementById(id)
const STATUS = { 1: ['✓', 'Sudah dilaksanakan'], 2: ['○', 'Direncanakan'], 3: ['✕', 'Terlewat'] }
const settings = { mode: 1, adjust: 0, daud: false, anchor: '' }
try { Object.assign(settings, JSON.parse(localStorage.getItem('calendar'))) } catch {}

// [kelas warna, label singkat di sel]
function style({ category, mask }) {
  if (category === 3) return ['haram', 'Haram']
  if (category === 2) return ['wajib', 'Wajib']
  if (category !== 1) return ['', '']
  if (mask & 31) return ['khusus', mask & 1 ? 'Arafah' : mask & 2 ? 'Tarwiyah' : mask & 4 ? 'Asyura' : mask & 8 ? 'Tasu’a' : 'Bidh']
  if (mask & 32) return ['khusus', 'Dzulhj']
  if (mask & 64) return ['rutin', 'S–K']
  if (mask & 256) return ['rutin', 'Daud']
  return ['syawal', 'Syawal']
}

const hijriText = h => h ? `${h.day} ${MONTHS[h.month - 1]} ${h.year} H${h.estimated ? ' (perkiraan)' : ''}` : 'di luar tabel'

// "Jumadil Akhir – Rajab 1448 H" untuk rentang satu bulan Masehi.
function hijriRange(a, b) {
  if (!a || !b) return ''
  const start = `${MONTHS[a.month - 1]}${a.year !== b.year ? ` ${a.year} H` : ''}`
  const range = a.month === b.month && a.year === b.year ? '' : `${start} – `
  return `${range}${MONTHS[b.month - 1]} ${b.year} H${a.estimated || b.estimated ? ' (perkiraan)' : ''}`
}

export function initCalendar(core, records) {
  const today = new Date()
  let view = new Date(today.getFullYear(), today.getMonth(), 1)
  let selected = today

  const daudDay = () => {
    if (!settings.daud || !settings.anchor) return 0
    return Date.parse(settings.anchor) / 864e5
  }

  function render() {
    const { mode, adjust } = settings
    const offset = mode === 1 ? adjust : 0
    $('month').textContent = view.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    $('adjust-row').hidden = mode !== 1
    $('anchor').hidden = !settings.daud
    const grid = $('grid')
    grid.replaceChildren()
    for (let i = 0; i < view.getDay(); i++) grid.append(document.createElement('span'))
    const last = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
    $('hijri-range').textContent = hijriRange(core.hijri(view, mode, offset),
      core.hijri(new Date(view.getFullYear(), view.getMonth(), last), mode, offset))
    let estimated = false
    for (let d = 1; d <= last; d++) {
      const date = new Date(view.getFullYear(), view.getMonth(), d)
      const h = core.hijri(date, mode, offset)
      const info = core.fasting(date, mode, offset, daudDay())
      const [cls, tag] = style(info)
      estimated ||= !!h?.estimated
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = `day ${cls}`
      if (date.toDateString() === today.toDateString()) cell.classList.add('today')
      cell.setAttribute('aria-pressed', date.toDateString() === selected.toDateString())
      const reasons = REASONS.filter(([bit]) => info.mask & bit).map(([, name]) => name)
      cell.setAttribute('aria-label', `${date.toLocaleDateString('id-ID', { dateStyle: 'full' })}, ${hijriText(h)}. ${reasons.join(', ')}`)
      const hijriDay = h?.day === 1 ? `1 ${SHORT[h.month - 1]}` : h?.day ?? '–'
      for (const [name, text] of [['num', d], [h?.day === 1 ? 'hij first' : 'hij', hijriDay], ['tag', tag]]) {
        const part = document.createElement('span')
        part.className = name
        part.textContent = text
        cell.append(part)
      }
      const rec = records.day(dateKey(date))
      if (rec) {
        const badge = document.createElement('span')
        badge.className = 'badge'
        badge.textContent = STATUS[rec.status][0] + (rec.qadha ? 'Q' : '')
        cell.append(badge)
        cell.setAttribute('aria-label', `${cell.getAttribute('aria-label')} ${STATUS[rec.status][1]}${rec.qadha ? ', qadha' : ''}.`)
      }
      cell.addEventListener('click', () => { selected = date; render() })
      grid.append(cell)
    }
    const info = core.fasting(selected, mode, offset, daudDay())
    const names = REASONS.filter(([bit]) => info.mask & bit).map(([, name]) => name)
    const status = ['Tidak ada penanda puasa khusus', 'Sunnah', 'Wajib', 'Haram berpuasa'][info.category]
    $('today').textContent = selected.toLocaleDateString('id-ID', { dateStyle: 'full' })
    $('info').textContent = `${hijriText(core.hijri(selected, mode, offset))}. ${status}${names.length ? ': ' + names.join(' dan ') : ''}.`
    $('note').textContent = estimated
      ? 'Sebagian tanggal di luar tabel Indonesia dan memakai perkiraan Umm al-Qura.'
      : 'Awal Ramadhan, Syawal, dan Dzulhijjah tetap menunggu sidang isbat.'
    renderStatus(info.category)
  }

  function renderStatus(category) {
    const key = dateKey(selected)
    const rec = records.day(key)
    const future = key > dateKey(today)
    const box = $('qadha')
    box.disabled = category >= 2
    box.checked = !box.disabled && !!rec?.qadha
    for (const button of document.querySelectorAll('[data-status]')) {
      const status = Number(button.dataset.status)
      button.disabled = status ? !core.canMark(category, status, false, future) : !rec
      button.setAttribute('aria-pressed', !!status && rec?.status === status)
      button.onclick = () => records.setDay(key, status, box.checked)
    }
    box.onchange = () => { if (rec) records.setDay(key, rec.status, box.checked) }
    $('to-reminder').hidden = !(rec?.status === 2 && key >= dateKey(today))
    $('to-reminder').onclick = () => openReminder(key)
  }

  // Ke pengingat tanggal itu di Beranda; bila tak ada di daftar, ke pengaturan default.
  function openReminder(key) {
    const row = document.querySelector(`#plans li[data-date="${key}"]`)
    document.querySelector(`[data-view="${row ? 'view-home' : 'view-settings'}"]`).click()
    const target = row ?? $('rem-kind')
    target.scrollIntoView({ block: 'center' })
    ;(row?.querySelector('select') ?? target).focus()
  }

  function change(key, value) {
    settings[key] = value
    try { localStorage.setItem('calendar', JSON.stringify(settings)) } catch {}
    render()
  }

  $('mode').value = settings.mode
  $('adjust').value = settings.adjust
  $('daud').checked = settings.daud
  $('anchor').value = settings.anchor
  $('mode').onchange = e => change('mode', Number(e.target.value))
  $('adjust').onchange = e => change('adjust', Number(e.target.value))
  $('daud').onchange = e => change('daud', e.target.checked)
  $('anchor').onchange = e => change('anchor', e.target.value)
  const move = step => { view = new Date(view.getFullYear(), view.getMonth() + step, 1); render() }
  $('prev').onclick = () => move(-1)
  $('next').onclick = () => move(1)
  records.onChange(render)
  render()
  const offsetNow = () => (settings.mode === 1 ? settings.adjust : 0)
  return {
    info: date => core.fasting(date, settings.mode, offsetNow(), daudDay()),
    categoryOf: date => core.fasting(date, settings.mode, offsetNow(), 0).category,
    // Untuk CSV: teks Hijriah dan jenis puasa menurut pengaturan kalender saat ini.
    describe(date) {
      const { mask } = core.fasting(date, settings.mode, offsetNow(), 0)
      return {
        hijri: hijriText(core.hijri(date, settings.mode, offsetNow())),
        kind: REASONS.filter(([bit]) => mask & bit).map(([, name]) => name).join(', '),
      }
    },
  }
}
