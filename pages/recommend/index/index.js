const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const CITIES = require('../../../utils/cities')
const say = title => wx.showToast({ title, icon: 'none' })

const SCENES = ['日常', '通勤', '运动', '正式']
const SKIES = ['多云', '晴', '阴', '小雨', '小雪']

function cityNameOf(cityId) {
  const c = CITIES.find(x => x.cityId === cityId)
  return c ? c.name : ''
}

function toViewItem(it) {
  return {
    id: it.itemId,
    name: it.itemLabel,
    type: it.category,
    season: '',
    icon: fmt.assetIcon(it.category),
    tone: fmt.toneOf(it.category),
    thumbnailUrl: it.thumbnailUrl || ''
  }
}

function ruleVM(r, nameMap) {
  const exclude = r.type === '单件排除'
  const id = r.ruleId !== undefined && r.ruleId !== null ? r.ruleId : r.id
  const itemId = r.itemId
  const label = exclude
    ? ((nameMap && nameMap[itemId]) || ('衣物 #' + itemId))
    : '已拒绝的整套搭配'
  return {
    id,
    ruleId: id,
    type: r.type,
    itemId,
    item: exclude,
    name: label,
    combinationKey: r.combinationKey || '',
    recommendationId: r.recommendationId || 0
  }
}

