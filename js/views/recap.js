// Rekap bulanan dan tahunan (menurut bulan Masehi).
import { dateKey, fromKey } from '../records.js'

const $ = id => document.getElementById(id)
// [judul, judul pendek, kelompok di core, warna]
const COLUMNS = [['Wajib', 'Wjb', 1, 'wajib'], ['Qadha', 'Qdh', 2, 'qadha'], ['Sunnah', 'Snh', 3, 'sunnah'],
  ['Lainnya', 'Lain', 4, 'lain'], ['Rencana', 'Rnc', 5, 'rencana'], ['Terlewat', 'Lwt', 6, 'lewat']]
const DONE = COLUMNS.slice(0, 4)
// Warna mengikuti legend Kalender: sunnah khusus, Senin–Kamis/Daud, dan Syawal.
const SUNNAH = [[64, 'Senin–Kamis', 'rutin'], [16, 'Ayyamul Bidh', 'sunnah'], [128, 'Syawal', 'syawal'], [1, 'Arafah', 'sunnah'],
  [2, 'Tarwiyah', 'sunnah'], [12, 'Asyura / Tasu’a', 'sunnah'], [256, 'Daud', 'rutin'], [32, '1–7 Dzulhijjah', 'sunnah']]

function el(tag, className = '', ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  if (text !== undefined) node.textContent = text
  return node
}

const dot = color => el('i', `dot c-${color}`)

// Keliling lingkaran dibuat 100 supaya panjang busur = persentase.
function donut(parts, total) {
  const ring = { cx: 21, cy: 21, r: 15.9155, fill: 'none' }
  const chart = svg('svg', { viewBox: '0 0 42 42', class: 'donut', role: 'img',
    'aria-label': total ? parts.map(p => `${p.name} ${p.value}`).join(', ') : 'Belum ada puasa tercatat' })
  chart.append(svg('circle', { ...ring, class: total ? 'track' : 'track empty' }))
  let start = 0
  const shown = parts.filter(p => p.value)
  for (const p of shown) {
    const size = p.value / total * 100
    const gap = shown.length > 1 ? Math.min(0.8, size / 2) : 0
    chart.append(svg('circle', { ...ring, class: `arc c-${p.color}`, 'stroke-dasharray': `${size - gap} ${100 - size + gap}`,
      'stroke-dashoffset': -start, transform: 'rotate(-90 21 21)' }))
    start += size
  }
  chart.append(svg('text', { x: 21, y: 22, class: 'big' }, total), svg('text', { x: 21, y: 27.5, class: 'small' }, 'hari'))
  return chart
}

function yearChart(months, year) {
  const totals = months.map(parts => parts.reduce((sum, p) => sum + p.value, 0))
  const max = Math.max(1, ...totals)
  const chart = svg('svg', { viewBox: '0 0 300 132', class: 'bars', role: 'img', 'aria-label': `Puasa dilaksanakan per bulan ${year}` })
  chart.append(svg('line', { x1: 0, y1: 114, x2: 300, y2: 114, class: 'axis' }))
  months.forEach((parts, m) => {
    const x = m * 25 + 4
    const name = new Date(year, m).toLocaleDateString('id-ID', { month: 'short' })
    const group = svg('g')
    group.append(svg('title', {}, `${name}: ${totals[m]} hari${parts.filter(p => p.value).map(p => `, ${p.name} ${p.value}`).join('')}`))
    let y = 114
    for (const p of parts.filter(p => p.value)) {
      const height = p.value / max * 96
      y -= height
      group.append(svg('rect', { x, y, width: 17, height, class: `fill c-${p.color}` }))
    }
    if (totals[m]) group.append(svg('text', { x: x + 8.5, y: y - 3 }, totals[m]))
    chart.append(group, svg('text', { x: x + 8.5, y: 126 }, name))
  })
  return chart
}

