const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const { clearAuth, getUserId } = require('../../../utils/request')

Page({
  data: {
    nickname: '',
    nicknameInput: '',
    avatarUrl: '',
    userId: 0,
    cityName: '',
    defaultCityId: '',
    defaultOccasion: '',
    temperatureUnit: 'C',
    occasions: ['日常', '通勤', '运动', '正式'],
    cityKeyword: '',
    cityResults: [],
    searching: false,
    loading: true
  },

  onShow() {
    this.load()
  },

  load() {
    this.setData({ userId: getUserId() })
    return Promise.all([api.user.profile(), api.user.preference()]).then(([profile, pref]) => {
      this.setData({
        nickname: profile.nickname || '',
        nicknameInput: profile.nickname || '',
        avatarUrl: profile.avatarUrl || '',
        cityName: pref.cityName || '',
        defaultCityId: pref.defaultCityId || '',
        defaultOccasion: pref.defaultOccasion || '',
        temperatureUnit: pref.temperatureUnit || 'C',
        loading: false
      })
    }).catch(err => {
      this.setData({ loading: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  onNicknameInput(e) {
    this.setData({ nicknameInput: e.detail.value })
  },

  saveNickname() {
    const nickname = (this.data.nicknameInput || '').trim()
    if (!nickname) return fmt.toast('昵称不能为空')
    if (nickname === this.data.nickname) return fmt.toast('昵称未修改')
    api.user.updateProfile({ nickname }).then(profile => {
      this.setData({ nickname: profile.nickname, nicknameInput: profile.nickname })
      fmt.toast('昵称已保存')
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  chooseAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: r => {
        const file = r.tempFiles[0].tempFilePath
        wx.showLoading({ title: '上传中…' })
        api.clothing.uploadPhoto(file, '人体照片').then(photo => {
          return api.user.updateProfile({ avatarPhotoId: photo.photoId }).then(profile => {
            wx.hideLoading()
            this.setData({ avatarUrl: profile.avatarUrl || photo.url || '' })
            fmt.toast('头像已更新')
          })
        }).catch(err => {
          wx.hideLoading()
          fmt.toast(fmt.errorText(err))
        })
      }
    })
  },

  onCityInput(e) {
    this.setData({ cityKeyword: e.detail.value })
  },

  searchCity() {
    const keyword = (this.data.cityKeyword || '').trim()
    if (!keyword) return this.setData({ cityResults: [] })
    this.setData({ searching: true })
    api.user.searchCity(keyword).then(list => {
      this.setData({
        searching: false,
        cityResults: (list || []).map(c => ({ cityId: c.cityId, name: c.name, adm1: c.adm1 || '', country: c.country || '' }))
      })
    }).catch(err => {
      this.setData({ searching: false })
      fmt.toast(fmt.errorText(err))
    })
  },

  pickCity(e) {
    const cityId = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    api.user.updatePreference({ defaultCityId: cityId }).then(pref => {
      this.setData({ defaultCityId: pref.defaultCityId || cityId, cityName: pref.cityName || name, cityResults: [], cityKeyword: '' })
      fmt.toast('常用城市已保存')
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  pickOccasion(e) {
    const value = e.currentTarget.dataset.value
    const next = this.data.defaultOccasion === value ? null : value
    api.user.updatePreference({ defaultOccasion: next }).then(pref => {
      this.setData({ defaultOccasion: pref.defaultOccasion || '' })
      fmt.toast(next ? '常用场合已保存' : '已清除常用场合')
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  pickUnit(e) {
    const unit = e.currentTarget.dataset.value
    if (unit === this.data.temperatureUnit) return
    api.user.updatePreference({ temperatureUnit: unit }).then(pref => {
      this.setData({ temperatureUnit: pref.temperatureUnit || unit })
      fmt.toast('温度单位已保存')
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  resetPref() {
    wx.showModal({
      title: '恢复默认设置？',
      content: '将清除常用城市、常用场合并恢复默认温度单位。',
      confirmText: '恢复默认',
      success: res => {
        if (!res.confirm) return
        api.user.resetPreference().then(pref => {
          this.setData({
            defaultCityId: pref.defaultCityId || '',
            defaultOccasion: pref.defaultOccasion || '',
            temperatureUnit: pref.temperatureUnit || 'C',
            cityName: pref.cityName || ''
          })
          fmt.toast('已恢复默认设置')
        }).catch(err => fmt.toast(fmt.errorText(err)))
      }
    })
  },

  logout() {
    wx.showModal({
      title: '退出登录？',
      content: '退出后将清除本机登录状态，下次使用会重新登录。',
      confirmText: '退出',
      success: res => {
        if (!res.confirm) return
        api.user.logout().catch(() => null).then(() => {
          clearAuth()
          fmt.toast('已退出登录')
          setTimeout(() => this.load(), 400)
        })
      }
    })
  }
})
