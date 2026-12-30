// Tema: fase waktu menentukan suasana; mode Otomatis/Terang/Gelap menentukan permukaan.
const root = document.documentElement
const DARK = ['night', 'dawn', 'dusk']
let times = []
let preview = ''

const mode = () => { try { return localStorage.getItem('theme') || 'auto' } catch { return 'auto' } }

// times: [Subuh, Terbit, Dzuhur, Ashar, Maghrib, Isya]
function phaseAt(now) {
  const [fajr, sunrise, dhuhr, asr, maghrib, isha] = times
  if (!fajr || !sunrise || !asr || !maghrib || !isha) {
    const h = now.getHours()
    return h < 4 || h >= 19 ? 'night' : h < 6 ? 'dawn' : h < 11 ? 'morning' : h < 15 ? 'noon' : h < 18 ? 'afternoon' : 'dusk'
  }
  const at = (d, minutes) => d.getTime() + minutes * 60000
  if (now < at(fajr, -45) || now >= isha) return 'night'
  if (now < at(sunrise, -15)) return 'dawn'
  if (now < at(dhuhr, -60)) return 'morning'
  if (now < asr) return 'noon'
  return now < at(maghrib, -30) ? 'afternoon' : 'dusk'
}

export function applyTheme(next) {
  if (next) times = next
  const phase = preview || phaseAt(new Date())
  const chosen = mode()
  root.dataset.phase = phase
  root.dataset.theme = chosen === 'auto' ? (DARK.includes(phase) ? 'dark' : 'light') : chosen
  root.toggleAttribute('data-auto', chosen === 'auto')
  // Bilah status HP mengikuti warna langit.
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--sky1').trim()
}

export function initThemeControls() {
  const select = document.getElementById('theme-mode')
  const test = document.getElementById('phase-preview')
  select.value = mode()
  select.onchange = () => {
    try {
      if (select.value === 'auto') localStorage.removeItem('theme')
      else localStorage.setItem('theme', select.value)
    } catch {}
    applyTheme()
  }
  // Hanya untuk mencoba tampilan; tidak disimpan.
  test.onchange = () => { preview = test.value; applyTheme() }
}
