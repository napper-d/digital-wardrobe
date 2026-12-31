const config = require('./config')

const TOKEN_KEY = 'dw_token'
const EXPIRE_KEY = 'dw_expire_at'
const USER_KEY = 'dw_user_id'

let loginPromise = null

function parseTime(s) {
  if (!s) return 0
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(s)
  if (!m) return 0
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
}

function getToken() {
  const token = wx.getStorageSync(TOKEN_KEY)
  if (!token) return ''
  const expireAt = wx.getStorageSync(EXPIRE_KEY)
  const t = parseTime(expireAt)
  if (t && t - Date.now() < 60 * 1000) return ''
  return token
}

function getUserId() {
  return Number(wx.getStorageSync(USER_KEY) || 0)
}

function setAuth(login) {
  wx.setStorageSync(TOKEN_KEY, login.token)
  wx.setStorageSync(EXPIRE_KEY, login.expireAt || '')
  wx.setStorageSync(USER_KEY, login.userId || 0)
}

function clearAuth() {
  wx.removeStorageSync(TOKEN_KEY)
  wx.removeStorageSync(EXPIRE_KEY)
  wx.removeStorageSync(USER_KEY)
}

function buildQuery(params) {
  if (!params) return ''
  const parts = []
  Object.keys(params).forEach(k => {
    const v = params[k]
    if (v === undefined || v === null || v === '') return
    if (Array.isArray(v)) {
      v.forEach(item => {
        if (item !== undefined && item !== null && item !== '') {
          parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(item))
        }
      })
    } else {
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v))
    }
  })
  return parts.join('&')
}

function networkError(err) {
  const raw = (err && err.errMsg) || ''
  let msg = '网络连接失败，请确认后端服务已启动'
  if (raw.indexOf('domain list') >= 0) {
    msg = '请求域名未放行：请在开发者工具「详情 → 本地设置」勾选“不校验合法域名”，再重新编译'
  } else if (raw.indexOf('timeout') >= 0) {
    msg = '请求超时，请稍后重试'
  }
  const e = new Error(msg)
  e.code = -1
  e.raw = err
  return e
}

function rawRequest(opts) {
  const method = opts.method || 'GET'
  const token = opts.token
  return new Promise((resolve, reject) => {
    let path = opts.url
    let payload = opts.data
    const header = { 'Content-Type': 'application/json' }
    if (token) header.Authorization = 'Bearer ' + token
    if (method === 'GET' || method === 'DELETE') {
      const qs = buildQuery(opts.data)
      if (qs) path += (path.indexOf('?') >= 0 ? '&' : '?') + qs
      payload = undefined
    }
    const onSuccess = (statusCode, body) => {
      if (typeof body === 'string') {
        try { body = JSON.parse(body) } catch (e) { /* 非 JSON 响应 */ }
      }
      if (statusCode >= 200 && statusCode < 300 && body && typeof body === 'object' && body.code !== undefined) {
        resolve(body)
      } else {
        const err = new Error((body && body.msg) || ('请求失败（' + statusCode + '）'))
        err.code = body && body.code
        err.statusCode = statusCode
        err.data = body && body.data
        reject(err)
      }
    }
    if (config.mode === 'cloud') {
      if (!wx.cloud) {
        reject(new Error('当前基础库不支持云托管调用'))
        return
      }
      wx.cloud.callContainer({
        config: { env: config.cloudEnv },
        path,
        method,
        header: Object.assign({}, header, { 'X-WX-SERVICE': config.cloudService }),
        data: payload,
        // 微信云托管 callContainer 超时上限为 15 秒，超过会被忽略/报错
        timeout: Math.min(config.requestTimeout, 15000),
        success: res => onSuccess(res.statusCode, res.data),
        fail: err => reject(networkError(err))
      })
    } else {
      wx.request({
        url: config.baseUrl + path,
        method,
        data: payload,
        header,
        timeout: config.requestTimeout,
        success: res => onSuccess(res.statusCode, res.data),
        fail: err => reject(networkError(err))
      })
    }
  })
}

function login() {
  if (loginPromise) return loginPromise
  loginPromise = new Promise((resolve, reject) => {
    wx.login({
      success: res => {
        if (!res.code) {
          reject(new Error('微信登录失败，请重试'))
          return
        }
        rawRequest({ url: '/user/login', method: 'POST', data: { providerId: 1, tempCredential: res.code } })
          .then(body => {
            if (body.code === 1 && body.data && body.data.token) {
              setAuth(body.data)
              resolve(body.data.token)
            } else {
              const e = new Error(body.msg || '登录失败')
              e.code = body.code
              e.data = body.data
              reject(e)
            }
          })
          .catch(reject)
      },
      fail: () => reject(new Error('微信登录失败，请重试'))
    })
  })
  const p = loginPromise
  p.then(() => { if (loginPromise === p) loginPromise = null }, () => { if (loginPromise === p) loginPromise = null })
  return p
}

function ensureToken(auth) {
  if (!auth) return Promise.resolve('')
  const t = getToken()
  if (t) return Promise.resolve(t)
  return login()
}

/**
 * 发起业务请求：自动附带令牌，返回 Result.data；登录态失效时自动重新登录并重试一次。
 */
function request(opts) {
  const auth = opts.auth !== false
  const retry = opts.retry !== false
  return ensureToken(auth)
    .then(token => rawRequest({ url: opts.url, method: opts.method || 'GET', data: opts.data, token }))
    .then(body => {
      if (body.code === 1) return body.data
      if (auth && retry && (body.code === 5001 || body.code === 5002)) {
        clearAuth()
        return login().then(() => request(Object.assign({}, opts, { retry: false })))
      }
      const err = new Error(body.msg || '请求失败')
      err.code = body.code
      err.data = body.data
      throw err
    })
}

function readBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'base64',
      success: r => resolve(r.data),
      fail: () => reject(new Error('照片读取失败，请重新选择'))
    })
  })
}

/**
 * multipart 上传文件：用于云托管模式下通过公网域名调用后端的 /clothing/photo/upload。
 */
function upload(opts) {
  const auth = opts.auth !== false
  const retry = opts.retry !== false
  const send = token => new Promise((resolve, reject) => {
    const header = {}
    if (token) header.Authorization = 'Bearer ' + token
    wx.uploadFile({
      url: opts.url,
      filePath: opts.filePath,
      name: opts.name || 'file',
      formData: opts.formData || {},
      header,
      timeout: opts.timeout || config.requestTimeout,
      success: res => {
        let body = res.data
        if (typeof body === 'string') {
          try { body = JSON.parse(body) } catch (e) { /* 非 JSON 响应 */ }
        }
        if (res.statusCode >= 200 && res.statusCode < 300 && body && typeof body === 'object' && body.code !== undefined) {
          resolve(body)
        } else {
          const err = new Error((body && body.msg) || ('上传失败（' + res.statusCode + '）'))
          err.code = body && body.code
          err.statusCode = res.statusCode
          err.data = body && body.data
          reject(err)
        }
      },
      fail: err => reject(networkError(err))
    })
  })
  return ensureToken(auth)
    .then(send)
    .then(body => {
      if (body.code === 1) return body.data
      if (auth && retry && (body.code === 5001 || body.code === 5002)) {
        clearAuth()
        return login().then(() => upload(Object.assign({}, opts, { retry: false })))
      }
      const err = new Error(body.msg || '上传失败')
      err.code = body.code
      err.data = body.data
      throw err
    })
}

module.exports = {
  request,
  upload,
  login,
  clearAuth,
  getToken,
  getUserId,
  setAuth,
  readBase64,
  parseTime,
  buildQuery
}
