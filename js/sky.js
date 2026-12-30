// Langit hero: lapisan SVG. Semua gerak diatur di sky.css.
const NS = 'http://www.w3.org/2000/svg'

// Acak semu yang tetap, supaya susunan bintang sama tiap dibuka.
const random = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v) }

const stars = Array.from({ length: 34 }, (_, i) =>
  `<circle class="star${i < 4 ? ' first' : ''}" cx="${(random(i + 1) * 96 + 2).toFixed(1)}%" cy="${(random(i + 50) * 52 + 3).toFixed(1)}%" r="${(random(i + 99) * 1.1 + 0.6).toFixed(1)}" style="animation-delay:-${(random(i + 7) * 6).toFixed(1)}s;animation-duration:${(random(i + 23) * 3 + 2.5).toFixed(1)}s"/>`).join('')

const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 -34V-58" transform="rotate(${i * 30})"/>`).join('')
// Grup luar dianimasikan, grup dalam menyimpan posisi dan ukuran.
const cloud = (y, scale) => `<g><g transform="translate(0 ${y}) scale(${scale})"><ellipse rx="44" ry="11"/><ellipse cx="-12" cy="-8" rx="20" ry="13"/><ellipse cx="14" cy="-5" rx="18" ry="11"/></g></g>`

export function initSky() {
  document.querySelector('.sky').innerHTML = `
    <g class="stars">${stars}</g>
    <g class="meteor-path"><path class="meteor" d="M0 0l-46 -18"/></g>
    <g class="orb sun"><circle class="halo" r="44"/><g class="rays">${rays}</g><circle r="23"/></g>
    <g class="orb moon"><circle class="halo" r="40"/><circle class="disc" r="20"/><path class="lit"/></g>
    <g class="cloud far">${cloud(70, 0.7)}</g>
    <g class="cloud far late">${cloud(150, 0.55)}</g>
    <g class="cloud near">${cloud(108, 1.1)}</g>
    <ellipse class="mist" cx="30%" cy="86%" rx="55%" ry="16"/>
    <ellipse class="mist slow" cx="75%" cy="92%" rx="60%" ry="20"/>`
  const pause = () => document.documentElement.classList.toggle('paused', document.hidden)
  document.addEventListener('visibilitychange', pause)
  pause()
}

// Fase bulan perkiraan dari tanggal Hijriah (1..30).
export function setMoon(day) {
  const lit = document.querySelector('.sky .lit')
  if (!lit || !day) return
  const k = (day - 0.5) / 29.5
  const c = Math.cos(2 * Math.PI * k)
  const waxing = k < 0.5
  const back = waxing ? (c > 0 ? 0 : 1) : (c > 0 ? 1 : 0)
  lit.setAttribute('d', `M0 -20A20 20 0 0 ${waxing ? 1 : 0} 0 20A${20 * Math.abs(c)} 20 0 0 ${back} 0 -20`)
}
