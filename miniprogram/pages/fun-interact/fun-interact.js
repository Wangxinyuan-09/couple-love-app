// pages/fun-interact/fun-interact.js
const { GIFT_CATALOG, STICKER_CATALOG, DOODLE_THEMES, TREE_LEVELS } = require('../../utils/constants.js')
const { callFunction } = require('../../utils/cloud.js')
const { getTodayStr, formatDateTime, formatSmartTime } = require('../../utils/util.js')

const app = getApp()

Page({
  data: {
    activeTab: 'gifts',
    myOpenid: '',
    // 礼物
    gifts: GIFT_CATALOG,
    giftsMap: {},
    giftHistory: [],
    // 贴纸
    stickers: [],
    // 甜蜜时刻
    momentText: '',
    moments: [],
    // 涂鸦
    doodleTheme: '',
    doodleColors: ['#FF69B4', '#FF1493', '#FFB6C1', '#4A3040', '#FFD700', '#52C41A'],
    doodleColor: '#FF69B4',
    partnerDoodles: [],
    canvasCtx: null,
    isDrawing: false,
    // 爱心树
    growthPoints: 0,
    treeLevel: 0,
    treeLevelName: '种子',
    treeProgress: 0,
    nextLevelPoints: 0,
    growthLog: []
  },

  onLoad() {
    const giftsMap = {}
    GIFT_CATALOG.forEach(g => { giftsMap[g.type] = g })
    this.setData({ giftsMap })

    const dateIdx = new Date().getDate() % DOODLE_THEMES.length
    this.setData({ doodleTheme: DOODLE_THEMES[dateIdx] })
  },

  onShow() {
    this.loadUserData()
    this.loadGiftHistory()
    this.loadStickers()
    this.loadMoments()
    this.loadPartnerDoodles()
    this.loadTreeStatus()
  },

  loadUserData() {
    const openid = wx.getStorageSync('openid') || ''
    this.setData({ myOpenid: openid })
  },

  // Tab切换
  switchTab(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab })
    if (e.currentTarget.dataset.tab === 'doodle') {
      this.initCanvas()
    }
  },

  // ===== 礼物功能 =====
  async sendGift(e) {
    const { type, name } = e.currentTarget.dataset
    wx.showLoading({ title: '发送中...' })
    try {
      await callFunction('funInteract', { action: 'sendGift', giftType: type })
      wx.hideLoading()
      wx.showToast({ title: `送出了${name}～`, icon: 'none' })
      this.loadGiftHistory()
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '发送失败', icon: 'error' })
    }
  },

  async loadGiftHistory() {
    try {
      const data = await callFunction('funInteract', { action: 'getGiftHistory' })
      // callFunction 已解包到 data 层，data = { list: [...] }
      const list = (data && data.list) || []
      const giftHistory = list.map(item => ({
        ...item,
        displayTime: formatSmartTime(item.createTime)
      }))
      this.setData({ giftHistory })
    } catch {}
  },

  // ===== 贴纸 =====
  async loadStickers() {
    const stickers = STICKER_CATALOG.map(s => ({ ...s, earned: false }))
    try {
      const data = await callFunction('funInteract', { action: 'getStickers' })
      // callFunction 已解包，data = { earned: [...] }
      if (data && data.earned) {
        const earnedSet = new Set(data.earned)
        stickers.forEach(s => { s.earned = earnedSet.has(s.type) })
      }
    } catch {}
    this.setData({ stickers })
  },

  // ===== 甜蜜时刻 =====
  onMomentInput(e) {
    this.setData({ momentText: e.detail.value })
  },

  async addMoment() {
    if (!this.data.momentText.trim()) {
      wx.showToast({ title: '请输入甜蜜时刻', icon: 'none' })
      return
    }
    wx.showLoading({ title: '保存中...' })
    try {
      await callFunction('funInteract', {
        action: 'addMoment',
        content: this.data.momentText.trim()
      })
      wx.hideLoading()
      this.setData({ momentText: '' })
      wx.showToast({ title: '已记录甜蜜时刻～', icon: 'none' })
      this.loadMoments()
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'error' })
    }
  },

  async loadMoments() {
    try {
      const data = await callFunction('funInteract', { action: 'getMoments' })
      const list = (data && data.list) || []
      const moments = list.map(item => ({
        ...item,
        displayTime: formatSmartTime(item.createTime)
      }))
      this.setData({ moments })
    } catch {}
  },

  // ===== 涂鸦板 =====
  initCanvas() {
    const query = this.createSelectorQuery()
    query.select('#doodleCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0]) return
        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        const dpr = wx.getWindowInfo().pixelRatio
        canvas.width = res[0].width * dpr
        canvas.height = res[0].height * dpr
        ctx.scale(dpr, dpr)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.lineWidth = 3
        this.canvasCtx = ctx
        this.canvasNode = canvas
      })
  },

  onTouchStart(e) {
    this.setData({ isDrawing: true })
    if (this.canvasCtx) {
      const pos = e.touches[0]
      this.canvasCtx.strokeStyle = this.data.doodleColor
      this.canvasCtx.beginPath()
      this.canvasCtx.moveTo(pos.x, pos.y)
    }
  },

  onTouchMove(e) {
    if (!this.data.isDrawing || !this.canvasCtx) return
    const pos = e.touches[0]
    this.canvasCtx.lineTo(pos.x, pos.y)
    this.canvasCtx.stroke()
  },

  onTouchEnd() {
    this.setData({ isDrawing: false })
  },

  setDoodleColor(e) {
    this.setData({ doodleColor: e.currentTarget.dataset.color })
  },

  clearDoodle() {
    if (this.canvasCtx && this.canvasNode) {
      const w = this.canvasNode.width
      const h = this.canvasNode.height
      this.canvasCtx.clearRect(0, 0, w, h)
    }
  },

  saveDoodle() {
    if (!this.canvasNode) return
    wx.showLoading({ title: '保存中...' })
    wx.canvasToTempFilePath({
      canvas: this.canvasNode,
      success: (tempRes) => {
        this.uploadDoodle(tempRes.tempFilePath)
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '保存失败', icon: 'error' })
      }
    })
  },

  async uploadDoodle(filePath) {
    try {
      const cloudPath = `doodles/${this.data.myOpenid}_${Date.now()}.png`
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath
      })
      await callFunction('funInteract', {
        action: 'saveDoodle',
        fileID: uploadRes.fileID,
        theme: this.data.doodleTheme
      })
      wx.hideLoading()
      wx.showToast({ title: '涂鸦已保存～', icon: 'none' })
      this.clearDoodle()
      this.loadPartnerDoodles()
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'error' })
    }
  },

  previewDoodle(e) {
    wx.previewImage({
      current: e.currentTarget.dataset.src,
      urls: [e.currentTarget.dataset.src]
    })
  },

  async loadPartnerDoodles() {
    try {
      const data = await callFunction('funInteract', { action: 'getDoodles' })
      this.setData({ partnerDoodles: (data && data.list) || [] })
    } catch {}
  },

  // ===== 爱心树 =====
  async loadTreeStatus() {
    try {
      const data = await callFunction('funInteract', { action: 'getTreeStatus' })
      if (data) {
        const { points, log } = data
        let level = 0
        let levelName = '种子'
        let nextLevel = TREE_LEVELS[1] ? TREE_LEVELS[1].minPoints : 10
        for (let i = TREE_LEVELS.length - 1; i >= 0; i--) {
          if (points >= TREE_LEVELS[i].minPoints) {
            level = TREE_LEVELS[i].level
            levelName = TREE_LEVELS[i].name
            nextLevel = TREE_LEVELS[i + 1] ? TREE_LEVELS[i + 1].minPoints : 0
            break
          }
        }
        const progress = nextLevel > 0
          ? Math.min(100, ((points - TREE_LEVELS[level].minPoints) / (nextLevel - TREE_LEVELS[level].minPoints)) * 100)
          : 100
        this.setData({
          growthPoints: points,
          treeLevel: level,
          treeLevelName: levelName,
          treeProgress: progress,
          nextLevelPoints: nextLevel,
          growthLog: log || []
        })
      }
    } catch {}
  }
})