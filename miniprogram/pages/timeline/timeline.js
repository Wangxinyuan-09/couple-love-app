// pages/timeline/timeline.js
const app = getApp()
const dateUtil = require('../../utils/date.js')

Page({
  data: {
    events: [],
    showForm: false,
    formTitle: '',
    formDate: '',
    formDesc: '',
    loveDays: 0,
    levelInfo: {}
  },

  onShow() {
    this.loadLevel()
    this.loadEvents()
  },

  // 计算情侣等级
  loadLevel() {
    const coupleInfo = app.globalData.coupleInfo || {}
    const startDate = coupleInfo.loveStartDate || coupleInfo.bindDate
    const loveDays = startDate ? dateUtil.calcLoveDays(startDate) : 0

    const levels = [
      { min: 0, max: 30, name: '初恋小猫', icon: '🐱', nextMin: 31 },
      { min: 31, max: 100, name: '甜蜜猫咪', icon: '🐾', nextMin: 101 },
      { min: 101, max: 365, name: '恋爱达人', icon: '🎀', nextMin: 366 },
      { min: 366, max: 730, name: '幸福伴侣', icon: '💕', nextMin: 731 },
      { min: 731, max: 99999, name: '永恒之爱', icon: '👑', nextMin: null }
    ]

    const level = levels.find(l => loveDays >= l.min && loveDays <= l.max) || levels[0]
    const progress = level.nextMin ? Math.floor(((loveDays - level.min) / (level.max - level.min + 1)) * 100) : 100
    const daysLeft = level.nextMin ? level.nextMin - loveDays : 0

    this.setData({
      loveDays,
      levelInfo: { ...level, progress, daysLeft }
    })
  },

  // 加载时间轴事件
  loadEvents() {
    wx.cloud.callFunction({
      name: 'timeline',
      data: { action: 'list' },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          const events = res.result.data.map(e => ({
            ...e,
            daysAgo: dateUtil.daysBetween(e.date, new Date())
          }))
          this.setData({ events })
        }
      }
    })
  },

  showAddForm() {
    this.setData({ showForm: true, formTitle: '', formDate: '', formDesc: '' })
  },

  hideForm() {
    this.setData({ showForm: false })
  },

  onTitleInput(e) { this.setData({ formTitle: e.detail.value }) },
  onFormDateChange(e) { this.setData({ formDate: e.detail.value }) },
  onDescInput(e) { this.setData({ formDesc: e.detail.value }) },

  submitEvent() {
    const { formTitle, formDate, formDesc } = this.data
    if (!formTitle || !formDate) {
      wx.showToast({ title: '名称和日期不能为空', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    wx.cloud.callFunction({
      name: 'timeline',
      data: { action: 'add', title: formTitle, date: formDate, description: formDesc },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '已添加', icon: 'success' })
        this.setData({ showForm: false })
        this.loadEvents()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '添加失败', icon: 'error' })
      }
    })
  },

  deleteEvent(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'timeline',
            data: { action: 'delete', id },
            success: () => {
              wx.showToast({ title: '已删除', icon: 'success' })
              this.loadEvents()
            }
          })
        }
      }
    })
  }
})