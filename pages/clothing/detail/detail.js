const mock = require('../../../mock/clothing')

Page({
  data: {
    detail: mock.detail,
    showConfirm: false,
    showUndo: false
  },
  onDelete() {
    this.setData({ showConfirm: true })
  },
  onCancel() {
    this.setData({ showConfirm: false })
  },
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
