import { dateKey, fromKey } from '../records.js'

const $ = id => document.getElementById(id)

function row(text, onDelete) {
  const li = document.createElement('li')
  const label = document.createElement('span')
  label.textContent = text
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Hapus'
  button.setAttribute('aria-label', `Hapus ${text}`)
  button.onclick = onDelete
  li.append(label, button)
  return li
}

export function initQadha(core, records, calendar) {
  function render() {
    const paidDays = records.days().filter(r => r.qadha)
    const { total, paid, remaining } = core.qadha(records.debts(), paidDays)
    $('total').textContent = total
    $('paid').textContent = paid
    $('remaining').textContent = remaining
    $('debts').replaceChildren(...records.debts().map(d =>
      row(`${d.year ? `Ramadhan ${d.year} H` : 'Total / lainnya'}: ${d.days} hari`, () => records.setDebt(d.year, 0))))
    const names = { 1: 'sudah', 2: 'direncanakan', 3: 'terlewat' }
    $('payments').replaceChildren(...paidDays.reverse().map(r =>
      row(`${fromKey(r.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })} (${names[r.status]})`,
        () => records.setDay(r.date, 0))))
  }

  $('save-debt').onclick = () => {
    const year = Number($('debt-year').value || 0)
    const days = Number($('debt-days').value)
    const valid = Number.isInteger(year) && (year === 0 || (year >= 1300 && year <= 1600))
      && Number.isInteger(days) && days >= 1 && days <= 10000
    $('message').textContent = valid ? '' : 'Isi jumlah hari 1–10000, dan tahun Hijriah 1300–1600 atau kosong.'
    if (valid) records.setDebt(year, days)
  }

  // Tanggal yang akan datang dicatat sebagai rencana.
  $('save-payment').onclick = async () => {
    const key = $('pay-date').value
    if (!key) return
    const status = key > dateKey(new Date()) ? 2 : 1
    const ok = core.canMark(calendar.categoryOf(fromKey(key)), status, true, status === 2)
    $('message').textContent = ok ? '' : 'Tanggal ini tidak bisa dipakai untuk qadha (hari haram atau Ramadhan).'
    if (ok) await records.setDay(key, status, true)
  }

  $('pay-date').value = dateKey(new Date())
  records.onChange(render)
  render()
}
