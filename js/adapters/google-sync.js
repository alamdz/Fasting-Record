// Google Identity Services + Drive appDataFolder. Skrip Google baru dimuat bila dipakai.
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const DRIVE = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const FILE = 'fasting-sync.json'
let loading

export function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = resolve
    script.onerror = () => { script.remove(); loading = undefined; reject(new Error('Skrip Google gagal dimuat.')) }
    document.head.append(script)
  })
  return loading
}

export const googleReady = () => !!window.google?.accounts?.oauth2

// Harus dipanggil langsung dari klik, supaya popup tidak diblokir.
export function requestToken(clientId) {
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: `openid email ${SCOPE}`,
      callback: res => {
        if (res.error) return reject(new Error(res.error))
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(res, SCOPE)) {
          return reject(new Error('Izin Google Drive belum dicentang.'))
        }
        resolve({ token: res.access_token, expires: Date.now() + (Number(res.expires_in) - 60) * 1000 })
      },
      error_callback: err => reject(new Error(err.type === 'popup_closed' ? 'Jendela login ditutup.' : 'Jendela login tidak bisa dibuka.')),
    })
    client.requestAccessToken()
  })
}

async function call(token, url, options = {}) {
  const res = await fetch(url, { ...options, headers: { Authorization: `Bearer ${token}`, ...options.headers } })
  if (!res.ok) {
    const error = new Error(res.status === 401 ? 'Sesi Google berakhir. Tekan Sinkronkan sekali lagi.'
      : res.status === 403 ? 'Ditolak Google (403). Pastikan Google Drive API sudah diaktifkan.'
        : `Google Drive error ${res.status}.`)
    error.status = res.status
    throw error
  }
  return res
}

export const userEmail = async token =>
  (await (await call(token, 'https://www.googleapis.com/oauth2/v3/userinfo')).json()).email ?? ''

// Bisa lebih dari satu file bila dua perangkat pertama kali sync bersamaan; semuanya dibaca.
export async function readFiles(token) {
  const query = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE}'`, orderBy: 'createdTime', fields: 'files(id)' })
  const { files } = await (await call(token, `${DRIVE}?${query}`)).json()
  return Promise.all(files.map(async f => ({ id: f.id, text: await (await call(token, `${DRIVE}/${f.id}?alt=media`)).text() })))
}

export async function writeFile(token, id, text) {
  if (id) {
    await call(token, `${UPLOAD}/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: text })
    return
  }
  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify({ name: FILE, parents: ['appDataFolder'] })], { type: 'application/json' }))
  form.append('file', new Blob([text], { type: 'application/json' }))
  await call(token, `${UPLOAD}?uploadType=multipart`, { method: 'POST', body: form })
}
