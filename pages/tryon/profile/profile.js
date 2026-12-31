const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const shared = require('../shared')

Page({
  ...shared,
  data: { photo: '', saved: false, uploading: false, saving: false, dialog: null },

  onShow() {
    this.load()
  },

  load() {
    return api.tryon.getProfile().then(profile => {
      if (!profile) {
        this.profile = null
        this.setData({ photo: '', saved: false, photoId: 0 })
        return
      }
      this.profile = profile
      this.setData({ saved: true, photoId: profile.photoId })
      return api.clothing.photoAccess(profile.photoId, '人体照片').then(res => {
        this.setData({ photo: res.url || '' })
      }).catch(() => null)
    }).catch(err => fmt.toast(fmt.errorText(err)))
  },

  select() {
    if (this.data.uploading) return
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: r => {
        const file = r.tempFiles[0].tempFilePath
        wx.getImageInfo({
          src: file,
          success: info => {
            if (info.width < 320 || info.height < 480) {
              return this.ask('照片清晰度不足', '请重新选择至少 320 × 480 像素的清晰全身照。')
            }
            this.upload(file)
          },
          fail: () => this.ask('读取失败', '请选择其他图片。')
        })
      },
      fail: r => {
        if (!r.errMsg || r.errMsg.indexOf('cancel') < 0) {
          this.ask('无法获取照片', '请检查相机或相册权限，或稍后重试。')
        }
      }
    })
  },

  upload(filePath) {
    this.setData({ uploading: true })
    wx.showLoading({ title: '上传照片…' })
    api.clothing.uploadPhoto(filePath, '人体照片').then(photo => {
      wx.hideLoading()
      this.setData({ uploading: false, photo: photo.url || photo.thumbnailUrl || filePath, photoId: photo.photoId })
    }).catch(err => {
      wx.hideLoading()
      this.setData({ uploading: false })
      this.ask('照片上传失败', fmt.errorText(err))
    })
  },

  save() {
    if (this.data.saving) return
    if (!this.data.photoId) return this.ask('还没有照片', '请先拍摄或选择一张正面全身照。')
    this.setData({ saving: true })
    const p = this.profile
      ? api.tryon.updateProfile(this.data.photoId, this.profile.version)
      : api.tryon.createProfile(this.data.photoId)
    p.then(profile => {
      this.profile = profile
      this.setData({ saving: false, saved: true })
      this.toast('档案已保存')
      return api.clothing.photoAccess(profile.photoId, '人体照片').then(res => {
        this.setData({ photo: res.url || this.data.photo })
      }).catch(() => null)
    }).catch(err => {
      this.setData({ saving: false })
      if (err && err.code === 3002) {
        this.ask('档案已被修改', '人体档案在其他地方更新过，请返回后重试。')
        this.load()
      } else {
        this.ask('保存失败', fmt.errorText(err))
      }
    })
  },

  remove() {
    if (!this.profile) return
    this.ask('删除人体档案？', '将移除当前人体照，保留已生成的试穿历史。再次试穿需要重新建档。', '确认删除', 'erase', '取消')
  },

  erase() {
    const version = this.profile ? this.profile.version : 0
    api.tryon.deleteProfile(version).then(() => {
      this.profile = null
      this.setData({ photo: '', saved: false, photoId: 0 })
      this.toast('档案已删除')
    }).catch(err => {
      if (err && err.code === 3002) {
        this.toast('档案已变化，已刷新')
        this.load()
      } else {
        this.ask('删除失败', fmt.errorText(err))
      }
    })
  }
})
