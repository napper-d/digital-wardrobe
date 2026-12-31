const api = require('../../../utils/api')
const fmt = require('../../../utils/format')
const config = require('../../../utils/config')
const shared = require('../shared')

// 未结束的试穿任务编号：离开页面后重新进入时继续查询原任务，不重复提交
const PENDING_KEY = 'tryonPendingRecordId'

function app() { return getApp() }

Page({
  ...shared,
  data: {
    busy: false,
    profilePhoto: '',
    profileReady: false,
    choice: { name: '自由搭配', items: [] },
    result: null,
    figure: '',
    statusText: ''
  },

  onShow() {
    this.loadProfile()
    this.loadChoice()
    this.resumePending()
  },

  onHide() {
    this.stopPoll()
  },

  onUnload() {
    this.stopPoll()
  },

  stopPoll() {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
  },

  savePending(recordId) {
    this.pendingId = recordId
    try { wx.setStorageSync(PENDING_KEY, recordId) } catch (e) {}
  },

  clearPending() {
    this.pendingId = 0
    try { wx.removeStorageSync(PENDING_KEY) } catch (e) {}
  },

  // 重新进入页面时，若上次试穿任务尚未结束，继续查询原任务（只查本地状态，不重复提交）
  resumePending() {
    if (this.data.busy || this.pollTimer) return
    let pending = this.pendingId
    if (!pending) {
      try { pending = Number(wx.getStorageSync(PENDING_KEY) || 0) } catch (e) { pending = 0 }
    }
    if (!pending) return
    this.pendingId = pending
    this.recordId = pending
    this.setData({ busy: true, result: null, statusText: '正在确认试穿任务…' })
    this.poll(0)
  },

  close() {
    const d = this.data.dialog
    if (d && d.action === 'retrySave') this.clearPending()
    this.setData({ dialog: null })
  },

  loadProfile() {
    return api.tryon.getProfile().then(profile => {
      if (!profile) {
        this.profile = null
        this.setData({ profileReady: false, profilePhoto: '' })
        return
      }
      this.profile = profile
      return api.clothing.photoAccess(profile.photoId, '人体照片').then(res => {
        this.setData({ profileReady: true, profilePhoto: res.url || '' })
      }).catch(() => this.setData({ profileReady: true, profilePhoto: '' }))
    }).catch(() => this.setData({ profileReady: false, profilePhoto: '' }))
  },

  loadChoice() {
    const g = app().globalData
    if (g.tryonChoice) {
      this.applyChoice(g.tryonChoice)
      return
    }
    api.recommend.current('READ').then(res => {
      const rec = res && res.current
      if (rec && rec.items && rec.items.length) {
        const choice = {
          name: '今日推荐',
          items: rec.items.map(it => ({
            itemId: it.itemId, name: it.itemLabel, category: it.category, image: it.thumbnailUrl || ''
          }))
        }
        g.tryonChoice = choice
        this.applyChoice(choice)
        return
      }
      return api.tryon.outfitList().then(list => {
        const first = (list.items || [])[0]
        if (!first) {
          this.applyChoice({ name: '自由搭配', items: [] })
          return
        }
        return api.clothing.list({ page: 1, size: 50 }).then(cl => {
          const map = {}
          ;(cl.items || []).forEach(it => {
            map[it.itemId] = { itemId: it.itemId, name: it.subcategory || it.category, category: it.category, image: it.thumbnailUrl || it.photoUrl || '' }
          })
          const choice = {
            outfitId: first.outfitId,
            name: first.name,
            items: (first.itemIds || []).map(id => map[id]).filter(Boolean)
          }
          g.tryonChoice = choice
          this.applyChoice(choice)
        })
      })
    }).catch(() => this.applyChoice({ name: '自由搭配', items: [] }))
  },

  applyChoice(choice) {
    const items = (choice.items || []).map(it => ({
      id: it.itemId || it.id,
      slot: it.category || it.slot || '',
      name: it.name,
      image: it.image || ''
    }))
    const vm = { outfitId: choice.outfitId, name: choice.name || '自由搭配', items, itemIds: items.map(i => i.id) }
    this.choice = vm
    const result = this.data.result
    const figure = (result && result.imageUrl) || this.data.profilePhoto || (items[0] && items[0].image) || ''
    this.setData({
      choice: { name: vm.name, items },
      figure
    })
  },

  change() {
    wx.navigateTo({ url: '/pages/tryon/edit/edit?mode=pick' })
  },

  goProfile() {
    wx.navigateTo({ url: '/pages/tryon/profile/profile' })
  },

  start() {
    if (this.data.busy) return
    if (!this.profile) {
      return this.ask('请先建立人体档案', '选择正面全身照并保存，再回来试穿。', '去建档', 'goProfile', '取消')
    }
    const choice = this.choice || { items: [] }
    if (!choice.items || !choice.items.length) {
      return this.ask('还没有选择单品', '请先更换单品，选择连体装，或上装（或外套）搭配裤装/裙装。', '去选择', 'change', '取消')
    }
    this.ask('确认本次试穿', '正式服务需要将人体照和所选衣物图交给虚拟试穿服务生成效果图。同意后将上传照片并开始生成。', '同意并试穿', 'submit', '取消')
  },

  submit() {
    if (this.data.busy) return
    if (!this.profile) return this.start()
    const choice = this.choice || { items: [] }
    const payload = {
      profileVersion: this.profile.version,
      name: choice.name || '自由搭配',
      consent: true,
      requestId: fmt.uuid()
    }
    if (choice.outfitId) payload.outfitId = choice.outfitId
    else payload.itemIds = (choice.items || []).map(i => i.id)
    this.setData({ busy: true, result: null, statusText: '正在提交试穿任务…' })
    api.tryon.create(payload).then(task => {
      if (!task || !task.recordId) {
        this.setData({ busy: false, statusText: '' })
        return this.ask('试穿未完成', '服务未返回任务编号，请稍后重试。', '重新试穿', 'start', '稍后再试')
      }
      this.recordId = task.recordId
      this.savePending(task.recordId)
      this.handleStatus(task.status, null, 0)
    }).catch(err => {
      this.setData({ busy: false, statusText: '' })
      this.ask('试穿未完成', fmt.errorText(err) + ' 所选衣物已保留，可重新提交。', '重新试穿', 'start', '稍后再试')
    })
  },

  handleStatus(status, res, count) {
    if (status === '已成功') {
      this.stopPoll()
      this.clearPending()
      const result = {
        recordId: this.recordId,
        imageUrl: (res && res.resultUrl) || '',
        time: fmt.fmtDateTime((res && res.completedAt) || new Date().toISOString())
      }
      this.setData({ busy: false, result, figure: result.imageUrl || this.data.figure, statusText: '' })
      this.toast('试穿完成')
      return
    }
    if (status === '已失败' || status === '结果拒绝') {
      this.stopPoll()
      this.clearPending()
      this.setData({ busy: false, statusText: '' })
      if (status === '已失败') {
        this.ask('试穿未完成', '已确认生成服务失败，未写入历史。所选衣物已保留，可重新提交。', '重新试穿', 'start', '稍后再试')
      } else {
        this.ask('试穿结果未通过检查', '生成的结果图不符合要求，未保存到试穿历史。所选衣物已保留，可重新提交。', '重新试穿', 'start', '稍后再试')
      }
      return
    }
    // 生成中 / 状态待确认 / 待保存：继续轮询原任务，不重复提交
    if (count >= config.tryOnPollMax) {
      this.stopPoll()
      this.clearPending()
      this.setData({ busy: false, statusText: '' })
      this.ask('试穿仍在生成中', '任务尚未结束，若稍后生成成功会出现在试穿历史中；请勿重复提交。', '知道了')
      return
    }
    this.setData({
      statusText: status === '待保存' ? '结果图保存中…' : (status === '状态待确认' ? '生成服务状态确认中…' : '正在生成试穿效果图…')
    })
    this.pollTimer = setTimeout(() => this.poll(count), config.tryOnPollIntervalMs)
  },

  poll(count) {
    if (!this.recordId) return
    api.tryon.query(this.recordId).then(res => {
      this.handleStatus(res.status, res, count + 1)
    }).catch(err => {
      if (err && err.code === 4402) {
        this.handleStatus('状态待确认', null, count + 1)
        return
      }
      if (err && err.code === 4403) {
        // 结果已生成但暂存失败：只重试保存原结果（再次查询同一记录），不重新生成
        this.stopPoll()
        this.setData({ busy: false, statusText: '' })
        this.ask('结果图保存失败', '试穿效果图已生成，但暂存失败。可重试保存原结果，无需重新生成。', '重试保存', 'retrySave', '稍后再试')
        return
      }
      this.stopPoll()
      this.clearPending()
      this.setData({ busy: false, statusText: '' })
      this.ask('试穿未完成', fmt.errorText(err), '重新试穿', 'start', '稍后再试')
    })
  },

  retrySave() {
    if (!this.recordId || this.data.busy) return
    this.setData({ busy: true, statusText: '正在保存结果图…' })
    this.poll(0)
  }
})
