// pages/diary/diary.js
const app = getApp()
const util = require('../../utils/util.js')

Page({
  data: {
    diaries: [],
    inputText: '',
    commentText: '',
    myOpenid: '',
    userInfo: {},
    partnerInfo: {}
  },

  onLoad() {
    this.setData({
      myOpenid: app.globalData.openid || '',
      userInfo: app.globalData.userInfo || {},
      partnerInfo: app.globalData.partnerInfo || {}
    })
    this.loadDiaries()
  },

  onShow() {
    this.loadDiaries()
  },

  formatTime(dateStr) {
    return util.formatDateTime(dateStr)
  },

  loadDiaries() {
    wx.cloud.callFunction({
      name: 'diary',
      data: { action: 'list' },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({ diaries: res.result.data })
        }
      }
    })
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value })
  },

  addDiary() {
    const content = this.data.inputText.trim()
    if (!content) {
      wx.showToast({ title: '请写点什么', icon: 'none' })
      return
    }
    wx.showLoading({ title: '发布中...' })
    wx.cloud.callFunction({
      name: 'diary',
      data: { action: 'add', content },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '发布成功', icon: 'success' })
        this.setData({ inputText: '' })
        this.loadDiaries()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '发布失败', icon: 'error' })
      }
    })
  },

  deleteDiary(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确认删除这篇日记？',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'diary',
            data: { action: 'delete', id },
            success: () => {
              wx.showToast({ title: '删除成功', icon: 'success' })
              this.loadDiaries()
            }
          })
        }
      }
    })
  },

  onCommentInput(e) {
    this.setData({ commentText: e.detail.value, commentingId: e.currentTarget.dataset.id })
  },

  addComment(e) {
    const content = this.data.commentText.trim()
    const id = this.data.commentingId || e.currentTarget.dataset.id
    if (!content || !id) return

    wx.cloud.callFunction({
      name: 'diary',
      data: { action: 'comment', id, content },
      success: () => {
        this.setData({ commentText: '' })
        this.loadDiaries()
      }
    })
  }
})