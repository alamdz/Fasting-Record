import { loadCore } from './bridge.js'
import { initCalendar } from './calendar.js'
import { loadRecords } from './records.js'
import { initQadha } from './views/qadha.js'
import { initSettings } from './views/settings.js'
import { initHome } from './views/home.js'
import { initLocation } from './location.js'
import { initPlans } from './views/plans.js'
import { initRecap } from './views/recap.js'
import { applyTheme, initThemeControls } from './theme.js'
import { initSky } from './sky.js'
import { initGoogle } from './views/google.js'

const $ = id => document.getElementById(id)

initSky()
applyTheme()
initThemeControls()

try {
  const core = await loadCore()
  const records = await loadRecords()
  const calendar = initCalendar(core, records)
  initQadha(core, records, calendar)
  initSettings(core, records, calendar)
  initGoogle(core, records)
  initLocation()
  initHome(core, calendar)
  initPlans(core, records)
  initRecap(core, records, calendar)
  for (const tab of document.querySelectorAll('[data-view]')) {
    tab.addEventListener('click', () => {
      for (const other of document.querySelectorAll('[data-view]')) {
        other.setAttribute('aria-pressed', other === tab)
        $(other.dataset.view).hidden = other !== tab
      }
      window.scrollTo(0, 0)
    })
  }
} catch (err) {
  console.error(err)
  $('countdown').textContent = 'Gagal dimuat'
  $('source').textContent = `${err.message}. Lihat docs\\build.md.`
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.error)
}
