// pages/dailycheck/dailycheck.js
const app = getApp()
const { CHECKIN_TIPS } = require('../../utils/constants.js')
const util = require('../../utils/util.js')

Page({
  data: {
    myChecked: false,
    partnerChecked: false,
    consecutiveDays: 0,
    myTotal: 0,
    partnerTotal: 0,
    recentChecks: [],
    myOpenid: '',
    userInfo: {},
    partnerInfo: {},
    tipText: ''
  },

  onLoad() {
    this.setData({
      myOpenid: app.globalData.openid || '',
      userInfo: app.globalData.userInfo || {},
      partnerInfo: app.globalData.partnerInfo || {}
    })
  },

  onShow() {
    this.loadStatus()
    this.loadStats()
    this.loadRecentChecks()
  },

  // 加载今日打卡状态
  loadStatus() {
    wx.cloud.callFunction({
      name: 'dailycheck',
      data: { action: 'todayStatus' },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({
            myChecked: res.result.data.myChecked,
            partnerChecked: res.result.data.partnerChecked,
            tipText: CHECKIN_TIPS[Math.floor(Math.random() * CHECKIN_TIPS.length)]
          })
        }
      }
    })
  },

  // 加载统计数据
  loadStats() {
    wx.cloud.callFunction({
      name: 'dailycheck',
      data: { action: 'stats' },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({
            consecutiveDays: res.result.data.consecutiveDays,
            myTotal: res.result.data.myTotal,
            partnerTotal: res.result.data.partnerTotal
          })
        }
      }
    })
  },

  // 加载最近打卡记录
  loadRecentChecks() {
    const db = wx.cloud.database()
    const coupleId = app.globalData.coupleInfo?._id
    if (!coupleId) return

    db.collection('daily_checks').where({ coupleId })
      .orderBy('createTime', 'desc').limit(20).get({
        success: (res) => {
          const recentChecks = res.data.map(item => ({
            ...item,
            displayTime: util.formatDateTime(item.createTime)
          }))
          this.setData({ recentChecks })
        }
      })
  },

  // 打卡
  doCheckIn() {
    wx.showLoading({ title: '打卡中...' })
    wx.cloud.callFunction({
      name: 'dailycheck',
      data: { action: 'check' },
      success: (res) => {
        wx.hideLoading()
        if (res.result.code === 0) {
          const tip = CHECKIN_TIPS[Math.floor(Math.random() * CHECKIN_TIPS.length)]
          wx.showModal({
            title: '打卡成功！',
            content: tip,
            showCancel: false,
            confirmText: '开心～',
            confirmColor: '#FFD6E0'
          })
          this.setData({ myChecked: true, tipText: tip })
          this.loadStats()
          this.loadRecentChecks()
        } else {
          wx.showToast({ title: res.result.msg, icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '打卡失败', icon: 'error' })
      }
    })
  }
})