const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const shared = require('../shared')

function app() { return getApp() }

Page({
  ...shared,
  data: { name: '', mode: '', id: 0, ids: [], options: [], loading: true, saving: false, dialog: null },

  onLoad(q) {
    const mode = q.mode || ''
    const id = Number(q.id) || 0
    this.setData({ mode, id })
    this.load(mode, id)
  },

  load(mode, id) {
    api.clothing.list({ page: 1, size: 50 }).then(cl => {
      this.allOptions = (cl.items || []).map(it => ({
        id: it.itemId,
        name: it.subcategory || it.category,
        category: it.category,
        slot: it.category,
        image: it.thumbnailUrl || it.photoUrl || ''
      }))
      if (mode === 'pick') {
        const g = app().globalData
        const ids = g.tryonChoice ? (g.tryonChoice.items || []).map(i => i.itemId || i.id) : []
        this.setData({ loading: false })
        this.refresh(ids)
      } else if (mode === 'recommend') {
        return api.recommend.current('READ').then(res => {
          const rec = res && res.current
          const ids = rec ? (rec.items || []).map(i => i.itemId) : []
          const name = rec ? ((rec.occasion || '今日') + '推荐') : ''
          this.recId = rec ? rec.recommendationId : 0
          this.recIds = ids
          this.setData({ loading: false, name })
          this.refresh(ids)
          if (!rec) this.toast('今日还没有推荐搭配，请先到推荐页获取')
        }).catch(() => {
          this.setData({ loading: false })
          this.refresh([])
        })
      } else if (id > 0) {
        return api.tryon.outfitDetail(id).then(d => {
          const valid = new Set(this.allOptions.map(o => o.id))
          const ids = (d.itemIds || []).filter(x => valid.has(x))
          this.setData({ loading: false, name: d.name || '' })
          this.refresh(ids)
          if ((d.invalidIds || []).length) this.toast('部分衣物已失效，请重新选择')
        }).catch(err => {
          this.setData({ loading: false })
          this.toast(fmt.errorText(err))
          this.refresh([])
        })
      } else {
        this.setData({ loading: false })
        this.refresh([])
      }
    }).catch(err => {
      this.setData({ loading: false })
      this.toast(fmt.errorText(err))
    })
  },

  refresh(ids) {
    const options = (this.allOptions || []).map(o => Object.assign({}, o, { active: ids.indexOf(o.id) >= 0 }))
    this.setData({ ids, options })
  },

  input(e) { this.setData({ name: e.detail.value }) },

  choose(e) {
    const id = Number(e.currentTarget.dataset.id)
    const target = (this.allOptions || []).find(o => o.id === id)
    if (!target) return
    let ids = this.data.ids.slice()
    if (ids.indexOf(id) >= 0) {
      ids = ids.filter(x => x !== id)
    } else {
      const sameCat = (this.allOptions || []).filter(o => o.category === target.category).map(o => o.id)
      ids = ids.filter(x => sameCat.indexOf(x) < 0)
      ids.push(id)
    }
    this.refresh(ids)
  },

  save() {
    if (this.data.saving) return
    const { id, mode, ids } = this.data
    const selected = (this.allOptions || []).filter(o => ids.indexOf(o.id) >= 0)
    const hasUpper = selected.some(o => o.category === '上装' || o.category === '外套')
    const hasBottom = selected.some(o => o.category === '裤装' || o.category === '裙装')
    const hasOnePiece = selected.some(o => o.category === '连体装' || o.category === '套装与专用服装')
    const complete = hasOnePiece || (hasUpper && hasBottom)
    if (mode === 'pick') {
      if (!complete) {
        return this.ask('搭配还不完整', '请至少选择一件连体装（或套装与专用服装），或一件上装（或外套）搭配裤装/裙装。')
      }
      app().globalData.tryonChoice = {
        name: '自由搭配',
        itemIds: ids,
        items: selected.map(o => ({ itemId: o.id, name: o.name, category: o.category, image: o.image }))
      }
      wx.navigateBack()
      return
    }
    const name = (this.data.name || '').trim()
    if (!name) return this.ask('请填写搭配名称', '输入一个方便查找的名称，已选单品将保留。')
    if (name.length > 20) return this.ask('搭配名称过长', '名称不能超过 20 个字。')
    if (!complete) {
      return this.ask('搭配还不完整', '请至少选择一件连体装（或套装与专用服装），或一件上装（或外套）搭配裤装/裙装。')
    }
    this.setData({ saving: true })
    let p
    if (id > 0) {
      p = api.tryon.outfitUpdate({ outfitId: id, name, itemIds: ids })
    } else if (mode === 'recommend' && this.recId && ids.every(x => (this.recIds || []).indexOf(x) >= 0)) {
      p = api.tryon.outfitFromRecommendation({ recommendationId: this.recId, name, itemIds: ids })
    } else {
      p = api.tryon.outfitCreate({ name, itemIds: ids })
    }
    p.then(() => {
      this.setData({ saving: false })
      const g = app().globalData
      if (g.tryonChoice && g.tryonChoice.outfitId === id && id > 0) g.tryonChoice = null
      wx.navigateBack()
    }).catch(err => {
      this.setData({ saving: false })
      this.ask('保存失败', fmt.errorText(err))
    })
  }
})
