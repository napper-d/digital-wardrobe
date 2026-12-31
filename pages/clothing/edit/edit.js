const api = require('../../../utils/api')
const fmt = require('../../../utils/format')

const SEASON_NAMES = ['春', '夏', '秋', '冬']
const BATCH_LIMIT = 10
const MAX_PHOTO_SIZE = 10 * 1024 * 1024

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
    uploading: false,
    // 批量录入
    entries: [],
    savedCount: 0,
    busy: false,
    wardrobeEmpty: false
  },

  onLoad(query) {
    const itemId = Number(query.itemId || 0)
    this.entries = []
    this.entrySeq = 0
    this.savedCount = 0
    this.setData({ itemId, editing: itemId > 0 })
    this.loadTags().then(() => {
      if (itemId > 0) this.loadDetail()
      else this.loadWardrobeHint()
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

  loadWardrobeHint() {
    return api.clothing.stats().then(res => {
      this.setData({ wardrobeEmpty: ((res && res.total) || 0) === 0 })
    }).catch(() => null)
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

  // ==================== 编辑模式（单张，照片不可更换） ====================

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
        if (f.size && f.size > MAX_PHOTO_SIZE) return fmt.toast('照片不能超过 10MB')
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
  },

  // ==================== 批量录入（新增模式，最多 10 张/批） ====================

  subOptionsFor(category) {
    const tag = (this.categoryTags || []).find(t => t.value === category)
    return tag ? (this.subTags || []).filter(t => t.parentId === tag.tagId).map(t => t.value) : []
  },

  makeEntry(tempFilePath) {
    this.entrySeq = (this.entrySeq || 0) + 1
    return {
      id: this.entrySeq,
      tempPath: tempFilePath,
      photoUrl: tempFilePath,
      photoId: 0,
      status: 'uploading',
      statusText: '上传中…',
      error: '',
      suggestions: [],
      category: '',
      subcategory: '',
      primaryColor: '',
      seasons: emptySeasons(),
      subOptions: [],
      complete: false,
      saving: false,
      requestId: ''
    }
  },

  syncEntries(extra) {
    const list = this.entries || []
    const busy = list.some(e => e.status === 'uploading' || e.status === 'recognizing')
    this.setData(Object.assign({ entries: list, busy }, extra || {}))
  },

  updateEntryDerived(entry) {
    entry.subOptions = entry.category ? this.subOptionsFor(entry.category) : []
    if (entry.subcategory && entry.subOptions.indexOf(entry.subcategory) < 0) {
      entry.subcategory = ''
    }
    entry.complete = !!(entry.photoId && entry.category && entry.subcategory && entry.primaryColor && entry.seasons.some(s => s.on))
  },

  findEntry(id) {
    return (this.entries || []).find(e => e.id === Number(id))
  },

  choosePhotos() {
    if (this.data.busy) return fmt.toast('请等待当前照片处理完成')
    const pending = (this.entries || []).filter(e => e.status !== 'saved').length
    const remaining = BATCH_LIMIT - pending
    if (remaining <= 0) return fmt.toast('单批最多 10 张，请先保存已识别的条目')
    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: r => {
        const files = (r.tempFiles || []).slice(0, remaining)
        const accepted = []
        let skipped = 0
        files.forEach(f => {
          if (f.size && f.size > MAX_PHOTO_SIZE) skipped++
          else accepted.push(f.tempFilePath)
        })
        if (skipped) fmt.toast(skipped + ' 张照片超过 10MB 已跳过')
        if (accepted.length) this.addPhotos(accepted)
      }
    })
  },

  addPhotos(paths) {
    const newEntries = paths.map(p => this.makeEntry(p))
    this.entries = (this.entries || []).concat(newEntries)
    this.syncEntries()
    // 逐张顺序上传并调用单张识别接口，避免并发占用与状态互相覆盖
    let chain = Promise.resolve()
    newEntries.forEach(entry => {
      chain = chain.then(() => this.processEntry(entry))
    })
    return chain
  },

  processEntry(entry) {
    if (!entry || entry.status === 'saved') return Promise.resolve()
    entry.status = 'uploading'
    entry.statusText = '上传中…'
    entry.error = ''
    entry.photoId = 0
    entry.suggestions = []
    this.updateEntryDerived(entry)
    this.syncEntries()
    return api.clothing.uploadPhoto(entry.tempPath, '衣物照片').then(photo => {
      entry.photoId = photo.photoId
      entry.photoUrl = photo.url || photo.thumbnailUrl || entry.tempPath
      entry.status = 'recognizing'
      entry.statusText = '识别中…'
      this.updateEntryDerived(entry)
      this.syncEntries()
      return api.clothing.recognize(photo.photoId)
    }).then(res => {
      const raw = (res && res.suggestions) || []
      const suggestions = raw.map(s => {
        let field = ''
        if (s.fieldName === '品类') field = 'category'
        else if (s.fieldName === '子类') field = 'subcategory'
        else if (s.fieldName === '颜色') field = 'primaryColor'
        else if (s.fieldName === '季节') field = 'seasons'
        const conf = typeof s.confidence === 'number' ? Math.round(s.confidence * 100) + '%' : ''
        return { field, label: s.fieldName, value: s.suggestedValue, confidence: conf }
      }).filter(s => s.field)
      const recognized = !!(res && res.recognized) && suggestions.length > 0
      entry.suggestions = suggestions
      if (recognized) this.applySuggestionsToEntry(entry, suggestions)
      entry.status = recognized ? 'recognized' : 'unrecognized'
      entry.statusText = recognized ? '已识别 · 请确认' : '未识别 · 请手动填写'
      entry.error = ''
      this.updateEntryDerived(entry)
      this.syncEntries()
    }).catch(err => {
      if (!entry.photoId) {
        entry.status = 'uploadFailed'
        entry.statusText = '上传失败'
        entry.error = fmt.errorText(err) + '，可点击重试上传'
      } else {
        entry.status = 'unrecognized'
        entry.statusText = '未识别 · 请手动填写'
        entry.error = '识别暂不可用，请手工填写；已填内容不会丢失。'
      }
      this.updateEntryDerived(entry)
      this.syncEntries()
    })
  },

  applySuggestionsToEntry(entry, suggestions) {
    const byField = {}
    suggestions.forEach(s => { byField[s.field] = s.value })
    if (byField.category && this.data.categoryOptions.indexOf(byField.category) >= 0 && !entry.category) {
      entry.category = byField.category
    }
    if (byField.primaryColor && this.data.colorOptions.indexOf(byField.primaryColor) >= 0 && !entry.primaryColor) {
      entry.primaryColor = byField.primaryColor
    }
    if (byField.seasons && !entry.seasons.some(s => s.on)) {
      const picked = SEASON_NAMES.filter(n => String(byField.seasons).indexOf(n) >= 0)
      if (picked.length) entry.seasons = SEASON_NAMES.map(n => ({ name: n, on: picked.indexOf(n) >= 0 }))
    }
    const subs = entry.category ? this.subOptionsFor(entry.category) : []
    if (byField.subcategory && !entry.subcategory && subs.indexOf(byField.subcategory) >= 0) {
      entry.subcategory = byField.subcategory
    }
  },

  onEntryCategory(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.saving) return
    const value = this.data.categoryOptions[Number(e.detail.value)]
    if (!value) return
    entry.category = value
    entry.subcategory = ''
    this.updateEntryDerived(entry)
    this.syncEntries()
  },

  onEntrySubcategory(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.saving) return
    const value = entry.subOptions[Number(e.detail.value)]
    if (!value) return
    entry.subcategory = value
    this.updateEntryDerived(entry)
    this.syncEntries()
  },

  onEntryColor(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.saving) return
    const value = this.data.colorOptions[Number(e.detail.value)]
    if (!value) return
    entry.primaryColor = value
    this.updateEntryDerived(entry)
    this.syncEntries()
  },

  toggleEntrySeason(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.saving) return
    const idx = Number(e.currentTarget.dataset.index)
    entry.seasons = entry.seasons.map((s, i) => i === idx ? { name: s.name, on: !s.on } : s)
    this.updateEntryDerived(entry)
    this.syncEntries()
  },

  retryEntryUpload(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.status !== 'uploadFailed') return
    if (this.data.busy) return fmt.toast('请等待当前照片处理完成')
    this.processEntry(entry)
  },

  applyEntryToOthers(e) {
    const source = this.findEntry(e.currentTarget.dataset.id)
    if (!source) return
    if (!source.complete) return fmt.toast('请先补全当前条目的品类、子类、主色和季节')
    const targets = (this.entries || []).filter(x => x.id !== source.id && x.status !== 'saved' && x.status !== 'uploadFailed' && !x.complete)
    if (!targets.length) return fmt.toast('没有需要套用的未完成条目')
    const attrs = [source.category, source.subcategory, source.primaryColor,
      source.seasons.filter(s => s.on).map(s => s.name).join('')].join(' / ')
    const names = targets.map(x => '第 ' + (this.entries.indexOf(x) + 1) + ' 件').join('、')
    wx.showModal({
      title: '批量确认相同属性',
      content: '将「' + attrs + '」套用到其余未完成条目（' + names + '）？套用后仍可单独修改。',
      confirmText: '套用',
      success: res => {
        if (!res.confirm) return
        targets.forEach(t => {
          t.category = source.category
          t.subcategory = source.subcategory
          t.primaryColor = source.primaryColor
          t.seasons = source.seasons.map(s => ({ name: s.name, on: s.on }))
          this.updateEntryDerived(t)
        })
        this.syncEntries()
        fmt.toast('已套用到 ' + targets.length + ' 个条目')
      }
    })
  },

  saveEntry(e) {
    const entry = this.findEntry(e.currentTarget.dataset.id)
    if (!entry || entry.saving || entry.status === 'saved' || entry.status === 'uploadFailed') return
    if (!entry.complete) return fmt.toast('请填写品类、子类、主色并选择适用季节')
    if (!entry.photoId) {
      entry.status = 'uploadFailed'
      entry.statusText = '上传失败'
      entry.error = '照片未上传成功，请点击重试上传'
      this.syncEntries()
      return
    }
    const prevStatus = entry.status
    const prevText = entry.statusText
    entry.saving = true
    entry.status = 'saving'
    entry.statusText = '保存中…'
    entry.error = ''
    entry.requestId = entry.requestId || fmt.uuid()
    this.syncEntries()
    const seasons = entry.seasons.filter(s => s.on).map(s => s.name)
    api.clothing.add({
      photoId: entry.photoId,
      category: entry.category,
      subcategory: entry.subcategory,
      primaryColor: entry.primaryColor,
      seasons,
      requestId: entry.requestId
    }).then(() => {
      entry.saving = false
      entry.status = 'saved'
      entry.statusText = '已保存'
      entry.error = ''
      this.savedCount = (this.savedCount || 0) + 1
      this.syncEntries({ savedCount: this.savedCount })
      fmt.toast('已录入 1 件')
    }).catch(err => {
      entry.saving = false
      entry.status = prevStatus
      entry.statusText = prevText
      entry.error = fmt.errorText(err)
      this.syncEntries()
      fmt.toast(fmt.errorText(err))
    })
  }
})
