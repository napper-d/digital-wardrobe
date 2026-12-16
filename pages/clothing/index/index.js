const mock = require('../../../mock/clothing')

Page({
  data: {
    ...mock,
    showBatch: false
  },
  onBatchDelete() {
    this.setData({ showBatch: true })
  },
  onCancel() {
    this.setData({ showBatch: false })
  },
  onTap() {
    wx.showToast({ title: '原型演示', icon: 'none' })
  }
})
