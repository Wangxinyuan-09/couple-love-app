// pages/records/records.js
const app = getApp()
const util = require('../../utils/util.js')

Page({
  data: {
    lastCheckin: '',
    lastDiary: '',
    lastAccount: ''
  },

  onShow() {
    this.loadPreviews()
  },

  loadPreviews() {
    const coupleId = app.globalData.coupleInfo?._id
    if (!coupleId) return
    const db = wx.cloud.database()

    // 最近打卡
    db.collection('daily_checks').where({ coupleId })
      .orderBy('createTime', 'desc').limit(1).get({
        success: (res) => {
          if (res.data.length > 0) {
            const item = res.data[0]
            const timeStr = util.formatSmartTime(item.createTime)
            this.setData({ lastCheckin: item.checkDate + ' ' + timeStr + ' 已打卡' })
          }
        }
      })

    // 最近日记
    db.collection('diaries').where({ coupleId })
      .orderBy('createTime', 'desc').limit(1).get({
        success: (res) => {
          if (res.data.length > 0) {
            const content = res.data[0].content.length > 20
              ? res.data[0].content.substring(0, 20) + '...'
              : res.data[0].content
            this.setData({ lastDiary: content })
          }
        }
      })

    // 最近记账
    db.collection('accounting_records').where({ coupleId })
      .orderBy('createTime', 'desc').limit(1).get({
        success: (res) => {
          if (res.data.length > 0) {
            this.setData({ lastAccount: '¥' + res.data[0].amount })
          }
        }
      })
  },

  goDiary() { wx.navigateTo({ url: '/pages/diary/diary' }) },
  goDailycheck() { wx.navigateTo({ url: '/pages/dailycheck/dailycheck' }) },
  goAccounting() { wx.navigateTo({ url: '/pages/accounting/accounting' }) }
})