// Jadwal dari AlAdhan, metode 20 (Kemenag). tune menambah ihtiyat 2 menit pada Subuh dan Maghrib.
export async function fetchPrayer(date, { lat, lng }) {
  const pad = n => String(n).padStart(2, '0')
  const y = date.getFullYear(), m = pad(date.getMonth() + 1), d = pad(date.getDate())
  const url = `https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${lat}&longitude=${lng}`
    + '&method=20&tune=0,2,0,0,0,2,0,0,0&iso8601=true'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 6000)
  try {
    const res = await fetch(url, { signal: abort.signal })
    if (!res.ok) throw new Error(`API ${res.status}`)
    const { data } = await res.json()
    // Ambil jam dan zona saja; tanggalnya memakai tanggal yang diminta.
    const time = iso => {
      const value = new Date(`${y}-${m}-${d}T${String(iso).slice(11)}`)
      if (Number.isNaN(value.getTime())) throw new Error('Format jadwal API tidak dikenal')
      return value
    }
    return { fajr: time(data.timings.Fajr), maghrib: time(data.timings.Maghrib) }
  } finally {
    clearTimeout(timer)
  }
}
