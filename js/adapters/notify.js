// Notifikasi dan bunyi alarm. Best-effort: hanya andal selama aplikasi masih aktif.
let audio
let loop

// Browser baru mengizinkan suara setelah ada sentuhan atau klik.
export function unlockAudio() {
  audio ??= new AudioContext()
  audio.resume().catch(() => {})
}

export function stopAlarm() {
  clearInterval(loop)
  loop = undefined
  navigator.vibrate?.(0)
}

export function startAlarm() {
  stopAlarm()
  const end = Date.now() + 120000
  const beep = () => {
    if (Date.now() > end) return stopAlarm()
    navigator.vibrate?.(400)
    if (!audio) return
    for (const delay of [0, 0.25, 0.5]) {
      const tone = audio.createOscillator()
      tone.frequency.value = 880
      tone.connect(audio.destination)
      tone.start(audio.currentTime + delay)
      tone.stop(audio.currentTime + delay + 0.15)
    }
  }
  beep()
  loop = setInterval(beep, 1200)
}

export async function askPermission() {
  if (!('Notification' in window)) return 'tidak didukung'
  return Notification.requestPermission()
}

export async function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const options = { body, tag: title, icon: 'icons/icon.svg' }
  try {
    // Android mewajibkan notifikasi lewat Service Worker.
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration) await registration.showNotification(title, options)
    else new Notification(title, options)
  } catch (err) {
    console.warn('Notifikasi gagal', err)
  }
}
