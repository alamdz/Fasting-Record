// Akun Google di Settings dan alur sinkronisasi.
import { loadGoogle, googleReady, requestToken, userEmail, readFiles, writeFile } from '../adapters/google-sync.js'
import { incoming, mergeSettings, SETTING_KEYS } from '../sync-merge.js'
import { parseBackup } from './settings.js'

const $ = id => document.getElementById(id)
const read = (store, key) => { try { return store.getItem(key) } catch { return null } }
const json = (store, key) => { try { return JSON.parse(read(store, key)) } catch { return null } }

export function initGoogle(core, records) {
  let busy = false
  const say = text => { $('g-message').textContent = text }
  const clientId = () => (read(localStorage, 'google-client-id') ?? '').trim()
  // Token hanya disimpan selama tab/aplikasi ini terbuka.
  const session = () => {
    const s = json(sessionStorage, 'google-token')
    return s && s.expires > Date.now() ? s : null
  }

  function show() {
    const s = session()
    const last = Number(read(localStorage, 'sync-last'))
    const email = read(localStorage, 'sync-email')
    $('g-account').textContent = `${s ? `Masuk sebagai ${s.email}` : email ? `Sesi belum aktif (terakhir: ${email})` : 'Belum masuk'}`
      + ` · Sinkron terakhir: ${last ? new Date(last).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'belum pernah'}`
    $('g-login').hidden = !!s
    $('g-logout').hidden = !s
    $('g-sync').disabled = busy
  }

  const preload = () => { if (clientId() && navigator.onLine) loadGoogle().catch(() => {}) }

  async function login() {
    if (!clientId()) throw new Error('Isi OAuth Client ID dulu (lihat docs\\google-sync.md).')
    if (!navigator.onLine) throw new Error('Sedang offline.')
    if (!googleReady()) {
      await loadGoogle()
      // Jeda pemuatan membuat popup bisa diblokir, jadi minta klik sekali lagi.
      throw new Error('Komponen Google sudah siap. Tekan tombolnya sekali lagi.')
    }
    const token = await requestToken(clientId())
    const next = { ...token, email: await userEmail(token.token) }
    sessionStorage.setItem('google-token', JSON.stringify(next))
    return next
  }

  async function sync(s) {
    const previous = read(localStorage, 'sync-email')
    if (previous && previous !== s.email) {
      // Akun berbeda: minta konfirmasi dulu supaya data tidak tercampur tanpa sengaja.
      localStorage.removeItem('sync-email')
      localStorage.removeItem('sync-meta')
      throw new Error(`Akun berbeda dari sebelumnya (${previous}). Data di perangkat ini akan digabung ke ${s.email}. Tekan Sinkronkan lagi bila setuju.`)
    }
    say('Menyinkronkan…')
    const files = await readFiles(s.token)
    // Semua file diperiksa dulu; satu yang rusak membatalkan sync tanpa mengubah apa pun.
    const remotes = files.map(f => ({ ...parseBackup(f.text, core), raw: JSON.parse(f.text).sync?.settings }))
    await records.restore(
      incoming(records.allDays(), remotes.flatMap(r => r.days), 'date', r => !r.status, core.mergePick),
      incoming(records.allDebts(), remotes.flatMap(r => r.debts), 'year', r => !r.days, core.mergePick),
      false)

    const current = Object.fromEntries(SETTING_KEYS.map(k => [k, read(localStorage, k)]))
    const merged = mergeSettings(current, json(localStorage, 'sync-meta') ?? {}, remotes.map(r => r.raw), Date.now(), core.mergePick)
    await writeFile(s.token, files[0]?.id, JSON.stringify({
      app: 'fasting-record', schema: 2, days: records.allDays(), debts: records.allDebts(), sync: { settings: merged },
    }))

    // Pengaturan diterapkan setelah unggahan berhasil.
    let reload = false
    for (const [key, { v }] of Object.entries(merged)) {
      if (v === (current[key] ?? null)) continue
      if (v === null) localStorage.removeItem(key)
      else localStorage.setItem(key, v)
      reload = true
    }
    localStorage.setItem('sync-meta', JSON.stringify(merged))
    localStorage.setItem('sync-email', s.email)
    localStorage.setItem('sync-last', String(Date.now()))
    if (reload) location.reload()
    else say('Selesai disinkronkan.')
  }

  async function run(action) {
    if (busy) return
    busy = true
    show()
    try {
      await action()
    } catch (err) {
      if (err.status === 401) sessionStorage.removeItem('google-token')
      say(err.message)
    } finally {
      busy = false
      show()
    }
  }

  $('g-client').value = clientId()
  $('g-client').onchange = () => {
    localStorage.setItem('google-client-id', $('g-client').value.trim())
    preload()
  }
  $('g-login').onclick = () => run(async () => { await login(); say('Berhasil masuk. Tekan Sinkronkan sekarang.') })
  $('g-sync').onclick = () => run(async () => sync(session() ?? await login()))
  $('g-logout').onclick = () => {
    sessionStorage.removeItem('google-token')
    say('Sudah keluar di perangkat ini. Data lokal tetap ada.')
    show()
  }
  document.querySelector('[data-view="view-settings"]').addEventListener('click', () => { preload(); show() })
  preload()
  show()
}
