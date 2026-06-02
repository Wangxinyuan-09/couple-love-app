// pages/wishorder/wishorder.js
const app = getApp()
const { PRESET_WISHES } = require('../../utils/constants.js')
const util = require('../../utils/util.js')

Page({
  data: {
    presetWishes: PRESET_WISHES,
    orders: [],
    wishContent: '',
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
  },

  onShow() {
    this.loadOrders()
  },

  // 选择预设心愿
  selectPreset(e) {
    this.setData({ wishContent: e.currentTarget.dataset.content })
  },

  // 输入自定义心愿
  onWishInput(e) {
    this.setData({ wishContent: e.detail.value })
  },

  // 格式化时间
  formatTime(dateStr) {
    return util.formatDateTime(dateStr)
  },

  // 加载订单列表
  loadOrders() {
    wx.cloud.callFunction({
      name: 'wishorder',
      data: { action: 'list' },
      success: (res) => {
        if (res.result.code === 0) {
          const orders = res.result.data.map(item => ({
            ...item,
            displayTime: util.formatDateTime(item.createTime)
          }))
          this.setData({ orders })
        }
      }
    })
  },

  // 发布心愿订单
  createOrder() {
    const content = this.data.wishContent.trim()
    if (!content) {
      wx.showToast({ title: '请输入心愿内容', icon: 'none' })
      return
    }
    const isCustom = !PRESET_WISHES.includes(content)

    wx.showLoading({ title: '发布中...' })
    wx.cloud.callFunction({
      name: 'wishorder',
      data: { action: 'create', content, isCustom },
      success: (res) => {
        wx.hideLoading()
        if (res.result.code === 0) {
          wx.showToast({ title: '心愿已发布！', icon: 'success' })
          this.setData({ wishContent: '' })
          this.loadOrders()
        } else {
          wx.showToast({ title: res.result.msg, icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '发布失败', icon: 'error' })
      }
    })
  },

  // 接单
  acceptOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'wishorder',
      data: { action: 'accept', id },
      success: (res) => {
        if (res.result.code === 0) {
          wx.showToast({ title: '已接单！', icon: 'success' })
          this.loadOrders()
        } else {
          wx.showToast({ title: res.result.msg, icon: 'none' })
        }
      }
    })
  },

  // 拒绝
  rejectOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'wishorder',
      data: { action: 'reject', id },
      success: () => {
        wx.showToast({ title: '已拒绝', icon: 'none' })
        this.loadOrders()
      }
    })
  },

  // 确认完成
  completeOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'wishorder',
      data: { action: 'complete', id },
      success: () => {
        wx.showToast({ title: '已完成！', icon: 'success' })
        this.loadOrders()
      }
    })
  },

  // 撤回
  revokeOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认撤回',
      content: '撤回后订单将删除，确认撤回？',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'wishorder',
            data: { action: 'revoke', id },
            success: () => {
              wx.showToast({ title: '已撤回', icon: 'success' })
              this.loadOrders()
            }
          })
        }
      }
    })
  }
})