const { request, upload, readBase64 } = require('./request')
const config = require('./config')
const fmt = require('./format')

// ==================== 用户 ====================
const user = {
  login: code => request({ auth: false, url: '/user/login', method: 'POST', data: { providerId: 1, tempCredential: code } }),
  logout: () => request({ url: '/user/logout', method: 'POST', data: {} }),
  session: () => request({ url: '/user/session' }),
  home: () => request({ url: '/user/home' }),
  profile: () => request({ url: '/user/profile' }),
  updateProfile: data => request({ url: '/user/profile/update', method: 'POST', data }),
  preference: () => request({ url: '/user/preference' }),
  updatePreference: data => request({ url: '/user/preference/update', method: 'POST', data }),
  resetPreference: () => request({ url: '/user/preference/reset', method: 'POST', data: { confirmed: true } }),
  searchCity: keyword => request({ url: '/user/city/search', data: { keyword } }),
  resolveCity: (latitude, longitude) => request({ url: '/user/city/resolve', method: 'POST', data: { latitude, longitude } })
}

// ==================== 衣物 ====================
const clothing = {
  uploadPhoto: (filePath, purpose) => {
    if (config.mode === 'cloud') {
      const base = String(config.publicBaseUrl || '').replace(/\/+$/, '')
      if (!base) {
        return Promise.reject(new Error('云托管模式需在 utils/config.js 配置 publicBaseUrl（云托管公网域名或自定义域名），用于上传照片'))
      }
      return upload({
        url: base + '/clothing/photo/upload',
        filePath,
        name: 'file',
        formData: { purpose, fileName: fmt.guessFileName(filePath, '') },
        timeout: 60000
      })
    }
    return readBase64(filePath).then(base64 => request({
      url: '/clothing/photo/upload',
      method: 'POST',
      data: { purpose, fileName: fmt.guessFileName(filePath, base64), contentBase64: base64 }
    }))
  },
  recognize: photoId => request({ url: '/clothing/recognize', method: 'POST', data: { photoId } }),
  list: filters => request({ url: '/clothing/list', data: filters || {} }),
  detail: itemId => request({ url: '/clothing/detail', data: { itemId } }),
  add: data => request({ url: '/clothing/add', method: 'POST', data }),
  update: data => request({ url: '/clothing/update', method: 'POST', data }),
  remove: itemId => request({ url: '/clothing/delete', method: 'POST', data: { itemId } }),
  undoDelete: itemId => request({ url: '/clothing/undo-delete', method: 'POST', data: { itemId } }),
  batchDelete: itemIds => request({ url: '/clothing/batch-delete', method: 'POST', data: { itemIds } }),
  batchUndo: itemIds => request({ url: '/clothing/batch-undo', method: 'POST', data: { itemIds } }),
  stats: () => request({ url: '/clothing/stats' }),
  tags: dimension => request({ url: '/clothing/tags', data: dimension ? { dimension } : {} }),
  deletePreview: itemIds => request({ url: '/clothing/delete-preview', data: { itemIds } }),
  photoAccess: (photoId, purpose) => request({ url: '/photo/access', method: 'POST', data: { photoId, purpose } })
}

// ==================== 推荐 ====================
const recommend = {
  weather: (cityId, refresh) => request({ url: '/recommendations/weather', data: { cityId, refresh: refresh ? true : undefined } }),
  generate: data => request({ url: '/recommendations', method: 'POST', data }),
  current: (action, recommendationId) => request({
    url: '/recommendations/current', method: 'POST',
    data: { action: action || 'READ', recommendationId }
  }),
  next: data => request({ url: '/recommendations/next', method: 'POST', data }),
  replace: data => request({ url: '/recommendations/replace', method: 'POST', data }),
  reject: data => request({ url: '/recommendations/reject', method: 'POST', data }),
  revokeReject: data => request({ url: '/recommendations/reject/revoke', method: 'POST', data }),
  exclude: data => request({ url: '/recommendations/exclude', method: 'POST', data }),
  revokeExclude: data => request({ url: '/recommendations/exclude/revoke', method: 'POST', data }),
  adopt: data => request({ url: '/recommendations/adopt', method: 'POST', data }),
  stats: query => request({ url: '/recommendations/stats', data: query }),
  itemReference: itemId => request({ url: '/recommend/item-reference', data: { itemId } }),
  items: recommendationId => request({ url: '/recommend/items', data: { recommendationId } })
}

// ==================== 模拟试穿 ====================
const tryon = {
  getProfile: () => request({ url: '/tryon/profile' }),
  createProfile: photoId => request({ url: '/tryon/profile/create', method: 'POST', data: { photoId } }),
  updateProfile: (photoId, version) => request({ url: '/tryon/profile/update', method: 'POST', data: { photoId, version } }),
  deleteProfile: version => request({ url: '/tryon/profile/delete', method: 'POST', data: { version } }),
  create: data => request({ url: '/tryon/create', method: 'POST', data }),
  query: recordId => request({ url: '/tryon/query', data: { recordId } }),
  history: cursor => request({ url: '/tryon/history', data: { cursor: cursor || 0 } }),
  historyDetail: recordId => request({ url: '/tryon/history/detail', data: { recordId } }),
  deleteHistory: recordId => request({ url: '/tryon/history/delete', method: 'POST', data: { recordId } }),
  outfitList: () => request({ url: '/outfit/list' }),
  outfitCreate: data => request({ url: '/outfit/create', method: 'POST', data }),
  outfitDetail: outfitId => request({ url: '/outfit/detail', data: { outfitId } }),
  outfitUpdate: data => request({ url: '/outfit/update', method: 'POST', data }),
  outfitDelete: outfitId => request({ url: '/outfit/delete', method: 'POST', data: { outfitId } }),
  outfitFromRecommendation: data => request({ url: '/outfit/from-recommendation', method: 'POST', data })
}

module.exports = { user, clothing, recommend, tryon }
