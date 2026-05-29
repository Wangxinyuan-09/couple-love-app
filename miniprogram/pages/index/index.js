// pages/index/index.js
const app = getApp()

Page({
  data: {
    myChecked: false,
    partnerChecked: false,
    upcomingAnniversary: null,
    loading: true
  },

  async onShow() {
    // 每次显示时先刷新云端数据（确保伴侣信息/恋爱时长同步）
    await app.refreshCoupleData()

    const status = await app.whenReady()

    if (status.bound) {
      this.setData({ loading: false })
      this.loadData()
      this.refreshPartnerInfo()
    } else {
      wx.reLaunch({ url: '/pages/login/login' })
    }
  },

  loadData() {
    this.loadTodayStatus()
    this.loadUpcomingAnniversary()
  },

  loadTodayStatus() {
    wx.cloud.callFunction({
      name: 'dailycheck',
      data: { action: 'todayStatus' },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          this.setData({
            myChecked: res.result.data.myChecked,
            partnerChecked: res.result.data.partnerChecked
          })
        }
      }
    })
  },

  loadUpcomingAnniversary() {
    wx.cloud.callFunction({
      name: 'anniversary',
      data: { action: 'getReminders' },
      success: (res) => {
        if (res.result && res.result.code === 0 && res.result.data.length > 0) {
          this.setData({ upcomingAnniversary: res.result.data[0] })
        }
      }
    })
  },

  // 刷新伴侣信息
  refreshPartnerInfo() {
    if (!app.globalData.coupleId) return
    // 如果还没有伴侣信息，主动查一次
    if (!app.globalData.partnerInfo || !app.globalData.partnerInfo.avatarUrl) {
      wx.cloud.callFunction({
        name: 'couple',
        data: { action: 'queryPartner' },
        success: (res) => {
          if (res.result && res.result.code === 0) {
            if (res.result.data.partnerInfo) {
              app.globalData.partnerInfo = res.result.data.partnerInfo
              app.saveToCache()
            }
            if (res.result.data.myInfo) {
              app.globalData.userInfo = res.result.data.myInfo
            }
          }
        }
      })
    }
  },

  goAnniversary() { wx.navigateTo({ url: '/pages/anniversary/anniversary' }) },
  goAlbum() { wx.navigateTo({ url: '/pages/album/album' }) },
  goDailycheck() { wx.navigateTo({ url: '/pages/dailycheck/dailycheck' }) },
  goWishlist() { wx.navigateTo({ url: '/pages/wishlist/wishlist' }) },
  goWishorder() { wx.navigateTo({ url: '/pages/wishorder/wishorder' }) },
  goChat() { wx.navigateTo({ url: '/pages/chat/chat' }) },
  goGames() { wx.navigateTo({ url: '/pages/games/games' }) },
  goFunInteract() { wx.navigateTo({ url: '/pages/fun-interact/fun-interact' }) },
  goDailyTask() { wx.navigateTo({ url: '/pages/daily-task/daily-task' }) }
})