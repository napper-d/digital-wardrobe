// 通用格式化与映射

function pad(n) {
  return String(n).padStart(2, '0')
}

function parseIso(s) {
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0))
}

function fmtDate(s) {
  const d = parseIso(s)
  if (!d) return s || ''
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

function fmtTime(s) {
  const d = parseIso(s)
  if (!d) return ''
  return pad(d.getHours()) + ':' + pad(d.getMinutes())
}

function fmtDateTime(s) {
  const d = parseIso(s)
  if (!d) return s || ''
  return fmtDate(s) + ' ' + fmtTime(s)
}

function fmtMonthDay(s) {
  const d = parseIso(s)
  if (!d) return s || ''
  return (d.getMonth() + 1) + '月' + d.getDate() + '日'
}

function today() {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

function dayOffset(n) {
  const d = new Date()
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)
  return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate())
}

function dateLabel(s) {
  const d = parseIso(s)
  if (!d) return ''
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + '日一二三四五六'[d.getDay()]
}

function shortDate(s) {
  return String(s || '').slice(5).replace('-', '/')
}

function phenomenonIcon(p) {
  const s = String(p || '')
  if (s.indexOf('雪') >= 0) return 'snow'
  if (s.indexOf('雨') >= 0) return 'rain'
  if (s.indexOf('晴') >= 0) return 'sun'
  if (s.indexOf('阴') >= 0) return 'overcast'
  return 'cloud'
}

const TONE_BY_CATEGORY = {
  '外套': 't-a', '上装': 't-b', '裤装': 't-c', '裙装': 't-c', '连体装': 't-c',
  '套装与专用服装': 't-b', '家居服': 't-b', '鞋履': 't-d', '配饰': 't-a', '其他': 't-a'
}

function toneOf(category) {
  return TONE_BY_CATEGORY[category] || 't-a'
}

const ICON_BY_CATEGORY = {
  '外套': 'coat', '上装': 'knit', '裤装': 'jeans', '裙装': 'jeans', '连体装': 'knit',
  '套装与专用服装': 'jacket', '家居服': 'knit', '鞋履': 'sneakers', '配饰': 'coat', '其他': 'idea'
}

function assetIcon(category) {
  return ICON_BY_CATEGORY[category] || 'idea'
}

const SLOT_CATEGORIES = ['外套', '上装', '裤装', '裙装', '连体装', '套装与专用服装', '家居服', '鞋履', '配饰', '其他']

function slotOf(category) {
  return SLOT_CATEGORIES.indexOf(category) >= 0 ? category : ''
}

function uuid() {
  let s = ''
  for (let i = 0; i < 32; i++) {
    s += Math.floor(Math.random() * 16).toString(16)
  }
  return 'mp-' + Date.now().toString(36) + '-' + s
}

function fmtTemp(v) {
  if (v === null || v === undefined || v === '') return ''
  const n = Number(v)
  if (!isFinite(n)) return String(v)
  const r = Math.round(n * 10) / 10
  return String(r)
}

function seasonsText(seasons) {
  return Array.isArray(seasons) ? seasons.join(' · ') : (seasons || '')
}

function toast(title) {
  wx.showToast({ title: String(title || '').slice(0, 30), icon: 'none' })
}

function errorText(err) {
  if (!err) return '操作失败，请重试'
  return err.message || '操作失败，请重试'
}

function guessFileName(path, base64) {
  const m = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(path || '')
  let ext = m ? m[1].toLowerCase() : ''
  if (ext === 'jpeg') ext = 'jpg'
  if (ext !== 'jpg' && ext !== 'png') {
    if (String(base64 || '').indexOf('/9j/') === 0) ext = 'jpg'
    else if (String(base64 || '').indexOf('iVBOR') === 0) ext = 'png'
    else ext = 'jpg'
  }
  return 'photo.' + ext
}

module.exports = {
  pad, parseIso, fmtDate, fmtTime, fmtDateTime, fmtMonthDay, today, dayOffset, dateLabel, shortDate,
  phenomenonIcon, toneOf, assetIcon, slotOf, uuid, seasonsText, toast, errorText, guessFileName, fmtTemp
}
