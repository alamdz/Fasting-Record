// Beranda: waktu sholat lengkap, kurva hari, hitung mundur, dan lonceng per waktu.
import { fetchPrayer } from '../adapters/prayer-api.js'
import { notify, startAlarm, stopAlarm } from '../adapters/notify.js'
import { getLocation, onLocationChange } from '../location.js'
import { applyTheme } from '../theme.js'
import { setMoon } from '../sky.js'
import { dateKey } from '../records.js'

const $ = id => document.getElementById(id)
const NAMES = ['Subuh', 'Terbit', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya']
const WHICH = [0, 2, 3, 4, 1, 5] // kode di core
const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6c0 5-2 7-2 7h16s-2-2-2-7a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0z"/></svg>'
const pad = n => String(n).padStart(2, '0')
const clock = d => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'
const shift = n => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n) }

export function getBells() {
  try {
    const bells = JSON.parse(localStorage.getItem('bells'))
    if (Array.isArray(bells) && bells.length === 6) return bells.map(b => b === true)
  } catch {}
  return Array(6).fill(false)
}

// Fase bulan perkiraan dari tanggal Hijriah.
function moon(day) {
  const k = (day - 1) / 29.5
  const c = Math.cos(2 * Math.PI * k)
  const waxing = k < 0.5
  const back = waxing ? (c > 0 ? 0 : 1) : (c > 0 ? 1 : 0)
  return `<svg class="phase" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/><path d="M8 1A7 7 0 0 ${waxing ? 1 : 0} 8 15A${7 * Math.abs(c)} 7 0 0 ${back} 8 1"/></svg>`
}

