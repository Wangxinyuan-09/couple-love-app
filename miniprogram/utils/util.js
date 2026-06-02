// util.js - 通用工具函数

/**
 * 解析日期值，兼容微信云开发 db.serverDate() 的序列化格式
 * 支持：{ $date: timestamp_ms }、{ $date: "ISO字符串" }、ISO字符串、时间戳数字、Date对象
 */
function parseDate(value) {
  if (!value) return null
  // 微信云开发 serverDate 序列化格式: { $date: 1717286400000 } 或 { $date: "2026-06-01T14:30:00Z" }
  if (typeof value === 'object' && !Array.isArray(value)) {
    if (value.$date !== undefined) {
      return new Date(value.$date)
    }
    // 可能还有其他嵌套格式，尝试直接转换
    const d = new Date(value)
    if (!isNaN(d.getTime())) return d
    return null
  }
  // 时间戳数字
  if (typeof value === 'number') {
    return new Date(value)
  }
  // ISO字符串
  const d = new Date(value)
  if (isNaN(d.getTime())) return null
  return d
}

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
  const d = parseDate(date)
  if (!d) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 格式化时间为 yyyy-MM-dd HH:mm
 */
function formatDateTime(date) {
  const d = parseDate(date)
  if (!d) return ''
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
  const d = parseDate(date)
  if (!d) return ''
  const hour = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${hour}:${min}`
}

/**
 * 智能格式化时间：今天显示 HH:mm，今年显示 MM-dd HH:mm，跨年显示 yyyy-MM-dd HH:mm
 */
function formatSmartTime(date) {
  const d = parseDate(date)
  if (!d) return ''
  const now = new Date()
  const hour = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')

  if (d.toDateString() === now.toDateString()) {
    return `${hour}:${min}`
  }
  if (d.getFullYear() === now.getFullYear()) {
    return `${month}-${day} ${hour}:${min}`
  }
  return `${d.getFullYear()}-${month}-${day} ${hour}:${min}`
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
  parseDate,
  generateInviteCode,
  formatDate,
  formatDateTime,
  formatTime,
  formatSmartTime,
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