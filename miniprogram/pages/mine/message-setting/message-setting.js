// pages/mine/message-setting/message-setting.js
const app = getApp()

Page({
  data: {
    anniversaryRemind: true,
    newOrderPush: true,
    chatPush: true
  },

  onLoad() {
    this.loadSettings()
  },

  loadSettings() {
    const db = wx.cloud.database()
    db.collection('message_settings').where({
      openid: app.globalData.openid
    }).get({
      success: (res) => {
        if (res.data.length > 0) {
          this.setData({
            anniversaryRemind: res.data[0].anniversaryRemind !== false,
            newOrderPush: res.data[0].newOrderPush !== false,
            chatPush: res.data[0].chatPush !== false
          })
        }
      }
    })
  },

  toggleAnniversary(e) {
    this.setData({ anniversaryRemind: e.detail.value })
    this.saveSettings()
  },

  toggleNewOrder(e) {
    this.setData({ newOrderPush: e.detail.value })
    this.saveSettings()
  },

  toggleChatPush(e) {
    this.setData({ chatPush: e.detail.value })
    this.saveSettings()
  },

  saveSettings() {
    const db = wx.cloud.database()
    db.collection('message_settings').where({
      openid: app.globalData.openid
    }).get({
      success: (res) => {
        if (res.data.length > 0) {
          db.collection('message_settings').doc(res.data[0]._id).update({
            data: {
              anniversaryRemind: this.data.anniversaryRemind,
              newOrderPush: this.data.newOrderPush,
              chatPush: this.data.chatPush
            }
          })
        } else {
          db.collection('message_settings').add({
            data: {
              openid: app.globalData.openid,
              coupleId: app.globalData.coupleInfo?._id,
              anniversaryRemind: this.data.anniversaryRemind,
              newOrderPush: this.data.newOrderPush,
              chatPush: this.data.chatPush
            }
          })
        }
      }
    })
  }
})