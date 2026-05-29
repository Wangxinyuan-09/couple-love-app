// pages/unbind/unbind.js
const app = getApp()

Page({
  data: {
    coupleStatus: 'bound',
    isInitiator: false,
    showConfirm: false,
    confirmAction: '',
    confirmTitle: '',
    confirmContent: '',
    confirmDanger: false
  },

  onLoad() {
    this.checkStatus()
  },

  // 检查绑定状态
  checkStatus() {
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'queryStatus' },
      success: (res) => {
        if (res.result.code === 0) {
          const data = res.result.data
          this.setData({ coupleStatus: data.status })
          if (data.status === 'unbinding' && data.coupleInfo) {
            this.setData({
              isInitiator: data.coupleInfo.unbindInitiator === app.globalData.openid
            })
          }
        }
      }
    })
  },

  // 发起解绑
  initUnbind() {
    this.setData({
      showConfirm: true,
      confirmAction: 'initUnbind',
      confirmTitle: '确认解绑',
      confirmContent: '解绑需对方确认，确认后数据保留7天。确定发起解绑？',
      confirmDanger: true
    })
  },

  // 确认解绑
  confirmUnbind() {
    this.setData({
      showConfirm: true,
      confirmAction: 'confirmUnbind',
      confirmTitle: '确认解绑',
      confirmContent: '确认解除绑定？数据将保留7天后自动清理。',
      confirmDanger: true
    })
  },

  // 拒绝解绑
  rejectUnbind() {
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'rejectUnbind' },
      success: (res) => {
        if (res.result.code === 0) {
          wx.showToast({ title: '已拒绝', icon: 'success' })
          this.setData({ coupleStatus: 'bound' })
        } else {
          wx.showToast({ title: res.result.msg, icon: 'none' })
        }
      }
    })
  },

  // 取消解绑（恢复绑定）
  cancelUnbind() {
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'rejectUnbind' },
      success: (res) => {
        if (res.result.code === 0) {
          wx.showToast({ title: '已取消', icon: 'success' })
          this.setData({ coupleStatus: 'bound' })
        }
      }
    })
  },

  // 执行确认操作
  doConfirm() {
    const action = this.data.confirmAction
    this.setData({ showConfirm: false })

    if (action === 'initUnbind') {
      wx.showLoading({ title: '提交中...' })
      wx.cloud.callFunction({
        name: 'couple',
        data: { action: 'initUnbind' },
        success: (res) => {
          wx.hideLoading()
          if (res.result.code === 0) {
            wx.showToast({ title: '已发起解绑', icon: 'success' })
            this.setData({ coupleStatus: 'unbinding', isInitiator: true })
          }
        }
      })
    } else if (action === 'confirmUnbind') {
      wx.showLoading({ title: '确认中...' })
      wx.cloud.callFunction({
        name: 'couple',
        data: { action: 'confirmUnbind' },
        success: (res) => {
          wx.hideLoading()
          if (res.result.code === 0) {
            wx.showToast({ title: '已解绑', icon: 'success' })
            // 清除全局数据，跳转登录页
            app.globalData.coupleInfo = null
            app.globalData.partnerInfo = null
            setTimeout(() => {
              wx.redirectTo({ url: '/pages/login/login' })
            }, 1500)
          }
        }
      })
    }
  }
})