const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const CITIES = require('../../../utils/cities')

function cityNameOf(cityId) {
  const c = CITIES.find(x => x.cityId === cityId)
  return c ? c.name : ''
}

function greeting() {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 12) return '早上好'
  if (h < 18) return '下午好'
  return '晚上好'
}

Page({
  data: {
    greeting: '你好',
    nickname: '',
    weather: null,
    weatherFailed: false,
    noCity: false,
    cityName: '',
    occasion: '',
    outfit: [],
    hasOutfit: false,
    adopted: false,
    recId: 0,
    expectedIds: [],
    emptyWardrobe: false,
    recent: [],
    loading: true,
    error: ''
  },

  onShow() {
    this.load()
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh())
  },

  load() {
    this.setData({ greeting: greeting(), error: '' })
    const homeP = api.user.home().catch(() => ({}))
    const currentP = api.recommend.current('READ').catch(() => ({ current: null, activeRules: [] }))
    const historyP = api.tryon.history(0).catch(() => ({ items: [] }))
    const statsP = api.clothing.stats().catch(() => ({ total: 0 }))
    return Promise.all([homeP, currentP, historyP, statsP]).then(([home, current, history, stats]) => {
      const cityId = home.defaultCityId || ''
      const occasion = home.defaultOccasion || ''
      // 无常用城市时忽略历史 current 推荐，避免恢复默认后仍展示旧城市/旧搭配
      const rec = cityId ? (current.current || null) : null
      const items = rec ? (rec.items || []).map(it => ({
        id: it.itemId,
        name: it.itemLabel,
        category: it.category,
        meta: it.category,
        image: it.thumbnailUrl || '',
        icon: fmt.assetIcon(it.category),
        tone: fmt.toneOf(it.category)
      })) : []
      const recent = ((history && history.items) || []).slice(0, 4).map(h => h.resultUrl).filter(Boolean)
      const noCity = !cityId
      this.setData({
        nickname: home.nickname || '朋友',
        cityName: (rec && rec.weather && rec.weather.cityName) || cityNameOf(cityId),
        noCity,
        occasion: (rec && rec.occasion) || occasion,
        outfit: items,
        hasOutfit: !!rec && items.length > 0,
        adopted: !!rec && rec.status === '已采用',
        recId: rec ? rec.recommendationId : 0,
        expectedIds: items.map(i => i.id),
        recent,
        emptyWardrobe: (stats && stats.total === 0),
        loading: false
      })
      if (cityId) {
        return api.recommend.weather(cityId, false).then(w => {
          this.setData({
            weather: {
              city: w.cityName || '',
              temp: fmt.fmtTemp(w.minTempC),
              sky: w.phenomenon,
              icon: fmt.phenomenonIcon(w.phenomenon)
            },
            weatherFailed: false
          })
        }).catch(() => this.setData({ weatherFailed: true }))
      }
      this.setData({ weather: null, weatherFailed: false })
      return null
    }).catch(err => {
      this.setData({ loading: false, error: fmt.errorText(err) })
    })
  },

  next() {
    const { recId, expectedIds } = this.data
    if (!recId) return this.openRecommend()
    wx.showLoading({ title: '换一套…' })
    api.recommend.next({ requestId: fmt.uuid(), recommendationId: recId, expectedItemIds: expectedIds })
      .then(rec => api.recommend.current('CONFIRM_DISPLAY', rec.recommendationId).then(() => rec))
      .then(() => { wx.hideLoading(); this.load() })
      .catch(err => {
        wx.hideLoading()
        if (err && err.data && err.data.field === 'wardrobe') {
          fmt.toast('暂无其他可用搭配，请补充衣物')
        } else {
          fmt.toast(fmt.errorText(err))
        }
      })
  },

  adopt() {
    const { recId, expectedIds, adopted } = this.data
    if (!recId) return this.openRecommend()
    if (adopted) return
    api.recommend.adopt({ requestId: fmt.uuid(), recommendationId: recId, expectedItemIds: expectedIds })
      .then(() => { this.setData({ adopted: true }); fmt.toast('已采用这套搭配') })
      .catch(err => fmt.toast(fmt.errorText(err)))
  },

  openRecommend() { wx.switchTab({ url: '/pages/recommend/index/index' }) },
  openClothing() { wx.navigateTo({ url: '/pages/clothing/edit/edit' }) },
  openTryon() { wx.navigateTo({ url: '/pages/tryon/index/index' }) },
  openHistory() { wx.navigateTo({ url: '/pages/tryon/history/history' }) },
  openProfile() { wx.switchTab({ url: '/pages/user/profile/profile' }) }
})