export function initRecap(core, records, calendar) {
  const now = new Date()
  let year = now.getFullYear()
  let month = now.getMonth()
  let yearly = false

  const count = (list, bucket, bit = 0) =>
    list.reduce((total, item) => core.recapAdd(total, item.record, item.info, bucket, bit), 0)
  const parts = list => DONE.map(([name, , bucket, color]) => ({ name, color, value: count(list, bucket) }))
  const sum = list => parts(list).reduce((total, p) => total + p.value, 0)

  function cards(list) {
    const card = (label, value, color) => el('div', `stat c-${color}`, el('strong', '', String(value)), el('span', '', label))
    return el('div', 'stats', card('Dilaksanakan', sum(list), 'wajib'),
      card('Rencana', count(list, 5), 'rencana'), card('Terlewat', count(list, 6), 'lewat'))
  }

  function monthView(list) {
    const data = parts(list)
    const total = sum(list)
    const legend = el('ul', 'keys', ...data.map(p => el('li', '', dot(p.color), `${p.name} `, el('b', '', String(p.value)))))
    return [el('div', 'proportion', donut(data, total), total ? legend : el('p', '', 'Belum ada puasa tercatat'))]
  }

  function yearView(inYear, inMonth) {
    const months = Array.from({ length: 12 }, (_, m) => parts(inMonth(m)))
    const table = el('table')
    const header = table.insertRow()
    header.append(el('th', '', 'Bln'), ...COLUMNS.map(([name, short, , color]) => {
      const th = el('th', '', dot(color), el('br'), short)
      th.title = name
      return th
    }))
    const line = (label, list, className = '') => {
      const tr = table.insertRow()
      tr.className = className
      tr.append(el('th', '', label), ...COLUMNS.map(([, , bucket]) => el('td', '', String(count(list, bucket)))))
    }
    for (let m = 0; m < 12; m++) {
      const current = year === new Date().getFullYear() && m === new Date().getMonth()
      line(new Date(year, m).toLocaleDateString('id-ID', { month: 'short' }), inMonth(m), current ? 'current' : '')
    }
    line('Total', inYear, 'total')
    const key = el('p', 'hint', COLUMNS.map(([name, short]) => `${short} = ${name}`).join(' · '))
    const legend = el('ul', 'chart-keys', ...DONE.map(([name, , , color]) => el('li', '', dot(color), name)))
    return [yearChart(months, year), legend, table, key]
  }

  function breakdown(list) {
    const rows = SUNNAH.map(([bit, name, color]) => ({ name, color, value: count(list, 3, bit) })).filter(r => r.value)
    if (!rows.length) return []
    const max = Math.max(...rows.map(r => r.value))
    return [el('h3', '', 'Rincian sunnah'), ...rows.map(r => {
      const fill = el('i', `c-${r.color}`)
      fill.style.width = `${r.value / max * 100}%`
      return el('div', 'meter', el('span', '', r.name), el('b', '', String(r.value)), el('div', 'rail', fill))
    })]
  }

  function render() {
    const inYear = records.days()
      .filter(r => r.date.startsWith(`${year}-`))
      .map(record => ({ record, info: calendar.info(fromKey(record.date)) }))
    const inMonth = m => inYear.filter(item => Number(item.record.date.slice(5, 7)) === m + 1)
    const list = yearly ? inYear : inMonth(month)

    $('recap-title').textContent = yearly ? year : new Date(year, month).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    for (const button of document.querySelectorAll('[data-period]')) {
      button.setAttribute('aria-pressed', (button.dataset.period === 'year') === yearly)
    }

    const content = [cards(list), ...(yearly ? yearView(inYear, inMonth) : monthView(list)), ...breakdown(list)]
    const haram = count(list, 7)
    if (haram) {
      content.push(el('p', '', `${haram} catatan "sudah" jatuh pada hari haram menurut pengaturan kalender saat ini, tidak ikut dihitung. Periksa tanggalnya.`))
    }
    $('recap').replaceChildren(...content)
  }

  const move = step => {
    if (yearly) year += step
    else {
      const next = new Date(year, month + step, 1)
      year = next.getFullYear()
      month = next.getMonth()
    }
    render()
  }
  $('recap-prev').onclick = () => move(-1)
  $('recap-next').onclick = () => move(1)
  for (const button of document.querySelectorAll('[data-period]')) {
    button.onclick = () => { yearly = button.dataset.period === 'year'; render() }
  }
  for (const button of document.querySelectorAll('[data-sub]')) {
    button.onclick = () => {
      for (const other of document.querySelectorAll('[data-sub]')) {
        other.setAttribute('aria-pressed', other === button)
        $(other.dataset.sub).hidden = other !== button
      }
      render()
    }
  }
  records.onChange(render)
  // Pengaturan kalender bisa berubah, jadi hitung ulang saat tab dibuka.
  document.querySelector('[data-view="view-qadha"]').addEventListener('click', render)
  render()
}
