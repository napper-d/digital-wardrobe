// 运行环境配置
// mode = 'local'：小程序直接请求后端（wx.request），本地联调/开发使用
// mode = 'cloud'：小程序通过微信云托管调用后端（wx.cloud.callContainer），云端部署后使用
module.exports = {
  mode: 'local',
  baseUrl: 'http://127.0.0.1:8080',
  cloudEnv: '',
  cloudService: 'digital-wardrobe-server',
  requestTimeout: 30000,
  tryOnPollIntervalMs: 1500,
  // 试穿同步生成最长等待 45 秒：25 秒未返回先显示状态待确认，迟到结果在 45 秒内回填；34 次 × 1.5 秒（约 51 秒）覆盖完整等待窗口与超时落库
  tryOnPollMax: 34
}
