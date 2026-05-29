// pages/chat/chat.js
const app = getApp()
const util = require('../../utils/util.js')

Page({
  data: {
    messages: [],
    inputText: '',
    myOpenid: '',
    userInfo: {},
    partnerInfo: {},
    scrollToId: ''
  },

  _pollTimer: null,

  onLoad(options) {
    this.setData({
      myOpenid: app.globalData.openid || '',
      userInfo: app.globalData.userInfo || {},
      partnerInfo: app.globalData.partnerInfo || {}
    })

    // 处理从其他页面传入的预设消息
    if (options && options.presetMsg) {
      this.setData({ inputText: decodeURIComponent(options.presetMsg) })
    }

    this.loadMessages()
  },

  onShow() {
    // 每次页面显示时刷新消息和伴侣信息（头像链接已由app全局转换为临时URL）
    this.loadMessages()
    app.refreshCoupleData().then(() => {
      this.setData({
        myOpenid: app.globalData.openid || '',
        userInfo: app.globalData.userInfo || {},
        partnerInfo: app.globalData.partnerInfo || {}
      })
    })
    this.startPolling()
  },

  onHide() {
    this.stopPolling()
  },

  onUnload() {
    this.stopPolling()
  },

  startPolling() {
    this.stopPolling()
    this._pollTimer = setInterval(() => {
      this.loadMessages()
    }, 5000)
  },

  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer)
      this._pollTimer = null
    }
  },

  onShareAppMessage() {
    return null
  },

  formatTime(dateStr) {
    return util.formatTime(dateStr)
  },

  loadMessages() {
    wx.cloud.callFunction({
      name: 'chat',
      data: { action: 'list', limit: 50 },
      success: (res) => {
        if (res.result.code === 0) {
          const newMsgs = res.result.data
          const oldLen = this.data.messages.length
          this.setData({ messages: newMsgs })
          // 只在消息数量变化时滚动到底部
          if (newMsgs.length !== oldLen) {
            this.scrollToBottom()
          }
        }
      }
    })
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value })
  },

  sendMessage() {
    const content = this.data.inputText.trim()
    if (!content) return

    wx.cloud.callFunction({
      name: 'chat',
      data: { action: 'send', content },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({ inputText: '' })
          this.loadMessages()
        }
      }
    })
  },

  scrollToBottom() {
    setTimeout(() => {
      this.setData({ scrollToId: 'msg-bottom' })
    }, 100)
  }
})