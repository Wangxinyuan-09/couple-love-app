// pages/chat/chat.js
const app = getApp()
const util = require('../../utils/util.js')
const { SUBSCRIBE_TEMPLATE_IDS } = require('../../utils/constants.js')

Page({
  data: {
    messages: [],
    inputText: '',
    myOpenid: '',
    userInfo: {},
    partnerInfo: {},
    scrollToId: '',
    subscribed: false
  },

  _pollTimer: null,

  onLoad(options) {
    this.setData({
      myOpenid: app.globalData.openid || '',
      userInfo: app.globalData.userInfo || {},
      partnerInfo: app.globalData.partnerInfo || {}
    })

    if (options && options.presetMsg) {
      this.setData({ inputText: decodeURIComponent(options.presetMsg) })
    }

    this.loadMessages()
  },

  subscribeNotify() {
    const tmplId = SUBSCRIBE_TEMPLATE_IDS.chatNotify
    if (!tmplId || tmplId === 'YOUR_TEMPLATE_ID_HERE') {
      wx.showModal({ title: '提示', content: '请先配置订阅消息模板ID', showCancel: false })
      return
    }
    wx.requestSubscribeMessage({
      tmplIds: [tmplId],
      success: (res) => {
        if (res[tmplId] === 'accept') {
          this.setData({ subscribed: true })
          wx.showToast({ title: '已开启提醒', icon: 'success' })
        }
      }
    })
  },

  onShow() {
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

  // 格式化时间（WXML 直接调用）
  formatTime(date) {
    return util.formatDateTime(date)
  },

  loadMessages() {
    const that = this
    wx.cloud.callFunction({
      name: 'chat',
      data: { action: 'list', limit: 50 },
      success: function(res) {
        if (res.result && res.result.code === 0) {
          var rawList = res.result.data || []
          var newMsgs = []
          for (var i = 0; i < rawList.length; i++) {
            var msg = rawList[i]
            var timeStr = ''
            try {
              timeStr = that.formatTime(msg.createTime)
            } catch (e) {
              timeStr = ''
            }
            msg.displayTime = timeStr
            newMsgs.push(msg)
          }
          var oldLen = that.data.messages.length
          that.setData({ messages: newMsgs })
          if (newMsgs.length !== oldLen) {
            that.scrollToBottom()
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
        if (res.result && res.result.code === 0) {
          this.setData({ inputText: '' })
          this.loadMessages()
        }
      },
      fail: (err) => {
        console.error('发送失败', err)
        wx.showToast({ title: '发送失败', icon: 'error' })
      }
    })
  },

  scrollToBottom() {
    setTimeout(() => {
      this.setData({ scrollToId: 'msg-bottom' })
    }, 100)
  }
})