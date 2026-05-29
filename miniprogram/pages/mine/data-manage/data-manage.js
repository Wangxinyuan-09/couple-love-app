// pages/mine/data-manage/data-manage.js
const app = getApp()

Page({
  data: {
    manageItems: [
      { type: 'clearAlbum', name: '相册', count: 0 },
      { type: 'clearWishlist', name: '愿望清单', count: 0 },
      { type: 'clearCheckin', name: '打卡记录', count: 0 },
      { type: 'clearOrders', name: '心愿点单', count: 0 },
      { type: 'clearChat', name: '聊天记录', count: 0 },
      { type: 'clearDiary', name: '心情日记', count: 0 },
      { type: 'clearAccounting', name: '记账记录', count: 0 }
    ],
    showConfirm: false,
    confirmType: '',
    confirmName: ''
  },

  onLoad() {
    this.loadCounts()
  },

  loadCounts() {
    const coupleId = app.globalData.coupleInfo?._id
    if (!coupleId) return
    const db = wx.cloud.database()
    const items = this.data.manageItems

    const promises = [
      db.collection('album_images').where({ coupleId }).count(),
      db.collection('wish_lists').where({ coupleId }).count(),
      db.collection('daily_checks').where({ coupleId }).count(),
      db.collection('wish_orders').where({ coupleId }).count(),
      db.collection('chat_messages').where({ coupleId }).count(),
      db.collection('diaries').where({ coupleId }).count(),
      db.collection('accounting_records').where({ coupleId }).count()
    ]

    Promise.all(promises).then(results => {
      const updated = items.map((item, i) => ({
        ...item,
        count: results[i].total
      }))
      this.setData({ manageItems: updated })
    })
  },

  clearData(e) {
    const type = e.currentTarget.dataset.type
    const name = e.currentTarget.dataset.name
    this.setData({ showConfirm: true, confirmType: type, confirmName: name })
  },

  doClear() {
    const action = this.data.confirmType
    wx.showLoading({ title: '清空中...' })
    wx.cloud.callFunction({
      name: 'dataManage',
      data: { action },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '已清空', icon: 'success' })
        this.setData({ showConfirm: false })
        this.loadCounts()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '清空失败', icon: 'error' })
      }
    })
  }
})