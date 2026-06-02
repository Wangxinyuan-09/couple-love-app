// app.js - 全局逻辑（Promise驱动，根治闪跳问题）
App({
  onLaunch() {
    this.readyPromise = new Promise(resolve => {
      this.readyResolve = resolve
    })

    this.restoreFromCache()

    try {
      if (wx.cloud) {
        wx.cloud.init({
          env: 'cloud1-d5gpeuophf657c482',
          traceUser: true
        })
        this.syncFromCloud()
      } else {
        this.readyResolve({ bound: false })
      }
    } catch (e) {
      console.error('云开发初始化失败', e)
      this.readyResolve({ bound: false })
    }
  },

  globalData: {
    userInfo: null,
    coupleInfo: null,
    partnerInfo: null,
    openid: null,
    coupleId: null
  },

  whenReady() {
    // 初次同步完成后，根据 globalData 实时状态返回结果
    // 修复：新用户绑定后 readyPromise 仍返回旧值 { bound: false } 的问题
    if (this._readyResolved) {
      return Promise.resolve({ bound: !!this.globalData.coupleId })
    }
    return this.readyPromise.then(status => {
      this._readyResolved = true
      return status
    })
  },

  restoreFromCache() {
    try {
      const openid = wx.getStorageSync('openid')
      const userInfo = wx.getStorageSync('userInfo')
      const coupleId = wx.getStorageSync('coupleId')
      const partnerInfo = wx.getStorageSync('partnerInfo')
      if (openid) this.globalData.openid = openid
      if (userInfo) this.globalData.userInfo = userInfo
      if (coupleId) this.globalData.coupleId = coupleId
      if (partnerInfo) this.globalData.partnerInfo = partnerInfo
    } catch (e) {
      console.error('读取缓存失败', e)
    }
  },

  saveToCache() {
    try {
      if (this.globalData.openid) wx.setStorageSync('openid', this.globalData.openid)
      if (this.globalData.userInfo) wx.setStorageSync('userInfo', this.globalData.userInfo)
      if (this.globalData.coupleId) wx.setStorageSync('coupleId', this.globalData.coupleId)
      if (this.globalData.partnerInfo) wx.setStorageSync('partnerInfo', this.globalData.partnerInfo)
    } catch (e) {
      console.error('保存缓存失败', e)
    }
  },

  syncFromCloud() {
    const that = this
    wx.cloud.callFunction({
      name: 'login',
      data: {},
      success: res => {
        if (!res.result || !res.result.data) {
          that.readyResolve({ bound: false })
          return
        }
        const openid = res.result.data.openid
        that.globalData.openid = openid

        wx.cloud.callFunction({
          name: 'couple',
          data: { action: 'queryStatus' },
          success: coupleRes => {
            if (!coupleRes.result || !coupleRes.result.data) {
              that.readyResolve({ bound: false })
              return
            }
            const data = coupleRes.result.data

            if (data.status === 'bound' && data.coupleInfo) {
              that.globalData.coupleInfo = data.coupleInfo
              that.globalData.coupleId = data.coupleInfo._id

              wx.cloud.callFunction({
                name: 'couple',
                data: { action: 'queryPartner' },
                success: partnerRes => {
                  if (partnerRes.result && partnerRes.result.code === 0) {
                    if (partnerRes.result.data.myInfo) {
                      that.globalData.userInfo = partnerRes.result.data.myInfo
                    }
                    if (partnerRes.result.data.partnerInfo) {
                      that.globalData.partnerInfo = partnerRes.result.data.partnerInfo
                    }
                  }
                  that.saveToCache()
                  that.readyResolve({ bound: true })
                },
                fail: () => {
                  that.readyResolve({ bound: true })
                }
              })
            } else {
              that.readyResolve({ bound: false })
            }
          },
          fail: () => {
            that.readyResolve({ bound: false })
          }
        })
      },
      fail: () => {
        that.readyResolve({ bound: false })
      }
    })
  },

  refreshCoupleData() {
    const that = this
    if (!this.globalData.coupleId) return Promise.resolve()

    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: 'couple',
        data: { action: 'queryPartner' },
        success: partnerRes => {
          if (partnerRes.result && partnerRes.result.code === 0) {
            const data = partnerRes.result.data
            if (data.coupleInfo) {
              that.globalData.coupleInfo = data.coupleInfo
              that.globalData.coupleId = data.coupleInfo._id
            }

            const coupleInfo = data.coupleInfo
            if (coupleInfo && (!coupleInfo.user1_avatarUrl || !coupleInfo.user2_avatarUrl)) {
              const myInfo = data.myInfo
              if (myInfo && (myInfo.nickName || myInfo.avatarUrl)) {
                wx.cloud.callFunction({
                  name: 'couple',
                  data: {
                    action: 'syncProfile',
                    nickName: myInfo.nickName,
                    avatarUrl: myInfo.avatarUrl
                  }
                })
              }
            }

            that.convertAvatarUrls(data.myInfo, data.partnerInfo).then(({ myInfo, partnerInfo }) => {
              if (myInfo) that.globalData.userInfo = myInfo
              if (partnerInfo) that.globalData.partnerInfo = partnerInfo
              that.saveToCache()
              resolve()
            })
          } else {
            that.saveToCache()
            resolve()
          }
        },
        fail: () => resolve()
      })
    })
  },

  convertAvatarUrls(myInfo, partnerInfo) {
    const urls = []
    if (myInfo && myInfo.avatarUrl && myInfo.avatarUrl.startsWith('cloud://')) {
      urls.push(myInfo.avatarUrl)
    }
    if (partnerInfo && partnerInfo.avatarUrl && partnerInfo.avatarUrl.startsWith('cloud://')) {
      urls.push(partnerInfo.avatarUrl)
    }

    if (urls.length === 0) {
      return Promise.resolve({ myInfo, partnerInfo })
    }

    return new Promise((resolve) => {
      wx.cloud.getTempFileURL({
        fileList: urls,
        success: res => {
          const urlMap = {}
          ;(res.fileList || []).forEach(f => {
            if (f.status === 0) urlMap[f.fileID] = f.tempFileURL
          })
          if (myInfo && urlMap[myInfo.avatarUrl]) {
            myInfo.avatarUrl = urlMap[myInfo.avatarUrl]
          }
          if (partnerInfo && urlMap[partnerInfo.avatarUrl]) {
            partnerInfo.avatarUrl = urlMap[partnerInfo.avatarUrl]
          }
          resolve({ myInfo, partnerInfo })
        },
        fail: () => resolve({ myInfo, partnerInfo })
      })
    })
  },

  isBound() {
    return !!this.globalData.coupleId
  }
})