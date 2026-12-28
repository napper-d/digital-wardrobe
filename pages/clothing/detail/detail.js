const api = require('../../../utils/api')
const fmt = require('../../../utils/format')

Page({
  data: {
    itemId: 0,
    detail: null,
    rows: [],
    photoUrl: '',
    referenced: false,
    showConfirm: false,
    showUndo: false,
    undoText: '',
    loading: true
  },

  onLoad(query) {
    this.setData({ itemId: Number(query.itemId || 0) })
  },

  onShow() {
    if (this.data.itemId) this.load()
  },

  onHide() {
    this.stopTimer()
  },

  onUnload() {
    this.stopTimer()
  },

  load() {
    const itemId = this.data.itemId
    return Promise.all([
      api.clothing.detail(itemId),
      api.recommend.itemReference(itemId).catch(() => ({ referenced: false }))
    ]).then(([d, ref]) => {
      const rows = [
        { label: '品类', value: d.category || '—' },
        { label: '子类', value: d.subcategory || '—' },
        { label: '主色', value: d.primaryColor || '—' },
        { label: '适用季节', value: fmt.seasonsText(d.seasons) || '—' },
        { label: '最后保存', value: fmt.fmtDateTime(d.updatedAt) }
      ]
      this.setData({
        detail: d,
        rows,
        photoUrl: d.photoUrl || d.thumbnailUrl || '',
        referenced: !!(ref && ref.referenced),
        loading: false
      })
    }).catch(err => {
      this.setData({ loading: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  onEdit() {
    wx.navigateTo({ url: '/pages/clothing/edit/edit?itemId=' + this.data.itemId })
  },

  onDelete() {
    this.setData({ showConfirm: true })
  },

  onCancel() {
    this.setData({ showConfirm: false })
  },

  confirmDelete() {
    this.setData({ showConfirm: false })
    api.clothing.remove(this.data.itemId).then(res => {
      this.startUndo(res.undoDeadline)
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  startUndo(deadline) {
    this.stopTimer()
    const end = deadline ? new Date(String(deadline).replace(' ', 'T')).getTime() : Date.now() + 10000
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      if (left <= 0) {
        this.stopTimer()
        this.setData({ showUndo: false })
        wx.navigateBack()
        return
      }
      this.setData({ showUndo: true, undoText: '已移入待删除，' + left + ' 秒内可撤销' })
    }
    tick()
    this.timer = setInterval(tick, 500)
  },

  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  },

  undoDelete() {
    this.stopTimer()
    api.clothing.undoDelete(this.data.itemId).then(() => {
      this.setData({ showUndo: false })
      fmt.toast('已撤销删除')
      this.load()
    }).catch(err => fmt.toast(fmt.errorText(err)))
  }
})
