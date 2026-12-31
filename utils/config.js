// 运行环境配置
// mode = 'local'：小程序直接请求后端（wx.request），本地联调/开发使用
// mode = 'cloud'：小程序通过微信云托管调用后端（wx.cloud.callContainer），云端部署后使用
// cloud 模式下，普通业务请求走 callContainer；照片上传走 publicBaseUrl 的 multipart 接口（云托管公网域名或自定义域名）
module.exports = {
  mode: 'local',
  baseUrl: 'http://127.0.0.1:8080',
  // 云托管环境 ID 与服务名；cloud 模式下必填 cloudEnv
  cloudEnv: '',
  cloudService: 'digital-wardrobe-server',
  // 云托管公网访问域名（用于 wx.uploadFile 上传照片）；默认公网域名仅适合开发/测试，真机/生产需备案自定义域名
  publicBaseUrl: '',
  requestTimeout: 30000,
  tryOnPollIntervalMs: 1500,
  // 试穿同步生成最长等待 45 秒：25 秒未返回先显示状态待确认，迟到结果在 45 秒内回填；34 次 × 1.5 秒（约 51 秒）覆盖完整等待窗口与超时落库
  tryOnPollMax: 34
}
