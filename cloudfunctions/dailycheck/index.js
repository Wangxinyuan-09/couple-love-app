// cloudfunctions/dailycheck/index.js - 每日打卡云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'check':
      return await checkIn(openid)
    case 'todayStatus':
      return await todayStatus(openid)
    case 'stats':
      return await getStats(openid)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

async function verifyCouple(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return res1.data[0]._id
  if (res2.data.length > 0) return res2.data[0]._id
  return null
}

function getTodayStr() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

async function checkIn(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const today = getTodayStr()
  // 检查今日是否已打卡
  const existRes = await db.collection('daily_checks').where({
    coupleId, openid, checkDate: today
  }).get()

  if (existRes.data.length > 0) {
    return { code: -1, msg: '今日已打卡' }
  }

  await db.collection('daily_checks').add({
    data: {
      coupleId,
      openid,
      checkDate: today,
      createTime: db.serverDate()
    }
  })

  // 打卡送随机贴纸
  await awardRandomSticker(coupleId, openid)

  // 爱心树成长值+2
  await addTreeGrowth(coupleId, '✅ 今日打卡', 2)

  return { code: 0, data: {} }
}

// 随机贴纸类型
const STICKER_TYPES = ['bow', 'cat', 'heart', 'star', 'moon', 'flower']

async function awardRandomSticker(coupleId, openid) {
  // 检查今天是否已经拿过贴纸
  const today = getTodayStr()
  const existRes = await db.collection('sticker_records').where({
    coupleId, openid, date: today
  }).get()

  if (existRes.data.length > 0) return // 今天已拿过

  const randomType = STICKER_TYPES[Math.floor(Math.random() * STICKER_TYPES.length)]
  await db.collection('sticker_records').add({
    data: {
      coupleId,
      openid,
      stickerType: randomType,
      date: today,
      createTime: db.serverDate()
    }
  })
}

async function addTreeGrowth(coupleId, desc, points) {
  await db.collection('tree_growth_log').add({
    data: {
      coupleId,
      desc,
      points,
      icon: '✅',
      createTime: db.serverDate()
    }
  })
}

async function todayStatus(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const today = getTodayStr()
  const myRes = await db.collection('daily_checks').where({
    coupleId, openid, checkDate: today
  }).get()
  const partnerOpenid = await getPartnerOpenid(openid, coupleId)
  const partnerRes = await db.collection('daily_checks').where({
    coupleId, openid: partnerOpenid, checkDate: today
  }).get()

  return {
    code: 0,
    data: {
      myChecked: myRes.data.length > 0,
      partnerChecked: partnerRes.data.length > 0
    }
  }
}

async function getPartnerOpenid(openid, coupleId) {
  const coupleRes = await db.collection('couples').doc(coupleId).get()
  return coupleRes.data.user1_openid === openid ? coupleRes.data.user2_openid : coupleRes.data.user1_openid
}

async function getStats(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  // 我的总打卡天数
  const myTotalRes = await db.collection('daily_checks').where({ coupleId, openid }).count()
  // 伴侣的总打卡天数
  const partnerOpenid = await getPartnerOpenid(openid, coupleId)
  const partnerTotalRes = await db.collection('daily_checks').where({ coupleId, openid: partnerOpenid }).count()

  // 计算连续打卡天数
  const myChecks = await db.collection('daily_checks').where({ coupleId, openid }).orderBy('checkDate', 'desc').limit(365).get()
  const myDates = myChecks.data.map(item => item.checkDate)
  const consecutiveDays = calcConsecutive(myDates)

  return {
    code: 0,
    data: {
      myTotal: myTotalRes.total,
      partnerTotal: partnerTotalRes.total,
      consecutiveDays
    }
  }
}

function calcConsecutive(dates) {
  if (!dates.length) return 0
  const today = getTodayStr()
  const todayDate = new Date(today)
  let consecutive = 0
  let checkDate = new Date(todayDate)

  for (let i = 0; i < 365; i++) {
    const dateStr = formatDate(checkDate)
    if (dates.includes(dateStr)) {
      consecutive++
      checkDate.setDate(checkDate.getDate() - 1)
    } else if (i === 0) {
      checkDate.setDate(checkDate.getDate() - 1)
      continue
    } else {
      break
    }
  }
  return consecutive
}

function formatDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}