const mock = require('../../../mock/clothing')

Page({
  data: { edit: mock.edit },
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
