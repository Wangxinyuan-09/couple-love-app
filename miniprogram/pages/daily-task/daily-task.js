// pages/daily-task/daily-task.js
const app = getApp()
const { DAILY_TASK_POOL, LOVE_QUOTES, CHALLENGE_7DAY } = require('../../utils/constants.js')
const util = require('../../utils/util.js')

Page({
  data: {
    todayQuote: '',
    todayTask: '',
    todayDate: '',
    myDone: false,
    partnerDone: false,
    historyTasks: [],
    // 情侣挑战
    challengePacks: CHALLENGE_7DAY,
    activeChallenge: null,
    challengeCurrentDay: 1,
    challengeDayDone: false,
    challengeProgress: 0,
    challengeCompleted: false
  },

  onShow() {
    const today = util.getTodayStr()
    const taskIndex = this.getDailyIndex(today, DAILY_TASK_POOL.length)
    const quoteIndex = this.getDailyIndex(today, LOVE_QUOTES.length)

    this.setData({
      todayDate: today,
      todayTask: DAILY_TASK_POOL[taskIndex],
      todayQuote: LOVE_QUOTES[quoteIndex]
    })

    this.loadTaskStatus()
    this.loadHistory()
    this.loadChallengeStatus()
  },

  // 根据日期字符串生成固定索引（同一天同一个任务）
  getDailyIndex(dateStr, max) {
    const parts = dateStr.split('-')
    const sum = parseInt(parts[0]) + parseInt(parts[1]) + parseInt(parts[2])
    return sum % max
  },

  // 加载今日任务完成状态
  loadTaskStatus() {
    const coupleId = app.globalData.coupleId
    if (!coupleId) return
    const today = this.data.todayDate
    const db = wx.cloud.database()

    db.collection('daily_tasks').where({ coupleId, date: today }).get({
      success: (res) => {
        if (res.data.length > 0) {
          const task = res.data[0]
          this.setData({
            myDone: task.user1Done,
            partnerDone: task.user2Done
          })
        }
      }
    })
  },

  // 标记我完成了
  markMyDone() {
    if (this.data.myDone) return

    const coupleId = app.globalData.coupleId
    const openid = app.globalData.openid
    const coupleInfo = app.globalData.coupleInfo
    const today = this.data.todayDate
    const isUser1 = openid === coupleInfo.user1_openid

    wx.cloud.callFunction({
      name: 'dailyTask',
      data: {
        action: 'complete',
        date: today,
        isUser1
      },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          this.setData({ myDone: true })
          wx.showToast({ title: '✅ 已完成！', icon: 'success' })
          if (this.data.myDone && this.data.partnerDone) {
            wx.showToast({ title: '🎉 任务完成！', icon: 'success' })
          }
        }
      }
    })
  },

  // 发情话到聊天
  sendToChat() {
    const quote = this.data.todayQuote
    wx.navigateTo({
      url: '/pages/chat/chat?presetMsg=' + encodeURIComponent(quote)
    })
  },

  // 加载历史任务
  loadHistory() {
    const coupleId = app.globalData.coupleId
    if (!coupleId) return
    const db = wx.cloud.database()

    db.collection('daily_tasks').where({ coupleId })
      .orderBy('date', 'desc').limit(30).get({
        success: (res) => {
          this.setData({ historyTasks: res.data })
        }
      })
  },

  // ===== 情侣挑战 =====
  loadChallengeStatus() {
    const coupleId = app.globalData.coupleId
    if (!coupleId) return
    const db = wx.cloud.database()

    db.collection('challenge_records').where({
      coupleId, completed: false
    }).limit(1).get({
      success: (res) => {
        if (res.data.length > 0) {
          const record = res.data[0]
          const pack = CHALLENGE_7DAY.find(p => p.id === record.challengeId)
          if (pack) {
            const startDate = new Date(record.startDate)
            const now = new Date()
            const daysDiff = Math.floor((now - startDate) / (1000 * 60 * 60 * 24))
            const currentDay = Math.min(daysDiff + 1, 7)
            const completedDays = record.completedDays || 0
            const dayDone = completedDays >= currentDay
            const completed = completedDays >= 7

            this.setData({
              activeChallenge: pack,
              challengeCurrentDay: currentDay,
              challengeDayDone: dayDone,
              challengeProgress: (completedDays / 7) * 100,
              challengeCompleted: completed
            })
          }
        }
      }
    })
  },

  startChallenge(e) {
    const challengeId = e.currentTarget.dataset.id
    const coupleId = app.globalData.coupleId
    if (!coupleId) return

    wx.showModal({
      title: '开始挑战',
      content: '确定要开始这个7天挑战吗？',
      success: (res) => {
        if (res.confirm) {
          const db = wx.cloud.database()
          db.collection('challenge_records').add({
            data: {
              coupleId,
              challengeId,
              startDate: util.getTodayStr(),
              completedDays: 0,
              completed: false,
              createTime: db.serverDate()
            },
            success: () => {
              const pack = CHALLENGE_7DAY.find(p => p.id === challengeId)
              this.setData({
                activeChallenge: pack,
                challengeCurrentDay: 1,
                challengeDayDone: false,
                challengeProgress: 0,
                challengeCompleted: false
              })
              wx.showToast({ title: '挑战开始！加油！', icon: 'none' })
            }
          })
        }
      }
    })
  },

  completeChallengeDay() {
    const coupleId = app.globalData.coupleId
    if (!coupleId) return
    const db = wx.cloud.database()

    db.collection('challenge_records').where({
      coupleId, completed: false
    }).limit(1).get({
      success: (res) => {
        if (res.data.length > 0) {
          const record = res.data[0]
          const newCompletedDays = (record.completedDays || 0) + 1
          const isCompleted = newCompletedDays >= 7

          db.collection('challenge_records').doc(record._id).update({
            data: {
              completedDays: newCompletedDays,
              completed: isCompleted
            },
            success: () => {
              this.setData({
                challengeDayDone: true,
                challengeProgress: (newCompletedDays / 7) * 100,
                challengeCompleted: isCompleted
              })
              if (isCompleted) {
                wx.showToast({ title: '🎉 7天挑战完成！', icon: 'none', duration: 2000 })
              } else {
                wx.showToast({ title: '✅ 今日挑战完成！', icon: 'none' })
              }
            }
          })
        }
      }
    })
  },

  abandonChallenge() {
    wx.showModal({
      title: '放弃挑战',
      content: '确定要放弃当前挑战吗？',
      confirmColor: '#FF6B6B',
      success: (res) => {
        if (res.confirm) {
          const coupleId = app.globalData.coupleId
          const db = wx.cloud.database()

          db.collection('challenge_records').where({
            coupleId, completed: false
          }).limit(1).get({
            success: (res2) => {
              if (res2.data.length > 0) {
                db.collection('challenge_records').doc(res2.data[0]._id).update({
                  data: { completed: true }
                })
              }
              this.setData({
                activeChallenge: null,
                challengeCurrentDay: 1,
                challengeDayDone: false,
                challengeProgress: 0,
                challengeCompleted: false
              })
            }
          })
        }
      }
    })
  }
})