// Lokasi untuk jadwal shalat, disimpan di perangkat.
const $ = id => document.getElementById(id)
const CITIES = [['Jakarta', -6.209, 106.846], ['Bekasi', -6.238, 106.976], ['Bandung', -6.917, 107.619],
  ['Semarang', -6.967, 110.417], ['Yogyakarta', -7.796, 110.369], ['Surabaya', -7.258, 112.752],
  ['Medan', 3.595, 98.672], ['Palembang', -2.976, 104.775], ['Denpasar', -8.65, 115.217],
  ['Banjarmasin', -3.317, 114.59], ['Balikpapan', -1.265, 116.831], ['Makassar', -5.148, 119.432],
  ['Jayapura', -2.534, 140.718]]
const listeners = []

export const validLocation = l => typeof l?.name === 'string' && l.name.length <= 60
  && Number.isFinite(l.lat) && Math.abs(l.lat) <= 60 && Number.isFinite(l.lng) && Math.abs(l.lng) <= 180

export function getLocation() {
  try {
    const saved = JSON.parse(localStorage.getItem('location'))
    if (validLocation(saved)) return saved
  } catch {}
  return { name: 'Jakarta (bawaan)', lat: -6.209, lng: 106.846 }
}

export const onLocationChange = fn => listeners.push(fn)

export function initLocation() {
  const say = text => { $('location-message').textContent = text }
  function show() {
    const { name, lat, lng } = getLocation()
    $('lat').value = lat
    $('lng').value = lng
    $('city').value = CITIES.some(c => c[0] === name) ? name : ''
    say(`Lokasi dipakai: ${name}`)
  }
  function save(name, lat, lng) {
    const location = { name, lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000 }
    if (!validLocation(location)) return say('Koordinat tidak valid (lintang −60 s.d. 60, bujur −180 s.d. 180).')
    try { localStorage.setItem('location', JSON.stringify(location)) } catch { return say('Lokasi gagal disimpan.') }
    show()
    listeners.forEach(fn => fn())
  }

  $('city').append(new Option('Koordinat manual', ''), ...CITIES.map(c => new Option(c[0])))
  $('city').onchange = () => {
    const city = CITIES.find(c => c[0] === $('city').value)
    if (city) save(...city)
  }
  $('save-location').onclick = () => {
    if ($('lat').value === '' || $('lng').value === '') return say('Isi lintang dan bujur.')
    save('Koordinat manual', Number($('lat').value), Number($('lng').value))
  }
  $('gps').onclick = () => {
    if (!navigator.geolocation) return say('Browser ini tidak mendukung GPS.')
    say('Mencari lokasi…')
    navigator.geolocation.getCurrentPosition(
      p => save('Lokasi GPS', p.coords.latitude, p.coords.longitude),
      err => say(`GPS gagal: ${err.message}`),
      { timeout: 10000 },
    )
  }
  show()
}
