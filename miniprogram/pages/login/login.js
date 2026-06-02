// pages/login/login.js
const app = getApp()

Page({
  data: {
    isLoggedIn: false,
    isBound: false,
    userInfo: null,
    bindStep: 'choose',
    inviteCode: '',
    inputCode: '',
    tempAvatarUrl: '',
    tempNickName: ''
  },

  async onShow() {
    // 等待 app 数据就绪
    const status = await app.whenReady()

    // 已绑定，直接跳首页
    if (status.bound) {
      wx.switchTab({ url: '/pages/index/index' })
      return
    }

    // 未绑定，显示登录/绑定界面
    this.setData({
      isLoggedIn: !!app.globalData.userInfo,
      isBound: false,
      userInfo: app.globalData.userInfo || {}
    })
  },

  onChooseAvatar(e) {
    this.setData({ tempAvatarUrl: e.detail.avatarUrl })
  },

  onNicknameInput(e) {
    this.setData({ tempNickName: e.detail.value })
  },

  doLogin() {
    const tempAvatarUrl = this.data.tempAvatarUrl
    const nickName = this.data.tempNickName.trim()
    if (!tempAvatarUrl) { wx.showToast({ title: '请选择头像', icon: 'none' }); return }
    if (!nickName) { wx.showToast({ title: '请输入昵称', icon: 'none' }); return }

    wx.showLoading({ title: '登录中...' })

    // 上传头像到云存储
    wx.cloud.uploadFile({
      cloudPath: 'avatars/' + Date.now() + '_avatar.jpg',
      filePath: tempAvatarUrl,
      success: (uploadRes) => {
        this.finishLogin(nickName, uploadRes.fileID)
      },
      fail: () => {
        this.finishLogin(nickName, tempAvatarUrl)
      }
    })
  },

  finishLogin(nickName, avatarUrl) {
    wx.cloud.callFunction({
      name: 'login',
      data: { nickName, avatarUrl },
      success: (res) => {
        wx.hideLoading()
        if (res.result && res.result.code === 0) {
          app.globalData.openid = res.result.data.openid
          // 保存 _id 以便后续更新用户字段
          const userId = res.result.data.userId
          app.globalData.userInfo = { nickName, avatarUrl, _id: userId }
          wx.setStorageSync('openid', res.result.data.openid)
          wx.setStorageSync('userInfo', { nickName, avatarUrl, _id: userId })
          this.setData({
            isLoggedIn: true,
            userInfo: { nickName, avatarUrl }
          })
          wx.showToast({ title: '登录成功', icon: 'success' })
        } else {
          wx.showToast({ title: '登录失败', icon: 'error' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '登录失败', icon: 'none' })
      }
    })
  },

  generateCode() {
    const { nickName, avatarUrl } = this.data.userInfo
    wx.showLoading({ title: '生成邀请码...' })
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'generateCode', nickName, avatarUrl },
      success: (res) => {
        wx.hideLoading()
        if (res.result && res.result.code === 0) {
          this.setData({ inviteCode: res.result.data.inviteCode, bindStep: 'showCode' })
          // 开始轮询检测对方是否已绑定
          this.startBindStatusPolling()
        } else {
          wx.showToast({ title: res.result.msg || '生成失败', icon: 'none' })
        }
      },
      fail: () => { wx.hideLoading(); wx.showToast({ title: '生成失败', icon: 'none' }) }
    })
  },

  // 轮询检测绑定状态（生成邀请码后等待对方绑定）
  startBindStatusPolling() {
    this.stopBindStatusPolling()
    this._bindPollTimer = setInterval(() => {
      wx.cloud.callFunction({
        name: 'couple',
        data: { action: 'queryStatus' },
        success: (res) => {
          if (res.result && res.result.data && res.result.data.status === 'bound') {
            this.stopBindStatusPolling()
            wx.showToast({ title: '伴侣已绑定！', icon: 'success' })
            this.reloadDataAndGoHome()
          }
        }
      })
    }, 5000) // 每5秒检测一次
  },

  stopBindStatusPolling() {
    if (this._bindPollTimer) {
      clearInterval(this._bindPollTimer)
      this._bindPollTimer = null
    }
  },

  copyCode() {
    wx.setClipboardData({ data: this.data.inviteCode, success: () => { wx.showToast({ title: '已复制邀请码', icon: 'success' }) } })
  },

  showInputCode() { this.setData({ bindStep: 'inputCode', inputCode: '' }); this.stopBindStatusPolling() },
  backToChoose() { this.setData({ bindStep: 'choose' }); this.stopBindStatusPolling() },
  onCodeInput(e) { this.setData({ inputCode: e.detail.value }) },

  bindCouple() {
    const code = this.data.inputCode
    if (!code || code.length !== 6) { wx.showToast({ title: '请输入6位邀请码', icon: 'none' }); return }

    const { nickName, avatarUrl } = this.data.userInfo
    wx.showLoading({ title: '绑定中...' })
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'bind', code, nickName, avatarUrl },
      success: (res) => {
        wx.hideLoading()
        if (res.result && res.result.code === 0) {
          wx.showToast({ title: '绑定成功！', icon: 'success' })
          this.reloadDataAndGoHome()
        } else {
          wx.showToast({ title: res.result.msg || '绑定失败', icon: 'none' })
        }
      },
      fail: () => { wx.hideLoading(); wx.showToast({ title: '绑定失败', icon: 'error' }) }
    })
  },

  reloadDataAndGoHome() {
    const openid = app.globalData.openid
    if (!openid) {
      wx.showToast({ title: '登录异常，请返回重试', icon: 'none' })
      return
    }

    // 用云函数查绑定状态（管理员权限）
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'queryStatus' },
      success: (res) => {
        if (res.result && res.result.data && res.result.data.status === 'bound') {
          app.globalData.coupleInfo = res.result.data.coupleInfo
          app.globalData.coupleId = res.result.data.coupleInfo._id
          app.saveToCache()
          // 继续加载伴侣信息后再跳转，确保首页数据完整
          this.loadPartnerAndGoHome()
        } else {
          wx.showToast({ title: '绑定状态异常，请重试', icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '网络异常，请重试', icon: 'none' })
      }
    })
  },

  // 绑定成功后加载伴侣信息并跳转首页
  loadPartnerAndGoHome() {
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'queryPartner' },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          if (res.result.data.myInfo) {
            app.globalData.userInfo = res.result.data.myInfo
          }
          if (res.result.data.partnerInfo) {
            app.globalData.partnerInfo = res.result.data.partnerInfo
          }
        }
        app.saveToCache()
        wx.switchTab({ url: '/pages/index/index' })
      },
      fail: () => {
        // 即使查询伴侣信息失败，也跳转首页，首页会自行刷新
        app.saveToCache()
        wx.switchTab({ url: '/pages/index/index' })
      }
    })
  },

  goHome() { wx.switchTab({ url: '/pages/index/index' }) },
  goAgreement() { wx.navigateTo({ url: '/pages/agreement/agreement' }) },
  goPrivacy() { wx.navigateTo({ url: '/pages/privacy/privacy' }) },

  onHide() {
    this.stopBindStatusPolling()
  },

  onUnload() {
    this.stopBindStatusPolling()
  }
})