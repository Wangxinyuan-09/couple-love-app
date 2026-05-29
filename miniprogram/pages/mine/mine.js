// pages/mine/mine.js
const app = getApp()
const dateUtil = require('../../utils/date.js')

Page({
  data: {
    userInfo: {},
    partnerInfo: {},
    loveDays: 0,
    loveStartDate: '',
    showEditName: false,
    editNickName: '',
    showEditPartnerName: false,
    editPartnerNickName: '',
    showDatePicker: false,
    tempAvatarUrl: ''
  },

  onShow() {
    const userInfo = app.globalData.userInfo || {}
    const partnerInfo = app.globalData.partnerInfo || {}
    const coupleInfo = app.globalData.coupleInfo || {}

    const startDate = coupleInfo.loveStartDate || coupleInfo.bindDate
    const loveDays = startDate ? dateUtil.calcLoveDays(startDate) : 0
    const loveStartDate = startDate ? dateUtil.formatDate(new Date(startDate)) : ''

    this.setData({
      userInfo,
      partnerInfo,
      loveDays,
      loveStartDate
    })

    // 主动刷新伴侣信息（确保数据是最新的）
    this.refreshPartnerInfo()
  },

  // 用云函数获取伴侣信息
  refreshPartnerInfo() {
    if (!app.globalData.coupleId) return
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'queryPartner' },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          const data = res.result.data
          if (data.partnerInfo) {
            app.globalData.partnerInfo = data.partnerInfo
            this.setData({ partnerInfo: data.partnerInfo })
          }
          if (data.myInfo) {
            app.globalData.userInfo = data.myInfo
            this.setData({ userInfo: data.myInfo })
          }
          app.saveToCache()
        }
      }
    })
  },

  // 修改头像
  onChooseAvatar(e) {
    const tempUrl = e.detail.avatarUrl
    this.setData({ tempAvatarUrl: tempUrl })

    wx.cloud.uploadFile({
      cloudPath: 'avatars/' + Date.now() + '_avatar.jpg',
      filePath: tempUrl,
      success: (uploadRes) => {
        const avatarUrl = uploadRes.fileID
        app.globalData.userInfo.avatarUrl = avatarUrl
        this.setData({ userInfo: app.globalData.userInfo })
        this.updateUserField('avatarUrl', avatarUrl)
        // 同步到 couples 记录，让伴侣能看到新头像
        this.syncProfileToCouple(null, avatarUrl)
      },
      fail: () => {
        app.globalData.userInfo.avatarUrl = tempUrl
        this.setData({ userInfo: app.globalData.userInfo })
        this.updateUserField('avatarUrl', tempUrl)
        this.syncProfileToCouple(null, tempUrl)
      }
    })
  },

  // 修改昵称
  showEditNameDialog() {
    this.setData({ showEditName: true, editNickName: this.data.userInfo.nickName || '' })
  },

  hideEditNameDialog() {
    this.setData({ showEditName: false })
  },

  onEditNameInput(e) {
    this.setData({ editNickName: e.detail.value })
  },

  confirmEditName() {
    const nickName = this.data.editNickName.trim()
    if (!nickName) { wx.showToast({ title: '昵称不能为空', icon: 'none' }); return }

    app.globalData.userInfo.nickName = nickName
    this.setData({ userInfo: app.globalData.userInfo, showEditName: false })
    this.updateUserField('nickName', nickName)
    this.syncProfileToCouple(nickName, null)
    wx.showToast({ title: '昵称已更新', icon: 'success' })
  },

  // 修改伴侣备注名
  showEditPartnerNameDialog() {
    const currentName = this.data.partnerInfo.customNickName || this.data.partnerInfo.nickName || ''
    this.setData({ showEditPartnerName: true, editPartnerNickName: currentName })
  },

  hideEditPartnerNameDialog() {
    this.setData({ showEditPartnerName: false })
  },

  onEditPartnerNameInput(e) {
    this.setData({ editPartnerNickName: e.detail.value })
  },

  confirmEditPartnerName() {
    const nickName = this.data.editPartnerNickName.trim()
    this.setData({ showEditPartnerName: false })

    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'updatePartnerNickName', nickName },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          // 更新本地显示
          if (app.globalData.partnerInfo) {
            app.globalData.partnerInfo.customNickName = nickName
          }
          this.setData({ partnerInfo: app.globalData.partnerInfo })
          app.saveToCache()
          wx.showToast({ title: nickName ? '备注名已更新' : '已恢复原名', icon: 'success' })
        }
      }
    })
  },

  // 修改恋爱起始日期
  showDatePickerDialog() {
    this.setData({ showDatePicker: true })
  },

  hideDatePickerDialog() {
    this.setData({ showDatePicker: false })
  },

  onDateChange(e) {
    const loveStartDate = e.detail.value
    const loveDays = dateUtil.calcLoveDays(loveStartDate)

    this.setData({ loveStartDate, loveDays, showDatePicker: false })

    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'updateLoveStartDate', loveStartDate },
      success: (res) => {
        if (res.result && res.result.code === 0) {
          wx.showToast({ title: '恋爱日期已更新', icon: 'success' })
          // 更新本地全局数据并刷新云端缓存
          if (app.globalData.coupleInfo) {
            app.globalData.coupleInfo.loveStartDate = loveStartDate
          }
          // 主动刷新，确保对方设备下次打开也能同步
          app.refreshCoupleData()
        }
      }
    })
  },

  // 更新用户字段到数据库
  updateUserField(field, value) {
    const db = wx.cloud.database()
    const userId = app.globalData.userInfo._id
    if (!userId) return

    db.collection('users').doc(userId).update({
      data: { [field]: value },
      success: () => {
        // 更新本地缓存
        if (app.globalData.userInfo) {
          app.globalData.userInfo[field] = value
          app.saveToCache()
        }
        // 刷新伴侣信息，让对方能看到更新
        app.refreshCoupleData()
      }
    })
  },

  // 将头像/昵称同步到 couples 记录，让伴侣能看到更新
  syncProfileToCouple(nickName, avatarUrl) {
    wx.cloud.callFunction({
      name: 'couple',
      data: { action: 'syncProfile', nickName, avatarUrl },
      success: () => {
        // 同步成功后刷新全局数据
        app.refreshCoupleData()
      }
    })
  },

  goUnbind() { wx.navigateTo({ url: '/pages/unbind/unbind' }) },
  goMessageSetting() { wx.navigateTo({ url: '/pages/mine/message-setting/message-setting' }) },
  goDataManage() { wx.navigateTo({ url: '/pages/mine/data-manage/data-manage' }) },
  goAgreement() { wx.navigateTo({ url: '/pages/agreement/agreement' }) },
  goPrivacy() { wx.navigateTo({ url: '/pages/privacy/privacy' }) },
  goAbout() { wx.navigateTo({ url: '/pages/about/about' }) }
})