// auth.js - 登录态与权限校验

const app = getApp()

/**
 * 检查是否已登录，未登录跳转登录页
 * 返回是否已登录
 */
function checkLogin() {
  if (!app.globalData.userInfo || !app.globalData.openid) {
    wx.redirectTo({ url: '/pages/login/login' })
    return false
  }
  return true
}

/**
 * 检查是否已绑定情侣，未绑定跳转绑定页
 * 返回是否已绑定
 */
function checkBound() {
  if (!app.globalData.coupleInfo) {
    wx.redirectTo({ url: '/pages/login/login' })
    return false
  }
  return true
}

/**
 * 获取当前用户的openid
 */
function getOpenid() {
  return app.globalData.openid
}

/**
 * 获取当前情侣的coupleId
 */
function getCoupleId() {
  if (app.globalData.coupleInfo) {
    return app.globalData.coupleInfo._id
  }
  return null
}

/**
 * 获取伴侣的openid
 */
function getPartnerOpenid() {
  const coupleInfo = app.globalData.coupleInfo
  const openid = getOpenid()
  if (!coupleInfo) return null
  return openid === coupleInfo.user1_openid
    ? coupleInfo.user2_openid
    : coupleInfo.user1_openid
}

/**
 * 判断当前用户是否为某个操作的发起方
 */
function isCurrentUser(openid) {
  return openid === getOpenid()
}

module.exports = {
  checkLogin,
  checkBound,
  getOpenid,
  getCoupleId,
  getPartnerOpenid,
  isCurrentUser
}