Page({
  data: {
    scenes: SCENES,
    cities: CITIES.map(c => c.name),
    skies: SKIES,
    sheet: '',
    undo: null,
    error: '',
    dialog: null,
    weatherMissing: false,
    noCity: false,
    locating: false,
    locateFailed: false,
    cityKeyword: '',
    cityOptions: [],
    citySearching: false,
    emptyReason: '',
    missingCategories: [],
    unavailableCategories: [],
    items: [],
    rules: [],
    w: {},
    active: false,
    adopted: false,
    reason: '',
    empty: false,
    form: {},
    weatherError: '',
    date: '',
    scene: '日常',
    busy: false
  },

  onShow() {
    this.setData({ date: fmt.dateLabel(fmt.today()) })
    this.refresh()
  },

  refresh() {
    return Promise.all([
      api.user.preference().catch(() => ({})),
      api.recommend.current('READ').catch(() => ({ current: null, activeRules: [] }))
    ]).then(([pref, cur]) => {
      this.pref = pref || {}
      this.rules = ((cur && cur.activeRules) || []).map(r => ruleVM(r))
      const cityId = this.pref.defaultCityId
      if (!cityId) {
        this.rec = null
        this.noCity = true
        this.locating = false
        this.locateFailed = false
        this.empty = false
        this.emptyReason = ''
        this.weatherMissing = false
        this.missingCategories = []
        this.unavailableCategories = []
        this.w = {}
        this.weatherSnapshot = null
        this.currentCityId = ''
        this.occasion = this.pref.defaultOccasion || '日常'
        this.paint('')
        this.startLocate()
        return
      }
      const rec = cur && cur.current
      if (rec) {
        this.occasion = rec.occasion || '日常'
        this.noCity = false
        this.locating = false
        this.locateFailed = false
        this.setRec(rec)
        return
      }
      this.noCity = false
      this.locating = false
      this.locateFailed = false
      this.rec = null
      this.cityId = cityId
      this.occasion = this.pref.defaultOccasion || '日常'
      return this.fetchAndGenerate(cityId, this.occasion)
    }).catch(err => this.paint(fmt.errorText(err)))
  },

  fetchAndGenerate(cityId, occasion, refresh) {
    this.setData({ busy: true })
    return api.recommend.weather(cityId, !!refresh).then(w => {
      this.setData({ busy: false })
      this.weatherSnapshot = w
      this.currentCityId = cityId
      this.weatherMissing = false
      // 生成推荐失败时也要显示已获取到的天气，不能停留在“选择城市”
      this.w = {
        city: w.cityName || cityNameOf(cityId),
        temp: fmt.fmtTemp(w.minTempC),
        sky: w.phenomenon,
        icon: fmt.phenomenonIcon(w.phenomenon),
        manual: w.source === 'MANUAL',
        stamp: fmt.fmtTime(w.dataAt) || fmt.fmtTime(new Date().toISOString())
      }
      return this.generate(occasion, { source: 'SERVICE', snapshotId: w.snapshotId }, { dialog: null, sheet: '' }, cityId)
    }).catch(err => {
      this.setData({ busy: false })
      this.rec = null
      this.empty = false
      this.emptyReason = ''
      this.missingCategories = []
      this.unavailableCategories = []
      this.weatherMissing = true
      this.weatherSnapshot = null
      this.w = { city: cityNameOf(cityId), manual: false }
      const msg = err && err.code === 4301 ? '天气暂时不可用，请重试或手动设置本次天气。' : fmt.errorText(err)
      this.paint(msg)
    })
  },

  /**
   * 无常用城市时在用户发起推荐后尝试定位：坐标只用于本次解析，不保存、不写日志；
   * 确认解析出的城市后才保存常用城市并继续获取天气与推荐；拒绝、失败或超时转手动选择城市。
   */
  startLocate() {
    if (this.locating) return
    this.locating = true
    this.locateFailed = false
    this.noCity = true
    this.rec = null
    this.empty = false
    this.emptyReason = ''
    this.weatherMissing = false
    this.missingCategories = []
    this.unavailableCategories = []
    this.weatherSnapshot = null
    this.currentCityId = ''
    this.w = {}
    this.occasion = (this.pref && this.pref.defaultOccasion) || this.occasion || '日常'
    this.paint('正在通过定位获取城市…')
    const seq = (this.locateSeq = (this.locateSeq || 0) + 1)
    let timer = null
    const fail = () => {
      if (seq !== this.locateSeq) return
      this.locating = false
      this.locateFailed = true
      this.noCity = true
      this.paint('无法获取位置，请手动选择城市。')
    }
    const locate = new Promise(resolve => {
      wx.getLocation({
        type: 'gcj02',
        success: res => resolve({ latitude: res.latitude, longitude: res.longitude }),
        fail: err => resolve({ error: err })
      })
    })
    const timeout = new Promise(resolve => {
      timer = setTimeout(() => resolve({ timeout: true }), 8000)
    })
    Promise.race([locate, timeout]).then(pos => {
      if (timer) clearTimeout(timer)
      if (seq !== this.locateSeq || !this.locating) return
      if (!pos || pos.timeout || pos.error || typeof pos.latitude !== 'number' || typeof pos.longitude !== 'number') {
        fail()
        return
      }
      return api.user.resolveCity(pos.latitude, pos.longitude).then(city => {
        if (seq !== this.locateSeq || !this.locating) return
        if (!city || !city.cityId) {
          fail()
          return
        }
        return api.user.updatePreference({ defaultCityId: city.cityId }).then(pref => {
          if (seq !== this.locateSeq || !this.locating) return
          this.locating = false
          this.locateFailed = false
          this.noCity = false
          const savedCityId = (pref && pref.defaultCityId) || city.cityId
          this.pref = Object.assign({}, this.pref || {}, pref || {}, {
            defaultCityId: savedCityId,
            cityName: (pref && pref.cityName) || city.name || ''
          })
          this.occasion = this.pref.defaultOccasion || this.occasion || '日常'
          this.paint('', { sheet: '', dialog: null })
          return this.fetchAndGenerate(savedCityId, this.occasion)
        }).catch(() => fail())
      }).catch(() => fail())
    }).catch(() => fail())
  },

  openCityPicker() {
    this.locateSeq = (this.locateSeq || 0) + 1
    this.locating = false
    this.setData({
      sheet: 'city',
      dialog: null,
      locating: false,
      cityKeyword: '',
      citySearching: false,
      cityOptions: CITIES.map(c => ({ cityId: c.cityId, name: c.name, adm1: '', country: '' }))
    })
  },

  onCityInput(e) {
    this.setData({ cityKeyword: e.detail.value })
  },

  searchCity() {
    const keyword = (this.data.cityKeyword || '').trim()
    if (!keyword) {
      return this.setData({ cityOptions: CITIES.map(c => ({ cityId: c.cityId, name: c.name, adm1: '', country: '' })) })
    }
    this.setData({ citySearching: true })
    return api.user.searchCity(keyword).then(list => {
      this.setData({
        citySearching: false,
        cityOptions: (list || []).map(c => ({ cityId: c.cityId, name: c.name, adm1: c.adm1 || '', country: c.country || '' }))
      })
    }).catch(err => {
      this.setData({ citySearching: false })
      say(fmt.errorText(err))
    })
  },

  pickCity(e) {
    const cityId = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name || ''
    if (!cityId) return
    return api.user.updatePreference({ defaultCityId: cityId }).then(pref => {
      this.locateSeq = (this.locateSeq || 0) + 1
      this.locating = false
      this.locateFailed = false
      this.noCity = false
      this.pref = Object.assign({}, this.pref || {}, pref || {}, {
        defaultCityId: (pref && pref.defaultCityId) || cityId,
        cityName: (pref && pref.cityName) || name
      })
      this.occasion = this.pref.defaultOccasion || this.occasion || '日常'
      this.setData({ sheet: '', cityOptions: [], cityKeyword: '', citySearching: false })
      return this.fetchAndGenerate(this.pref.defaultCityId, this.occasion)
    }).catch(err => say(fmt.errorText(err)))
  },

  confirmAndSet(rec, extra) {
    const finish = () => {
      rec.status = rec.status && rec.status !== '待展示' ? rec.status : '已展示'
      this.setRec(rec, extra)
    }
    return api.recommend.current('CONFIRM_DISPLAY', rec.recommendationId).then(finish).catch(finish)
  },

  setRec(rec, extra) {
    this.rec = rec
    this.empty = false
    this.emptyReason = ''
    this.missingCategories = []
    this.unavailableCategories = []
    this.weatherMissing = false
    this.occasion = rec.occasion || this.occasion || '日常'
    this.rules = this.rules || []
    const w = rec.weather || {}
    if (w.cityId) this.currentCityId = w.cityId
    this.w = {
      city: w.cityName || cityNameOf(w.cityId) || '',
      temp: fmt.fmtTemp(w.minTempC),
      sky: w.phenomenon,
      icon: fmt.phenomenonIcon(w.phenomenon),
      manual: w.source === 'MANUAL',
      stamp: fmt.fmtTime(w.dataAt) || fmt.fmtTime(new Date().toISOString())
    }
    this.paint('', extra)
  },

  paint(error = '', extra = {}) {
    const rec = this.rec
    const w = this.w || {}
    const items = rec ? (rec.items || []).map(toViewItem) : []
    this.setData(Object.assign({
      date: fmt.dateLabel(fmt.today()),
      w,
      scene: this.occasion || '日常',
      rules: this.rules || [],
      noCity: !!this.noCity,
      locating: !!this.locating,
      locateFailed: !!this.locateFailed,
      weatherMissing: !!this.weatherMissing && !rec,
      active: !!rec,
      items,
      adopted: !!rec && rec.status === '已采用',
      reason: rec ? (rec.reason || '') : '',
      error,
      empty: !!this.empty,
      emptyReason: this.emptyReason || '',
      missingCategories: this.missingCategories || [],
      unavailableCategories: this.unavailableCategories || []
    }, extra))
  },

  weatherInputOfRec() {
    const rec = this.rec
    if (!rec || !rec.weather) return null
    const w = rec.weather
    if (w.source === 'MANUAL') {
      return { source: 'MANUAL', cityId: w.cityId, minTempC: w.minTempC, phenomenon: w.phenomenon }
    }
    return { source: 'SERVICE', snapshotId: w.snapshotId }
  },

  generate(occasion, weatherInput, extra = {}, cityIdOverride) {
    if (!weatherInput) {
      this.paint('请先获取或设置天气。', extra)
      return Promise.resolve()
    }
    this.setData({ busy: true })
    const snapshot = this.weatherSnapshot
    const cityId = cityIdOverride ||
      (weatherInput.source === 'MANUAL' ? weatherInput.cityId : (snapshot && snapshot.cityId)) ||
      (this.pref && this.pref.defaultCityId) || undefined
    const req = {
      requestId: fmt.uuid(),
      cityId,
      occasion,
      weather: weatherInput
    }
    return api.recommend.generate(req).then(rec => {
      this.setData({ busy: false })
      return this.confirmAndSet(rec, extra)
    }).catch(err => {
      this.setData({ busy: false })
      const msg = fmt.errorText(err)
      const data = (err && err.data) || {}
      const reason = data.reason || (data.field === 'wardrobe' ? 'NO_MATCHING_ITEMS' : '')
      const wardrobeField = data.field === 'wardrobe'
      if (wardrobeField && !this.rec) {
        this.empty = true
        this.emptyReason = reason
        this.missingCategories = data.missingCategories || []
        this.unavailableCategories = data.unavailableCategories || []
      }
      if (reason === 'WARDROBE_INCOMPLETE' && !this.rec) {
        this.paint(msg, Object.assign({}, extra, { sheet: '', weatherError: '' }))
        return
      }
      if (this.data.sheet === 'weather') {
        const patch = {
          weatherError: msg,
          emptyReason: this.emptyReason || '',
          missingCategories: this.missingCategories || [],
          unavailableCategories: this.unavailableCategories || []
        }
        if (!this.rec) patch.error = msg
        this.setData(patch)
        return
      }
      this.paint(msg, extra)
    })
  },

  sceneTap(e) {
    if (this.data.noCity) return this.openCityPicker()
    if (this.data.weatherMissing) return this.openWeather()
    const scene = e.currentTarget.dataset.scene
    if (scene === this.occasion && this.data.active) return
    const wInput = this.weatherInputOfRec() || (this.weatherSnapshot ? { source: 'SERVICE', snapshotId: this.weatherSnapshot.snapshotId } : null)
    if (!wInput) return this.openWeather()
    this.occasion = scene
    const cityId = (this.rec && this.rec.weather && this.rec.weather.cityId) || this.currentCityId || (this.pref && this.pref.defaultCityId)
    this.generate(scene, wInput, { sheet: '', dialog: null }, cityId)
  },

  next() {
    if (this.data.busy) return
    this.close()
    const rec = this.rec
    if (!rec) return
    const expectedItemIds = (rec.items || []).map(i => i.itemId)
    this.setData({ busy: true })
    api.recommend.next({ requestId: fmt.uuid(), recommendationId: rec.recommendationId, expectedItemIds })
      .then(nextRec => {
        this.setData({ busy: false })
        return this.confirmAndSet(nextRec, { sheet: '', dialog: null })
      })
      .catch(err => {
        this.setData({ busy: false })
        if (err && err.data && err.data.field === 'wardrobe') {
          say('暂无其他可用搭配')
        } else {
          say(fmt.errorText(err))
        }
      })
  },

  retry() {
    if (this.data.noCity) return this.openCityPicker()
    if (this.data.emptyReason === 'WARDROBE_INCOMPLETE') return this.openClothing()
    if (this.data.emptyReason === 'ALL_COMBINATIONS_REJECTED') return this.manage()
    if (this.data.emptyReason === 'NO_MATCHING_ITEMS') return this.openWeather()
    if (this.data.empty) return this.openClothing()
    if (this.data.weatherMissing) return this.openWeather()
    const cityId = this.pref && this.pref.defaultCityId
    if (!cityId) return this.openCityPicker()
    this.occasion = this.occasion || '日常'
    this.fetchAndGenerate(cityId, this.occasion)
  },

  adopt() {
    if (this.data.adopted || !this.rec) return
    const rec = this.rec
    api.recommend.adopt({
      requestId: fmt.uuid(),
      recommendationId: rec.recommendationId,
      expectedItemIds: (rec.items || []).map(i => i.itemId)
    }).then(() => {
      rec.status = '已采用'
      this.paint('')
      say('已采用这套搭配')
    }).catch(err => say(fmt.errorText(err)))
  },

  openItem(e) {
    const id = Number(e.currentTarget.dataset.id)
    const rec = this.rec
    if (!rec) return
    const selected = this.data.items.find(it => it.id === id)
    api.recommend.replace({
      action: 'LIST',
      recommendationId: rec.recommendationId,
      expectedItemIds: (rec.items || []).map(i => i.itemId),
      itemId: id
    }).then(res => {
      this.setData({
        sheet: 'replace',
        selected,
        choices: (res.candidates || []).map(toViewItem)
      })
    }).catch(err => say(fmt.errorText(err)))
  },

  choose(e) {
    const newId = Number(e.currentTarget.dataset.id)
    const rec = this.rec
    const selected = this.data.selected
    if (!rec || !selected) return
    api.recommend.replace({
      action: 'APPLY',
      requestId: fmt.uuid(),
      recommendationId: rec.recommendationId,
      expectedItemIds: (rec.items || []).map(i => i.itemId),
      itemId: selected.id,
      replacementId: newId
    }).then(res => {
      rec.items = (res.items || []).map(it => ({ itemId: it.itemId, category: it.category, itemLabel: it.itemLabel, thumbnailUrl: it.thumbnailUrl }))
      rec.reason = res.reason || rec.reason
      if (res.status) rec.status = res.status
      this.paint('', { sheet: '', dialog: null })
      say('已更换单件')
    }).catch(err => say(fmt.errorText(err)))
  },

  reject() {
    this.setData({
      dialog: {
        id: null,
        title: '不再推荐这套搭配？',
        text: '这几件衣物仍可分别用于其他搭配。你可以在反馈管理中撤销。',
        action: '拒绝整套'
      }
    })
  },

  exclude() {
    const selected = this.data.selected
    if (!selected) return
    this.setData({
      dialog: {
        id: selected.id,
        title: '不再推荐这件衣物？',
        text: '排除「' + selected.name + '」后，新的搭配都不会包含它。可在反馈管理中撤销。',
        action: '排除单件'
      }
    })
  },

  confirm() {
    const dialog = this.data.dialog
    const rec = this.rec
    if (!dialog || !rec) return
    const expectedItemIds = (rec.items || []).map(i => i.itemId)
    const wInput = this.weatherInputOfRec()
    const p = dialog.action === '拒绝整套'
      ? api.recommend.reject({ requestId: fmt.uuid(), recommendationId: rec.recommendationId, expectedItemIds })
      : api.recommend.exclude({ requestId: fmt.uuid(), recommendationId: rec.recommendationId, itemId: dialog.id, expectedItemIds })
    p.then(rule => {
      const selectedName = this.data.selected ? this.data.selected.name : ''
      const ruleVm = ruleVM(rule)
      if (ruleVm.item && selectedName) ruleVm.name = selectedName
      this.rules = [ruleVm].concat(this.rules || [])
      const undo = {
        id: ruleVm.id,
        type: rule.type,
        text: rule.type === '单件排除'
          ? '已保存 · 已排除' + (selectedName || '该衣物')
          : '已保存 · 已拒绝这套搭配'
      }
      this.rec = null
      this.occasion = rec.occasion || this.occasion
      if (wInput) {
        const cityId = (rec.weather && rec.weather.cityId) || this.currentCityId || (this.pref && this.pref.defaultCityId)
        this.generate(this.occasion, wInput, { dialog: null, sheet: '', undo }, cityId)
      } else {
        this.paint('', { dialog: null, sheet: '', undo })
      }
    }).catch(err => say(fmt.errorText(err)))
  },

  cancel() { this.setData({ dialog: null }) },

  manage() {
    this.setData({ sheet: 'manage' })
    // 补充排除衣物的名称，便于在反馈管理中辨认
    if (!this.nameMap && (this.rules || []).some(r => r.item)) {
      api.clothing.list({ page: 1, size: 50 }).then(cl => {
        const map = {}
        ;(cl.items || []).forEach(it => { map[it.itemId] = it.subcategory || it.category })
        this.nameMap = map
        this.rules = (this.rules || []).map(r => ruleVM(r, map))
        if (this.data.sheet === 'manage') this.setData({ rules: this.rules })
      }).catch(() => null)
    }
  },

  revoke(e) {
    const id = Number(e.currentTarget.dataset.id)
    const rule = (this.rules || []).find(r => Number(r.id) === id)
    if (!rule) return
    const p = rule.type === '整套拒绝'
      ? api.recommend.revokeReject({ requestId: fmt.uuid(), ruleId: rule.ruleId })
      : api.recommend.revokeExclude({ requestId: fmt.uuid(), ruleId: rule.ruleId })
    p.then(() => {
      this.rules = (this.rules || []).filter(r => Number(r.id) !== id)
      const nextSheet = this.data.sheet === 'manage' && this.rules.length ? 'manage' : ''
      this.paint(this.rec ? '' : '已恢复候选资格，重新生成即可查看可用搭配。', { sheet: nextSheet, undo: null })
      say('已撤销反馈')
    }).catch(err => say(fmt.errorText(err)))
  },

  openWeather() {
    if (this.data.noCity) return this.openCityPicker()
    const w = this.w || {}
    const prefCity = this.pref && this.pref.defaultCityId
    const cityId = w.city ? (CITIES.find(c => c.name === w.city) || {}).cityId : prefCity
    const cityName = w.city || cityNameOf(prefCity) || CITIES[0].name
    let idx = CITIES.findIndex(c => c.name === cityName)
    if (idx < 0) idx = 0
    const manual = !!w.manual || this.data.weatherMissing || this.data.noCity
    this.setData({
      sheet: 'weather',
      form: {
        city: CITIES[idx].name,
        cityId: CITIES[idx].cityId,
        cityIndex: idx,
        manual,
        value: w.temp !== undefined && w.temp !== null ? String(w.temp) : '',
        sky: w.sky || '多云',
        snapshotId: this.weatherSnapshot ? this.weatherSnapshot.snapshotId : 0
      },
      weatherError: this.data.weatherMissing && !w.manual ? '获取天气失败，可以重试或手动设置。' : ''
    })
  },

  cityChange(e) {
    const i = Number(e.detail.value)
    const city = CITIES[i]
    if (!city) return
    if (this.data.form.manual) {
      this.setData({
        'form.city': city.name,
        'form.cityId': city.cityId,
        'form.cityIndex': i,
        weatherError: ''
      })
      return
    }
    this.setData({
      'form.city': city.name,
      'form.cityId': city.cityId,
      'form.cityIndex': i,
      weatherError: ''
    })
    this.previewWeather(city.cityId)
  },

  previewWeather(cityId) {
    this.setData({ weatherError: '' })
    api.recommend.weather(cityId, false).then(w => {
      this.weatherSnapshot = w
      this.setData({
        'form.value': fmt.fmtTemp(w.minTempC),
        'form.sky': w.phenomenon,
        'form.snapshotId': w.snapshotId,
        'form.manual': false,
        weatherError: ''
      })
    }).catch(() => {
      this.setData({ weatherError: '获取天气失败，可以重试或手动设置。' })
    })
  },

  manual() {
    this.setData({ 'form.manual': true, weatherError: '' })
  },

  autoMode() {
    const form = this.data.form
    this.setData({ 'form.manual': false, weatherError: '' })
    if (form.cityId) this.previewWeather(form.cityId)
  },

  refreshWeather() {
    const cityId = this.data.form.cityId
    if (!cityId) return
    this.setData({ weatherError: '' })
    api.recommend.weather(cityId, true).then(w => {
      this.weatherSnapshot = w
      this.setData({
        'form.manual': false,
        'form.value': fmt.fmtTemp(w.minTempC),
        'form.sky': w.phenomenon,
        'form.snapshotId': w.snapshotId,
        weatherError: ''
      })
      say('已获取天气，确认后生效')
    }).catch(() => {
      this.setData({ weatherError: '刷新失败，请重试或手动设置。' })
    })
  },

  tempInput(e) {
    this.setData({ 'form.value': e.detail.value, weatherError: '' })
  },

  setSky(e) {
    this.setData({ 'form.sky': e.currentTarget.dataset.sky })
  },

  applyWeather() {
    const form = this.data.form
    const city = CITIES[form.cityIndex] || CITIES[0]
    const cityId = city.cityId
    if (form.manual) {
      const raw = String(form.value || '').trim()
      const temp = Number(raw)
      if (!/^-?\d{1,3}(\.\d{1,4})?$/.test(raw) || !isFinite(temp)) {
        return this.setData({ weatherError: '请填写有效的最低气温，例如 12.5 或 -2。' })
      }
      if (temp < -90 || temp > 60) {
        return this.setData({ weatherError: '气温超出合理范围（-90 ~ 60℃）。' })
      }
      const occasion = this.occasion || '日常'
      this.generate(occasion, {
        source: 'MANUAL',
        cityId,
        minTempC: temp,
        phenomenon: form.sky || '多云'
      }, { sheet: '', dialog: null, weatherError: '' }, cityId)
      return
    }
    if (form.snapshotId && form.cityId === cityId) {
      this.generate(this.occasion || '日常', { source: 'SERVICE', snapshotId: form.snapshotId }, { sheet: '', dialog: null, weatherError: '' }, cityId)
      return
    }
    api.recommend.weather(cityId, false).then(w => {
      this.weatherSnapshot = w
      return this.generate(this.occasion || '日常', { source: 'SERVICE', snapshotId: w.snapshotId }, { sheet: '', dialog: null, weatherError: '' }, cityId)
    }).catch(() => this.setData({ weatherError: '天气不可用，请改为手动设置。' }))
  },

  openProfile() { wx.switchTab({ url: '/pages/user/profile/profile' }) },

  openClothing() {
    this.close()
    wx.switchTab({ url: '/pages/clothing/index/index' })
  },

  addClothing() {
    this.close()
    wx.navigateTo({ url: '/pages/clothing/edit/edit' })
  },

  stats() { wx.navigateTo({ url: '/pages/recommend/stats/stats' }) },

  close() { this.setData({ sheet: '', dialog: null }) },

  noop() {}
})
