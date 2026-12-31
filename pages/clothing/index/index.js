const api = require('../../../utils/api')
const fmt = require('../../../utils/format')

Page({
  data: {
    stats: { total: 0, categories: [] },
    filters: [],
    active: { category: '', color: '', season: '' },
    items: [],
    total: 0,
    matched: 0,
    page: 1,
    size: 20,
    loading: false,
    selectedIds: [],
    showBatch: false,
    batchText: '',
    batchCount: 0,
    showUndo: false,
    undoText: '',
    undoIds: [],
    emptyWardrobe: false,
    missingCategories: [],
    missingTitle: '',
    missingDesc: ''
  },

  onShow() {
    this.setData({ selectedIds: [], showBatch: false })
    this.loadTags().then(() => this.reload())
  },

  onHide() {
    this.stopUndoTimer()
  },

  onUnload() {
    this.stopUndoTimer()
  },

  onPullDownRefresh() {
    this.reload().then(() => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    if (this.data.loading || this.data.items.length >= this.data.total) return
    this.loadList(this.data.page + 1, true)
  },

  loadTags() {
    if (this.tagsLoaded) return Promise.resolve()
    return api.clothing.tags().then(res => {
      const dims = res.dimensions || []
      const find = name => (dims.find(d => d.dimension === name) || { options: [] }).options
      const categories = find('品类').filter(t => !t.parentId).map(t => ({ value: t.value, label: t.value }))
      const colors = find('颜色').map(t => ({ value: t.value, label: t.value }))
      const seasons = find('季节').map(t => ({ value: t.value, label: t.value }))
      const filters = [
        { key: 'category', name: '品类', options: [{ value: '', label: '全部' }].concat(categories) },
        { key: 'color', name: '颜色', options: [{ value: '', label: '全部' }].concat(colors) },
        { key: 'season', name: '季节', options: [{ value: '', label: '全部' }].concat(seasons) }
      ]
      this.tagsLoaded = true
      this.setData({ filters })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  reload() {
    return Promise.all([this.loadStats(), this.loadList(1, false)])
  },

  loadStats() {
    return api.clothing.stats().then(stats => {
      const by = stats.byCategory || []
      const total = stats.total || 0
      const present = {}
      by.forEach(c => { if (c.count > 0) present[c.category] = c.count })
      const hasTop = (present['上装'] || 0) > 0
      const hasBottom = (present['裤装'] || 0) > 0 || (present['裙装'] || 0) > 0
      const hasDress = (present['连体装'] || 0) > 0
      const hasShoes = (present['鞋履'] || 0) > 0
      const separatesOk = hasTop && hasBottom
      const complete = hasShoes && (separatesOk || hasDress)
      // 基本搭配：上装 + 裤装/裙装 + 鞋履，或 连体装 + 鞋履；外套可选
      const missing = []
      if (!complete) {
        if (!hasShoes) missing.push('鞋履')
        if (!separatesOk && !hasDress) {
          if (!hasTop) missing.push('上装')
          if (!hasBottom) missing.push('裤装/裙装')
        }
      }
      this.setData({
        stats: {
          total,
          categories: by.filter(c => c.count > 0).map(c => ({ name: c.category, count: c.count }))
        },
        emptyWardrobe: total === 0,
        missingCategories: missing,
        missingTitle: total === 0 ? '衣橱还没有衣物' : '衣橱还缺：' + missing.join('、'),
        missingDesc: total === 0
          ? '录入上装、裤装或裙装、连体装和鞋履后即可生成搭配，先录入第一件吧。'
          : '一套基本搭配需要上装搭配裤装或裙装、或连体装，再加鞋履；补齐后即可生成推荐。'
      })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  loadList(page, append) {
    // 只采纳最后一次查询的结果，避免快速切换筛选时旧响应覆盖新结果
    const seq = (this.listSeq = (this.listSeq || 0) + 1)
    const { active, size, selectedIds } = this.data
    const query = { page, size }
    if (active.category) query.category = active.category
    if (active.color) query.color = active.color
    if (active.season) query.season = active.season
    this.setData({ loading: true })
    return api.clothing.list(query).then(res => {
      if (seq !== this.listSeq) return
      const list = (res.items || []).map(it => ({
        id: it.itemId,
        image: it.photoUrl || '',
        icon: fmt.assetIcon(it.category),
        tone: fmt.toneOf(it.category),
        name: it.subcategory || it.category,
        meta: [it.category, it.primaryColor, fmt.seasonsText(it.seasons)].filter(Boolean).join(' · '),
        selected: selectedIds.indexOf(it.itemId) >= 0
      }))
      this.setData({
        items: append ? this.data.items.concat(list) : list,
        total: res.total || 0,
        matched: res.matched || 0,
        page: res.page || page,
        loading: false
      })
    }).catch(err => {
      if (seq !== this.listSeq) return
      this.setData({ loading: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  pickFilter(e) {
    const { key, value } = e.currentTarget.dataset
    const active = Object.assign({}, this.data.active)
    if (active[key] === value) return
    active[key] = value
    this.setData({ active, selectedIds: [] })
    this.loadList(1, false)
  },

  toggleSelect(e) {
    const id = Number(e.currentTarget.dataset.id)
    const ids = this.data.selectedIds.slice()
    const i = ids.indexOf(id)
    if (i >= 0) ids.splice(i, 1)
    else ids.push(id)
    const items = this.data.items.map(it => Object.assign({}, it, { selected: ids.indexOf(it.id) >= 0 }))
    this.setData({ selectedIds: ids, items })
  },

  clearSelect() {
    const items = this.data.items.map(it => Object.assign({}, it, { selected: false }))
    this.setData({ selectedIds: [], items })
  },

  openDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/clothing/detail/detail?itemId=' + id })
  },

  addClothing() {
    wx.navigateTo({ url: '/pages/clothing/edit/edit' })
  },

  onBatchDelete() {
    const ids = this.data.selectedIds
    if (!ids.length) return
    api.clothing.deletePreview(ids).then(preview => {
      const count = preview.count || ids.length
      const referenced = (preview.referenced || []).length
      let text = '删除后 10 秒内可整批撤销。'
      if (referenced > 0) text += '其中 ' + referenced + ' 件在最近一次推荐中，删除后本次推荐结果会失效。'
      this.setData({
        showBatch: true,
        batchCount: count,
        batchText: text,
        batchIds: (preview.items || []).map(i => i.itemId)
      })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  onCancelBatch() {
    this.setData({ showBatch: false })
  },

  confirmBatchDelete() {
    const ids = (this.data.batchIds && this.data.batchIds.length) ? this.data.batchIds : this.data.selectedIds
    this.setData({ showBatch: false })
    api.clothing.batchDelete(ids).then(res => {
      const deleted = (res.deleted || []).map(d => d.itemId)
      const failed = res.failed || []
      if (failed.length) fmt.toast(failed.length + ' 件删除失败：' + (failed[0].reason || '请重试'))
      if (deleted.length) {
        this.startUndo(deleted, res.undoDeadline)
      }
      this.setData({ selectedIds: [] })
      this.reload()
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  startUndo(ids, deadline) {
    this.stopUndoTimer()
    this.undoIds = ids
    const end = deadline ? new Date(String(deadline).replace(' ', 'T')).getTime() : Date.now() + 10000
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      if (left <= 0) {
        this.stopUndoTimer()
        this.setData({ showUndo: false, undoIds: [] })
        return
      }
      this.setData({
        showUndo: true,
        undoIds: ids,
        undoText: '已移入待删除（' + ids.length + ' 件），' + left + ' 秒内可撤销'
      })
    }
    tick()
    this.undoTimer = setInterval(tick, 500)
  },

  stopUndoTimer() {
    if (this.undoTimer) {
      clearInterval(this.undoTimer)
      this.undoTimer = null
    }
  },

  undoDelete() {
    const ids = this.data.undoIds
    if (!ids || !ids.length) return
    api.clothing.batchUndo(ids).then(res => {
      const restored = (res.restored || []).length
      this.stopUndoTimer()
      this.setData({ showUndo: false, undoIds: [] })
      fmt.toast(restored ? '已撤销删除' : '撤销失败，请重试')
      this.reload()
    }).catch(err => fmt.toast(fmt.errorText(err)))
  }
})
