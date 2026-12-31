const config = require('./utils/config')

App({
  globalData: {
    // 试穿页与搭配编辑页之间传递的当前选择
    tryonChoice: null
  },
  onLaunch() {
    if (config.mode !== 'cloud') return
    if (!wx.cloud) {
      console.error('当前基础库不支持云托管调用，请升级到 2.23.0 及以上')
      return
    }
    if (!config.cloudEnv) {
      console.warn('云托管模式未配置 cloudEnv，已跳过 wx.cloud.init')
      return
    }
    wx.cloud.init({ env: config.cloudEnv, traceUser: true })
  }
})
