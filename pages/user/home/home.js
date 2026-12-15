const mock = require('../../../mock/home')

Page({
  data: mock,
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
