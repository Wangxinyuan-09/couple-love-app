// cloudfunctions/dailyTask/index.js - 每日互动任务云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'complete':
      return await completeTask(openid, event)
    case 'getStatus':
      return await getTaskStatus(openid, event)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

async function getCoupleId(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return { coupleId: res1.data[0]._id, isUser1: true }
  if (res2.data.length > 0) return { coupleId: res2.data[0]._id, isUser1: false }
  return null
}

async function completeTask(openid, event) {
  const coupleData = await getCoupleId(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { date, isUser1 } = event
  const coupleId = coupleData.coupleId

  // 查找今日任务记录
  const existRes = await db.collection('daily_tasks').where({ coupleId, date }).get()

  if (existRes.data.length === 0) {
    // 创建新记录
    await db.collection('daily_tasks').add({
      data: {
        coupleId,
        date,
        taskContent: event.taskContent || '',
        user1Done: isUser1 ? true : false,
        user2Done: isUser1 ? false : true,
        user1Openid: isUser1 ? openid : '',
        user2Openid: isUser1 ? '' : openid,
        createTime: db.serverDate()
      }
    })
  } else {
    // 更新已有记录
    const taskId = existRes.data[0]._id
    await db.collection('daily_tasks').doc(taskId).update({
      data: {
        user1Done: isUser1 ? true : existRes.data[0].user1Done,
        user2Done: isUser1 ? existRes.data[0].user2Done : true
      }
    })
  }

  return { code: 0, data: {} }
}

async function getTaskStatus(openid, event) {
  const coupleData = await getCoupleId(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { date } = event
  const res = await db.collection('daily_tasks').where({ coupleId: coupleData.coupleId, date }).get()

  if (res.data.length > 0) {
    return { code: 0, data: res.data[0] }
  }
  return { code: 0, data: null }
}