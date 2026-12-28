const api = require('../../../utils/api')
const fmt = require('../../../utils/format')

const SCENES = ['日常', '通勤', '运动', '正式']
const SKIES = ['多云', '晴', '阴', '小雨', '小雪']

const last = n => ({ range: n, start: fmt.dayOffset(1 - n), end: fmt.today() })
const format = d => fmt.shortDate(d)

function rangeParams(f) {
  const p = { timeZone: 'Asia/Shanghai' }
  if (f.range === 7 || f.range === 30) {
    p.range = f.range === 7 ? '7D' : '30D'
  } else {
    p.range = 'CUSTOM'
    p.startDate = f.start
    p.endDate = f.end
  }
  if (f.scene) p.occasion = f.scene
  if (f.sky) p.phenomenon = f.sky
  return p
}

Page({
  data: {
    f: Object.assign({ scene: '', sky: '' }, last(7)),
    ranges: [7, 30, 0],
    sceneOptions: ['全部'].concat(SCENES),
    weatherOptions: ['全部'].concat(SKIES),
    sheet: '',
    draft: {},
    error: '',
    dateError: '',
    detailOptions: [
      { key: 'TOTAL', label: '全部' },
      { key: 'ADOPTED', label: '已采用' },
      { key: 'REJECTED', label: '曾拒绝' }
    ],
    metrics: [],
    bars: [],
    counts: [],
    today: fmt.today(),
    totals: {},
    rows: [],
    stamp: '',
    partial: false,
    dates: '',
    applied: '',
    scale: 2,
    span: 0,
    scrollLeft: 0,
    detailTitle: '',
    selectedMetric: 'TOTAL',
    plot: {}
  },

  onShow() {
    this.setData({ today: fmt.today() })
    this.query(this.data.f)
  },

  onPullDownRefresh() {
    this.refresh()
    wx.stopPullDownRefresh()
  },

  refresh() {
    this.query(this.data.f).then(() => {
      if (!this.data.error) wx.showToast({ title: '统计已刷新', icon: 'none' })
    })
  },

  query(filters) {
    // 只采纳最后一次查询的结果，避免快速切换范围/筛选时旧响应覆盖新结果
    const seq = (this.querySeq = (this.querySeq || 0) + 1)
    const f = Object.assign({}, filters)
    if (f.range === 7 || f.range === 30) {
      Object.assign(f, last(f.range))
    }
    const q = Object.assign({ view: 'SUMMARY' }, rangeParams(f))
    return api.recommend.stats(q).then(res => {
      if (seq !== this.querySeq) return
      const totals = {
        total: res.successCount || 0,
        adopted: res.adoptedCount || 0,
        rejected: res.rejectedCount || 0,
        rate: (res.successCount || 0) > 0 && res.adoptionRate !== null && res.adoptionRate !== undefined
          ? Number(res.adoptionRate).toFixed(1) + '%' : '—'
      }
      const metrics = [
        { key: 'total', label: '成功推荐', value: totals.total },
        { key: 'adopted', label: '已采用', value: totals.adopted },
        { key: 'rejected', label: '曾拒绝', value: totals.rejected }
      ]
      const daily = res.daily || []
      const peak = Math.max(2, ...daily.map(d => d.successCount || 0))
      const scale = Math.ceil(peak / 2) * 2
      this.allDaily = daily
      this.scaleVal = scale
      this.plotEnd = daily.length
      const bars = this.paintPlot()
      const counts = (res.byOccasion || [])
        .map(o => ({ name: o.occasion, count: o.successCount || 0 }))
        .filter(o => o.count > 0)
        .sort((a, b) => b.count - a.count)
        .map(o => Object.assign({}, o, { pct: totals.total ? Math.round(100 * o.count / totals.total) : 0 }))
      const start = (res.filters && res.filters.startDate) || f.start
      const end = (res.filters && res.filters.endDate) || f.end
      const dates = start.slice(0, 4) === end.slice(0, 4)
        ? format(start) + ' – ' + format(end)
        : start + ' 至 ' + end
      const span = 0
      this.setData({
        f: Object.assign({}, f, { start, end }),
        totals,
        metrics,
        bars,
        counts,
        scale,
        span,
        dates,
        stamp: fmt.fmtTime(res.asOf) || fmt.fmtTime(new Date().toISOString()),
        partial: false,
        error: '',
        sheet: '',
        scrollLeft: 0,
        applied: [f.scene, f.sky].filter(Boolean).join(' · ')
      })
    }).catch(err => {
      if (seq !== this.querySeq) return
      this.setData({ error: fmt.errorText(err) || '统计未更新，请稍后重试。', sheet: '' })
    })
  },

  paintPlot() {
    const daily = this.allDaily || []
    const scale = this.scaleVal || 2
    const format = d => fmt.shortDate(d)
    if (!daily.length) {
      this.setData({ plot: { start: '', end: '', prev: '', next: '' } })
      return []
    }
    const len = daily.length
    let end = Math.min(Math.max(this.plotEnd || len, 1), len)
    const start = Math.max(0, end - 7)
    const prev = start > 0 ? daily[start - 1].date : ''
    const next = end < len ? daily[Math.min(len, end + 7) - 1].date : ''
    this.setData({
      plot: {
        start: format(daily[start].date),
        end: format(daily[end - 1].date),
        prev,
        next
      }
    })
    return daily.slice(start, end).map(d => ({
      date: d.date,
      label: format(d.date),
      total: d.successCount || 0,
      adopted: d.adoptedCount || 0,
      h: (d.successCount || 0) / scale * 100,
      a: (d.adoptedCount || 0) / scale * 100
    }))
  },

  plotTap(e) {
    const date = e.currentTarget.dataset.end
    const daily = this.allDaily || []
    const idx = daily.findIndex(d => d.date === date)
    if (idx < 0) return
    this.plotEnd = idx + 1
    this.setData({ bars: this.paintPlot(), scrollLeft: 0 })
  },

  rangeTap(e) {
    const n = Number(e.currentTarget.dataset.days)
    if (!n) return this.openDates()
    this.query(Object.assign({}, this.data.f, last(n)))
  },

  openDates() {
    this.setData({ sheet: 'dates', draft: Object.assign({}, this.data.f, { range: 0 }), dateError: '' })
  },

  dateChanged(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ ['draft.' + field]: e.detail.value, dateError: '' })
  },

  filter() {
    this.setData({ sheet: 'filter', draft: Object.assign({}, this.data.f) })
  },

  choice(e) {
    const { value, field } = e.currentTarget.dataset
    this.setData({ ['draft.' + field]: value === '全部' ? '' : value })
  },

  reset() {
    this.setData({ 'draft.sky': '', 'draft.scene': '' })
  },

  recommend() { wx.switchTab({ url: '/pages/recommend/index/index' }) },

  clear() { this.query(Object.assign({ scene: '', sky: '' }, last(7))) },

  apply() {
    const d = this.data.draft
    if (this.data.sheet === 'dates') {
      if (!d.start || !d.end) return this.setData({ dateError: '请选择开始和结束日期。' })
      if (d.start > d.end) return this.setData({ dateError: '开始日期不能晚于结束日期。' })
      this.query(Object.assign({}, d, { range: 0 }))
    } else {
      this.query(Object.assign({}, d, { range: this.data.f.range }))
    }
  },

  detail(e) {
    const { metric, date, scene } = e.currentTarget.dataset
    let k = 'TOTAL'
    if (metric === 'rate' || metric === 'adopted') k = 'ADOPTED'
    else if (metric === 'rejected') k = 'REJECTED'
    else if (metric === 'total') k = 'TOTAL'
    this.detailBase = { date: date || '', scene: scene || '' }
    const title = date ? fmt.dateLabel(date) : scene ? scene + '搭配' : '推荐明细'
    this.setData({ detailTitle: title })
    this.showRows(k)
  },

  changeMetric(e) {
    this.showRows(e.currentTarget.dataset.metric)
  },

  showRows(k) {
    const seq = (this.rowsSeq = (this.rowsSeq || 0) + 1)
    const f = this.data.f
    const base = this.detailBase || {}
    const q = Object.assign({ view: 'DETAIL', metric: k }, rangeParams(f))
    if (base.date) q.day = base.date
    if (base.scene) q.occasion = base.scene
    api.recommend.stats(q).then(res => {
      if (seq !== this.rowsSeq) return
      const rows = (res.rows || []).map(r => {
        const items = (r.originalItems || []).map(it => ({
          id: it.itemId,
          name: it.itemLabel,
          thumbnailUrl: it.thumbnailUrl || '',
          tone: 't-b'
        }))
        return {
          id: r.recommendationId,
          when: format(fmt.fmtDate(r.generatedAt)) + ' ' + fmt.fmtTime(r.generatedAt),
          scene: r.occasion,
          sky: r.phenomenon || '',
          items,
          list: (r.originalItems || []).map(it => it.itemLabel).join('、'),
          status: [r.adopted ? '已采用' : '', r.everRejected ? '曾拒绝' : ''].filter(Boolean).join(' · ') || '已推荐'
        }
      })
      this.setData({ sheet: 'detail', selectedMetric: k, rows })
    }).catch(err => {
      if (seq !== this.rowsSeq) return
      wx.showToast({ title: fmt.errorText(err), icon: 'none' })
    })
  },

  close() { this.setData({ sheet: '' }) },

  noop() {}
})
