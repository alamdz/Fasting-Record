import { loadCore } from './bridge.js'
import { initCalendar } from './calendar.js'
import { loadRecords } from './records.js'
import { initQadha } from './views/qadha.js'
import { initSettings } from './views/settings.js'
import { initHome } from './views/home.js'
import { initLocation } from './location.js'
import { initPlans } from './views/plans.js'
import { initRecap } from './views/recap.js'

const $ = id => document.getElementById(id)
const root = document.documentElement

function readTheme() {
  try { return localStorage.getItem('theme') } catch { return null }
}
const saved = readTheme()
if (saved) root.dataset.theme = saved

$('theme').addEventListener('click', () => {
  const current = root.dataset.theme
    ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const next = current === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  try { localStorage.setItem('theme', next) } catch {}
})

try {
  const core = await loadCore()
  const records = await loadRecords()
  const calendar = initCalendar(core, records)
  initQadha(core, records, calendar)
  initSettings(core, records, calendar)
  initLocation()
  initHome(core, calendar)
  initPlans(core, records)
  initRecap(core, records, calendar)
  for (const tab of document.querySelectorAll('[data-view]')) {
    tab.onclick = () => {
      for (const other of document.querySelectorAll('[data-view]')) {
        other.setAttribute('aria-pressed', other === tab)
        $(other.dataset.view).hidden = other !== tab
      }
    }
  }
} catch (err) {
  console.error(err)
  $('countdown').textContent = 'Gagal dimuat'
  $('source').textContent = `${err.message}. Lihat docs\\build.md.`
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.error)
}
