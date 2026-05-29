// date.js - 日期计算工具

/**
 * 计算恋爱总天数
 */
function calcLoveDays(bindDate) {
  if (!bindDate) return 0
  const start = new Date(bindDate)
  const now = new Date()
  start.setHours(0, 0, 0, 0)
  now.setHours(0, 0, 0, 0)
  return Math.floor((now - start) / (24 * 60 * 60 * 1000))
}

/**
 * 计算距离下一个纪念日还有多少天
 * 支持每年重复的纪念日
 */
function daysToNextAnniversary(dateStr, isRepeat) {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)

  if (!isRepeat) {
    return Math.floor((target - now) / (24 * 60 * 60 * 1000))
  }

  // 每年重复：计算今年和明年的纪念日
  const thisYear = new Date(now.getFullYear(), target.getMonth(), target.getDate())
  thisYear.setHours(0, 0, 0, 0)
  if (thisYear >= now) {
    return Math.floor((thisYear - now) / (24 * 60 * 60 * 1000))
  }
  const nextYear = new Date(now.getFullYear() + 1, target.getMonth(), target.getDate())
  nextYear.setHours(0, 0, 0, 0)
  return Math.floor((nextYear - now) / (24 * 60 * 60 * 1000))
}

/**
 * 判断是否为今天
 */
function isToday(dateStr) {
  const d = new Date(dateStr)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
}

/**
 * 判断是否为同一天
 */
function isSameDay(date1, date2) {
  const d1 = new Date(date1)
  const d2 = new Date(date2)
  return d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
}

/**
 * 获取当月第一天
 */
function getMonthFirstDay() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

/**
 * 获取当月最后一天
 */
function getMonthLastDay() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 0)
}

/**
 * 计算连续打卡天数
 * dates为日期字符串数组，格式yyyy-MM-dd，需已排序（降序）
 */
function calcConsecutiveDays(dates) {
  if (!dates || dates.length === 0) return 0

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  let consecutive = 0
  let checkDate = new Date(today)

  for (let i = 0; i < 365; i++) {
    const dateStr = formatDate(checkDate)
    if (dates.includes(dateStr)) {
      consecutive++
      checkDate.setDate(checkDate.getDate() - 1)
    } else {
      // 如果今天还没打卡，从昨天开始计算
      if (i === 0) {
        checkDate.setDate(checkDate.getDate() - 1)
        continue
      }
      break
    }
  }
  return consecutive
}

/**
 * 格式化日期为 yyyy-MM-dd
 */
function formatDate(d) {
  const date = new Date(d)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 获取友好时间描述
 */
function getRelativeTime(dateStr) {
  const now = new Date()
  const date = new Date(dateStr)
  const diff = now - date
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  if (hours < 24) return `${hours}小时前`
  if (days < 7) return `${days}天前`
  return formatDate(dateStr)
}

module.exports = {
  calcLoveDays,
  daysToNextAnniversary,
  isToday,
  isSameDay,
  getMonthFirstDay,
  getMonthLastDay,
  calcConsecutiveDays,
  formatDate,
  getRelativeTime
}