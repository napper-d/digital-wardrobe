const api = require('../../../utils/api')
const fmt = require('../../../utils/format')

const SEASON_NAMES = ['春', '夏', '秋', '冬']

function emptySeasons() {
  return SEASON_NAMES.map(name => ({ name, on: false }))
}

Page({
  data: {
    itemId: 0,
    editing: false,
    hasPhoto: false,
    photoId: 0,
    photoUrl: '',
    recognizing: false,
    recognized: false,
    suggestions: [],
    category: '',
    subcategory: '',
    primaryColor: '',
    categoryOptions: [],
    subcategoryOptions: [],
    colorOptions: [],
    seasons: emptySeasons(),
    complete: false,
    saving: false,
    updatedAt: '',
    uploading: false
  },

  onLoad(query) {
    const itemId = Number(query.itemId || 0)
    this.setData({ itemId, editing: itemId > 0 })
    this.loadTags().then(() => {
      if (itemId > 0) this.loadDetail()
    })
  },

  loadTags() {
    return api.clothing.tags().then(res => {
      const dims = res.dimensions || []
      const find = name => (dims.find(d => d.dimension === name) || { options: [] }).options
      this.categoryTags = find('品类').filter(t => !t.parentId)
      this.subTags = find('子类')
      this.colorTags = find('颜色')
      this.setData({
        categoryOptions: this.categoryTags.map(t => t.value),
        colorOptions: this.colorTags.map(t => t.value)
      })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  loadDetail() {
    return api.clothing.detail(this.data.itemId).then(d => {
      const seasons = emptySeasons().map(s => ({ name: s.name, on: (d.seasons || []).indexOf(s.name) >= 0 }))
      this.setData({
        hasPhoto: true,
        photoUrl: d.photoUrl || d.thumbnailUrl || '',
        category: d.category || '',
        subcategory: d.subcategory || '',
        primaryColor: d.primaryColor || '',
        seasons,
        updatedAt: d.updatedAt || '',
        recognized: false,
        suggestions: []
      }, () => {
        this.refreshSubOptions()
        this.refreshComplete()
      })
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  refreshSubOptions() {
    const cat = this.data.category
    const tag = (this.categoryTags || []).find(t => t.value === cat)
    const subs = tag ? (this.subTags || []).filter(t => t.parentId === tag.tagId).map(t => t.value) : []
    this.setData({ subcategoryOptions: subs })
  },

  refreshComplete(extra) {
    const d = Object.assign({}, this.data, extra || {})
    const complete = !!(d.hasPhoto && d.category && d.subcategory && d.primaryColor && d.seasons.some(s => s.on))
    this.setData({ complete })
  },

  choosePhoto() {
    if (this.data.editing) return fmt.toast('编辑时照片不可更换')
    if (this.data.uploading) return
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: r => {
        const f = r.tempFiles[0]
        if (f.size && f.size > 10 * 1024 * 1024) return fmt.toast('照片不能超过 10MB')
        this.uploadAndRecognize(f.tempFilePath)
      }
    })
  },

  uploadAndRecognize(filePath) {
    this.setData({ uploading: true, recognized: false, suggestions: [] })
    wx.showLoading({ title: '上传照片…' })
    api.clothing.uploadPhoto(filePath, '衣物照片').then(photo => {
      wx.hideLoading()
      this.setData({ uploading: false, hasPhoto: true, photoId: photo.photoId, photoUrl: photo.url || photo.thumbnailUrl || filePath })
      this.refreshComplete()
      this.recognize()
    }).catch(err => {
      wx.hideLoading()
      this.setData({ uploading: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  recognize() {
    const photoId = this.data.photoId
    if (!photoId) return
    this.setData({ recognizing: true })
    api.clothing.recognize(photoId).then(res => {
      const raw = res.suggestions || []
      const suggestions = raw.map(s => {
        let field = ''
        if (s.fieldName === '品类') field = 'category'
        else if (s.fieldName === '子类') field = 'subcategory'
        else if (s.fieldName === '颜色') field = 'primaryColor'
        else if (s.fieldName === '季节') field = 'seasons'
        const conf = typeof s.confidence === 'number' ? Math.round(s.confidence * 100) + '%' : ''
        return { field, label: s.fieldName, value: s.suggestedValue, confidence: conf }
      }).filter(s => s.field)
      const recognized = !!res.recognized && suggestions.length > 0
      this.setData({ recognizing: false, recognized, suggestions })
      if (recognized) this.applyAllSuggestions(suggestions)
    }).catch(err => {
      this.setData({ recognizing: false, recognized: false, suggestions: [] })
      fmt.toast('识别暂不可用，请手工填写')
    })
  },

  applyAllSuggestions(suggestions) {
    const patch = {}
    const byField = {}
    suggestions.forEach(s => { byField[s.field] = s.value })
    if (byField.category && this.data.categoryOptions.indexOf(byField.category) >= 0 && !this.data.category) {
      patch.category = byField.category
    }
    if (byField.primaryColor && this.data.colorOptions.indexOf(byField.primaryColor) >= 0 && !this.data.primaryColor) {
      patch.primaryColor = byField.primaryColor
    }
    if (byField.seasons && !this.data.seasons.some(s => s.on)) {
      const picked = SEASON_NAMES.filter(n => String(byField.seasons).indexOf(n) >= 0)
      if (picked.length) patch.seasons = SEASON_NAMES.map(n => ({ name: n, on: picked.indexOf(n) >= 0 }))
    }
    this.setData(patch, () => {
      this.refreshSubOptions()
      const sub = byField.subcategory
      if (sub && !this.data.subcategory && this.data.subcategoryOptions.indexOf(sub) >= 0) {
        this.setData({ subcategory: sub }, () => this.refreshComplete())
      } else {
        this.refreshComplete()
      }
    })
  },

  applySuggestion(e) {
    const field = e.currentTarget.dataset.field
    const value = e.currentTarget.dataset.value
    if (field === 'category') {
      if (this.data.categoryOptions.indexOf(value) < 0) return fmt.toast('该品类不在可选范围内，请手动选择')
      this.setData({ category: value, subcategory: '' }, () => {
        this.refreshSubOptions()
        this.refreshComplete()
      })
    } else if (field === 'subcategory') {
      if (this.data.subcategoryOptions.indexOf(value) < 0) return fmt.toast('请先选择对应品类，再选择子类')
      this.setData({ subcategory: value }, () => this.refreshComplete())
    } else if (field === 'primaryColor') {
      if (this.data.colorOptions.indexOf(value) < 0) return fmt.toast('该颜色不在可选范围内，请手动选择')
      this.setData({ primaryColor: value }, () => this.refreshComplete())
    } else if (field === 'seasons') {
      const picked = SEASON_NAMES.filter(n => String(value).indexOf(n) >= 0)
      this.setData({ seasons: SEASON_NAMES.map(n => ({ name: n, on: picked.indexOf(n) >= 0 })) }, () => this.refreshComplete())
    }
  },

  onCategoryChange(e) {
    const value = this.data.categoryOptions[Number(e.detail.value)]
    if (!value || value === this.data.category) return
    this.setData({ category: value, subcategory: '' }, () => {
      this.refreshSubOptions()
      this.refreshComplete()
    })
  },

  onSubcategoryChange(e) {
    const value = this.data.subcategoryOptions[Number(e.detail.value)]
    if (!value) return
    this.setData({ subcategory: value }, () => this.refreshComplete())
  },

  onColorChange(e) {
    const value = this.data.colorOptions[Number(e.detail.value)]
    if (!value) return
    this.setData({ primaryColor: value }, () => this.refreshComplete())
  },

  toggleSeason(e) {
    const idx = Number(e.currentTarget.dataset.index)
    const seasons = this.data.seasons.map((s, i) => i === idx ? { name: s.name, on: !s.on } : s)
    this.setData({ seasons }, () => this.refreshComplete())
  },

  save() {
    if (this.data.saving) return
    if (!this.data.complete) {
      if (!this.data.hasPhoto) return fmt.toast('请先添加衣物照片')
      return fmt.toast('请填写品类、子类、主色并选择适用季节')
    }
    const seasons = this.data.seasons.filter(s => s.on).map(s => s.name)
    const base = {
      category: this.data.category,
      subcategory: this.data.subcategory,
      primaryColor: this.data.primaryColor,
      seasons
    }
    if (this.data.photoId) base.photoId = this.data.photoId
    this.setData({ saving: true })
    const p = this.data.editing
      ? api.clothing.update(Object.assign({}, base, { itemId: this.data.itemId, updatedAt: this.data.updatedAt }))
      : api.clothing.add(Object.assign({}, base, { requestId: fmt.uuid() }))
    p.then(() => {
      this.setData({ saving: false })
      fmt.toast(this.data.editing ? '衣物已更新' : '衣物已保存')
      setTimeout(() => wx.navigateBack(), 300)
    }).catch(err => {
      this.setData({ saving: false })
      if (err && err.code === 3002) {
        fmt.toast('衣物已被修改，请刷新后重试')
        this.loadDetail()
      } else {
        fmt.toast(fmt.errorText(err))
      }
    })
  }
})
