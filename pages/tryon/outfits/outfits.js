const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const shared = require('../shared')

function app() { return getApp() }

Page({
  ...shared,
  data: { rows: [], zoom: '', dialog: null },

  onShow() {
    this.load()
  },

  load() {
    return Promise.all([
      api.tryon.outfitList(),
      api.clothing.list({ page: 1, size: 50 }).catch(() => ({ items: [] }))
    ]).then(([list, cl]) => {
      const map = {}
      ;(cl.items || []).forEach(it => {
        map[it.itemId] = {
          itemId: it.itemId,
          name: it.subcategory || it.category,
          category: it.category,
          image: it.thumbnailUrl || it.photoUrl || ''
        }
      })
      const rows = (list.items || []).map(o => {
        const items = (o.itemIds || []).map(id => map[id]).filter(Boolean)
        return {
          id: o.outfitId,
          name: o.name,
          ids: o.itemIds || [],
          items,
          summary: items.map(i => i.name).join(' · '),
          image: (items[0] && items[0].image) || ''
        }
      })
      this.setData({ rows })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  edit(e) {
    const id = Number(e.currentTarget.dataset.id || 0)
    wx.navigateTo({ url: '/pages/tryon/edit/edit' + (id ? '?id=' + id : '') })
  },

  use(e) {
    const row = this.data.rows[e.currentTarget.dataset.i]
    if (!row) return
    app().globalData.tryonChoice = {
      outfitId: row.id,
      name: row.name,
      itemIds: row.ids,
      items: row.items.map(i => ({ itemId: i.itemId, name: i.name, category: i.category, image: i.image }))
    }
    wx.navigateBack()
  },

  remove(e) {
    this.target = this.data.rows[e.currentTarget.dataset.i]
    if (!this.target) return
    this.ask('删除这套搭配？', '移除方案及其单品关联。衣橱中的衣物和历史试穿快照仍会保留。', '确认删除', 'erase', '取消')
  },

  erase() {
    const target = this.target
    if (!target) return
    api.tryon.outfitDelete(target.id).then(() => {
      const g = app().globalData
      if (g.tryonChoice && g.tryonChoice.outfitId === target.id) g.tryonChoice = null
      this.toast('已删除搭配')
      this.load()
    }).catch(err => this.toast(fmt.errorText(err)))
  },

  collapse() { this.setData({ zoom: '' }) },

  detail(e) {
    const row = this.data.rows[e.currentTarget.dataset.i]
    if (row && row.image) this.setData({ zoom: row.image })
  },

  recommend() { wx.navigateTo({ url: '/pages/tryon/edit/edit?mode=recommend' }) }
})
