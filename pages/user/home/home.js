const mock = require('../../../mock/home')

Page({
  data: {
    ...mock,
    active: 0
  },
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
