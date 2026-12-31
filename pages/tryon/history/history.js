const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const shared = require('../shared')

function app() { return getApp() }

Page({
  ...shared,
  data: { rows: [], zoom: '', dialog: null, nextCursor: 0, loading: false },

  onShow() {
    this.load(0)
  },

  onReachBottom() {
    if (this.data.loading || !this.data.nextCursor) return
    this.load(this.data.nextCursor, true)
  },

  load(cursor, append) {
    this.setData({ loading: true })
    return api.tryon.history(cursor || 0).then(res => {
      const list = (res.items || []).map(h => ({
        id: h.recordId,
        image: h.resultUrl || '',
        time: fmt.fmtDateTime(h.completedAt),
        name: '试穿记录 #' + h.recordId,
        summary: ''
      }))
      this.setData({
        rows: append ? this.data.rows.concat(list) : list,
        nextCursor: res.nextCursor || 0,
        loading: false
      })
    }).catch(err => {
      this.setData({ loading: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  use(e) {
    const row = this.data.rows[e.currentTarget.dataset.i]
    if (!row) return
    api.tryon.historyDetail(row.id).then(detail => {
      const snap = detail.snapshot || {}
      app().globalData.tryonChoice = {
        outfitId: snap.outfitId || undefined,
        name: snap.name || '历史搭配',
        itemIds: snap.itemIds || (detail.items || []).map(i => i.itemId),
        items: (detail.items || []).map(i => ({
          itemId: i.itemId,
          name: i.itemLabel,
          category: i.category,
          image: ''
        }))
      }
      wx.navigateBack()
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  remove(e) {
    this.target = this.data.rows[e.currentTarget.dataset.i]
    if (!this.target) return
    this.ask('删除试穿记录？', '将删除此次结果图和搭配快照，原搭配与衣物不受影响。', '确认删除', 'erase', '取消')
  },

  erase() {
    const target = this.target
    if (!target) return
    api.tryon.deleteHistory(target.id).then(() => {
      this.toast('已删除试穿记录')
      this.load(0)
    }).catch(err => this.toast(fmt.errorText(err)))
  },

  collapse() { this.setData({ zoom: '' }) },

  detail(e) {
    const row = this.data.rows[e.currentTarget.dataset.i]
    if (row && row.image) this.setData({ zoom: row.image })
  }
})
