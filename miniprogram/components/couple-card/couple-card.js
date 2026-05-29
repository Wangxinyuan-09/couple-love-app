// components/couple-card/couple-card.js
const dateUtil = require('../../utils/date.js')
const app = getApp()

Component({
  properties: {
    user: { type: Object, value: null },
    partner: { type: Object, value: null }
  },

  data: {
    userInfo: {},
    partnerInfo: {},
    loveDays: 0
  },

  lifetimes: {
    attached() {
      this.refreshData()
    }
  },

  pageLifetimes: {
    show() {
      app.refreshCoupleData().then(() => {
        this.refreshData()
      })
    }
  },

  methods: {
    refreshData() {
      const userInfo = this.data.user || app.globalData.userInfo || {}
      const partnerInfo = this.data.partner || app.globalData.partnerInfo || {}
      const coupleInfo = app.globalData.coupleInfo
      const loveDays = coupleInfo ? dateUtil.calcLoveDays(coupleInfo.loveStartDate || coupleInfo.bindDate) : 0

      this.convertCloudUrls(userInfo, partnerInfo).then(({ myUrl, partnerUrl }) => {
        this.setData({
          userInfo: { ...userInfo, avatarUrl: myUrl },
          partnerInfo: { ...partnerInfo, avatarUrl: partnerUrl },
          loveDays
        })
      })
    },

    convertCloudUrls(userInfo, partnerInfo) {
      const urls = []
      const myAvatar = userInfo.avatarUrl || ''
      const partnerAvatar = partnerInfo.avatarUrl || ''

      if (myAvatar.startsWith('cloud://')) urls.push(myAvatar)
      if (partnerAvatar.startsWith('cloud://')) urls.push(partnerAvatar)

      if (urls.length === 0) {
        return Promise.resolve({ myUrl: myAvatar, partnerUrl: partnerAvatar })
      }

      return new Promise((resolve) => {
        wx.cloud.getTempFileURL({
          fileList: urls,
          success: res => {
            const urlMap = {}
            ;(res.fileList || []).forEach(f => {
              if (f.status === 0) urlMap[f.fileID] = f.tempFileURL
            })
            resolve({
              myUrl: urlMap[myAvatar] || myAvatar,
              partnerUrl: urlMap[partnerAvatar] || partnerAvatar
            })
          },
          fail: () => {
            resolve({ myUrl: myAvatar, partnerUrl: partnerAvatar })
          }
        })
      })
    }
  }
})