// Beranda: jadwal Subuh dan Maghrib hari ini + hitung mundur.
import { fetchPrayer } from '../adapters/prayer-api.js'
import { getLocation, onLocationChange } from '../location.js'
import { dateKey } from '../records.js'

const $ = id => document.getElementById(id)
const clock = d => d ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'

export function initHome(core, calendar) {
  let times = {}
  let shownDay = ''
  let request = 0

  function show(next, source) {
    times = next
    $('fajr').textContent = clock(next.fajr)
    $('maghrib').textContent = clock(next.maghrib)
    $('imsak').textContent = clock(next.fajr && new Date(next.fajr - 600000))
    $('source').textContent = source
    tick()
  }

  async function refresh() {
    const id = ++request
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    shownDay = dateKey(now)
    const location = getLocation()
    const { hijri, kind } = calendar.describe(today)
    $('home-date').textContent = today.toLocaleDateString('id-ID', { dateStyle: 'full' })
    $('home-hijri').textContent = `${hijri}. ${kind || 'Tidak ada penanda puasa khusus'}.`
    $('place').textContent = `${location.name}, zona waktu perangkat`

    // Tampilkan hitungan offline lebih dulu, lalu ganti bila API berhasil.
    const at = (date, which) => core.prayer(date, location.lat, location.lng, which)
    show({ fajr: at(today, 0), maghrib: at(today, 1), nextFajr: at(tomorrow, 0) }, 'Hitungan offline')
    if (!navigator.onLine) return
    try {
      const [a, b] = await Promise.all([fetchPrayer(today, location), fetchPrayer(tomorrow, location)])
      if (id === request) show({ ...a, nextFajr: b.fajr }, 'API AlAdhan (metode Kemenag)')
    } catch (err) {
      console.warn('API jadwal gagal, memakai hitungan offline', err)
    }
  }

  function tick() {
    const now = new Date()
    const next = [['Subuh', times.fajr], ['Maghrib', times.maghrib], ['Subuh besok', times.nextFajr]]
      .find(([, at]) => at > now)
    if (!next) { $('countdown').textContent = '—'; return }
    const s = Math.floor((next[1] - now) / 1000)
    const pad = n => String(n).padStart(2, '0')
    $('countdown-label').textContent = `Menuju ${next[0]}`
    $('countdown').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
  }

  setInterval(() => (dateKey(new Date()) === shownDay ? tick() : refresh()), 1000)
  addEventListener('online', refresh)
  addEventListener('offline', refresh)
  onLocationChange(refresh)
  // Pengaturan kalender bisa berubah, jadi segarkan saat tab Beranda dibuka.
  document.querySelector('[data-view="view-home"]').addEventListener('click', refresh)
  refresh()
}
