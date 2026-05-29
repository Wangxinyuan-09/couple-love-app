// util.js - 通用工具函数

/**
 * 生成6位随机邀请码
 */
function generateInviteCode() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * 格式化时间为 yyyy-MM-dd
 */
function formatDate(date) {
  if (!date) return ''
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 格式化时间为 yyyy-MM-dd HH:mm
 */
function formatDateTime(date) {
  if (!date) return ''
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${min}`
}

/**
 * 格式化时间为 HH:mm
 */
function formatTime(date) {
  if (!date) return ''
  const d = new Date(date)
  const hour = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${hour}:${min}`
}

/**
 * 计算两个日期之间的天数差
 */
function daysBetween(startDate, endDate) {
  const start = new Date(startDate)
  const end = endDate ? new Date(endDate) : new Date()
  start.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  return Math.floor((end - start) / (24 * 60 * 60 * 1000))
}

/**
 * 计算距离目标日期还有多少天
 */
function daysUntil(targetDate) {
  return daysBetween(new Date(), targetDate)
}

/**
 * 获取今天的日期字符串 yyyy-MM-dd
 */
function getTodayStr() {
  return formatDate(new Date())
}

/**
 * 随机从数组中取一个元素
 */
function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

/**
 * 限制字符串长度
 */
function truncateStr(str, maxLen) {
  if (!str) return ''
  return str.length > maxLen ? str.substring(0, maxLen) + '...' : str
}

/**
 * 显示加载提示
 */
function showLoading(title) {
  wx.showLoading({ title: title || '加载中...' })
}

/**
 * 隐藏加载提示
 */
function hideLoading() {
  wx.hideLoading()
}

/**
 * 显示成功提示
 */
function showSuccess(title) {
  wx.showToast({ title: title, icon: 'success' })
}

/**
 * 显示错误提示
 */
function showError(title) {
  wx.showToast({ title: title, icon: 'error' })
}

module.exports = {
  generateInviteCode,
  formatDate,
  formatDateTime,
  formatTime,
  daysBetween,
  daysUntil,
  getTodayStr,
  randomItem,
  truncateStr,
  showLoading,
  hideLoading,
  showSuccess,
  showError
}