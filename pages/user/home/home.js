const mock = require('../../../mock/home')

Page({
  data: mock,
  openTryon() {
    wx.navigateTo({ url: '/pages/tryon/index/index' })
  },
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