export function initHome(core, calendar) {
  let offset = 0
  let signature = ''
  const api = new Map()
  const pending = new Set()
  const rung = new Set()

  const keyOf = date => { const l = getLocation(); return `${dateKey(date)}|${l.lat}|${l.lng}` }
  const timesFor = date => {
    const { lat, lng } = getLocation()
    return api.get(keyOf(date)) ?? WHICH.map(w => core.prayer(date, lat, lng, w))
  }

  async function request(date) {
    const key = keyOf(date)
    if (!navigator.onLine || api.has(key) || pending.has(key)) return
    pending.add(key)
    try {
      api.set(key, await fetchPrayer(date, getLocation()))
      render()
    } catch (err) {
      console.warn('API jadwal gagal, memakai hitungan offline', err)
    } finally {
      pending.delete(key)
    }
  }

  const currentIndex = times => times.reduce((found, t, i) => (t && t <= new Date() ? i : found), -1)

  function curve(times, viewed) {
    const minutes = d => d.getHours() * 60 + d.getMinutes()
    const noon = times[2] ? minutes(times[2]) : 720
    const x = m => m / 4
    const y = m => 70 - 42 * Math.cos((m - noon) / 1440 * 2 * Math.PI)
    const path = end => {
      let d = `M0 ${y(0)}`
      for (let m = 20; m < end; m += 20) d += `L${x(m)} ${y(m)}`
      return `${d}L${x(end)} ${y(end)}`
    }
    const nowM = minutes(new Date())
    const passed = offset < 0 ? 1440 : offset > 0 ? 0 : nowM
    const active = offset === 0 ? currentIndex(viewed) : -1
    const dots = times.map((t, i) => t
      ? `<circle cx="${x(minutes(t))}" cy="${y(minutes(t))}" r="${i === active ? 6.5 : 4.5}" class="${i === active ? 'now' : minutes(t) <= passed ? 'past' : 'later'}"/>`
      : '').join('')
    // Halo di titik aktif, kilau di jalur terlewat, dan matahari/bulan kecil di atas posisi sekarang.
    let halo = ''
    let marker = ''
    const on = times[active]
    if (on) halo = `<circle class="pulse" cx="${x(minutes(on))}" cy="${y(minutes(on))}" r="7"/>`
    if (offset === 0) {
      const night = times[1] && times[4] && (new Date() < times[1] || new Date() > times[4])
      marker = `<g transform="translate(${x(nowM)} ${y(nowM) - 17})">${night
        ? '<path class="marker" d="M-1 -7a7 7 0 1 0 8 10 6 6 0 0 1-8-10z"/>'
        : '<circle class="marker" r="5.5"/>'}</g>`
    }
    const trail = passed ? `<path class="past" d="${path(passed)}"/><path class="shine" d="${path(passed)}"/>` : ''
    $('curve').innerHTML = `<path class="later" d="${path(1440)}"/>${trail}${halo}${dots}${marker}`
  }

  function render() {
    const location = getLocation()
    const today = shift(0)
    const date = shift(offset)
    const todayTimes = timesFor(today)
    const times = offset ? timesFor(date) : todayTimes
    const current = currentIndex(todayTimes)
    applyTheme(todayTimes)
    setMoon(parseInt(calendar.describe(today).hijri, 10))

    $('now-name').textContent = NAMES[current < 0 ? 5 : current]
    $('place').textContent = `${offset ? 'Jadwal' : 'Hari ini'} | ➤ ${location.name}`
    $('home-date').textContent = date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
    const { hijri, kind } = calendar.describe(date)
    const day = parseInt(hijri, 10)
    $('home-hijri').innerHTML = day ? moon(day) : ''
    $('home-hijri').append(hijri)
    $('home-kind').textContent = kind || 'Tidak ada penanda puasa khusus'
    $('source').textContent = api.has(keyOf(date)) ? 'API AlAdhan (metode Kemenag)' : 'Hitungan offline'

    const bells = getBells()
    $('prayers').replaceChildren(...NAMES.map((name, i) => {
      const li = document.createElement('li')
      li.className = offset === 0 && i === current ? 'active' : offset < 0 || (offset === 0 && i < current) ? 'done' : ''
      const label = document.createElement('span')
      label.textContent = name
      const time = document.createElement('strong')
      time.textContent = clock(times[i])
      const bell = document.createElement('button')
      bell.type = 'button'
      bell.className = 'bell'
      bell.innerHTML = BELL
      bell.setAttribute('aria-pressed', bells[i])
      bell.setAttribute('aria-label', `Pengingat ${name}`)
      bell.onclick = () => {
        bells[i] = !bells[i]
        try { localStorage.setItem('bells', JSON.stringify(bells)) } catch {}
        if (bells[i] && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission()
        render()
      }
      li.append(label, time, bell)
      return li
    }))
    curve(times, todayTimes)
  }

  function ring(times) {
    const now = Date.now()
    getBells().forEach((on, i) => {
      const at = times[i]
      const id = at && `${i}|${at.getTime()}`
      if (!on || !at || rung.has(id) || now < at || now - at > 60000) return
      rung.add(id)
      const text = `Waktu ${NAMES[i]} ${clock(at)}`
      $('alert-text').textContent = text
      $('alert').hidden = false
      notify('Pengingat waktu sholat', text)
      startAlarm()
      setTimeout(stopAlarm, 5000)
    })
  }

  function tick() {
    const now = new Date()
    const times = timesFor(shift(0))
    const tomorrow = timesFor(shift(1))
    const events = [...times.map((t, i) => [NAMES[i], t]), ['Subuh', tomorrow[0]]]
    const next = events.find(([, t]) => t > now)
    const fast = [['Batas sahur (Subuh)', times[0]], ['Berbuka (Maghrib)', times[4]], ['Batas sahur (Subuh)', tomorrow[0]]]
      .find(([, t]) => t > now)
    const left = at => {
      const s = Math.floor((at - now) / 1000)
      return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
    }
    $('countdown-label').textContent = next ? `Menuju ${next[0]}` : ''
    $('countdown').textContent = next ? left(next[1]) : '—'
    $('fast').textContent = fast ? `${fast[0]} ${left(fast[1])}${fast[0].startsWith('Batas') ? ` \nImsak ${clock(new Date(fast[1] - 600000))}` : ''}` : ''
    ring(times)
    const state = `${keyOf(shift(0))}|${now.getHours()}:${now.getMinutes()}`
    if (state !== signature) {
      signature = state
      render()
      request(shift(0))
      request(shift(1))
    }
  }

  const go = value => { offset = value; render(); request(shift(offset)) }
  $('day-prev').onclick = () => go(offset - 1)
  $('day-next').onclick = () => go(offset + 1)
  $('home-date').onclick = () => go(0)
  const refresh = () => { signature = ''; tick() }
  addEventListener('online', refresh)
  addEventListener('offline', () => { api.clear(); refresh() })
  onLocationChange(refresh)
  document.querySelector('[data-view="view-home"]').addEventListener('click', refresh)
  setInterval(tick, 1000)
  tick()
}
