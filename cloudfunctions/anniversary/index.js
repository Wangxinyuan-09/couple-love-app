// cloudfunctions/anniversary/index.js - 纪念日云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'add':
      return await addAnniversary(openid, event)
    case 'list':
      return await listAnniversaries(openid, event)
    case 'update':
      return await updateAnniversary(openid, event)
    case 'delete':
      return await deleteAnniversary(openid, event)
    case 'getReminders':
      return await getReminders(openid, event)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

// 验证绑定关系
async function verifyCouple(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return res1.data[0]._id
  if (res2.data.length > 0) return res2.data[0]._id
  return null
}

async function addAnniversary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { name, date, remark, remindDays, isRepeat } = event
  if (!name || !date) return { code: -1, msg: '名称和日期不能为空' }

  await db.collection('anniversaries').add({
    data: {
      coupleId,
      name,
      date,
      remark: remark || '',
      remindDays: remindDays || 1,
      isRepeat: isRepeat !== undefined ? isRepeat : true,
      createdBy: openid,
      createTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function listAnniversaries(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('anniversaries').where({ coupleId }).orderBy('date', 'asc').get()
  return { code: 0, data: res.data }
}

async function updateAnniversary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id, name, date, remark, remindDays, isRepeat } = event
  if (!id) return { code: -1, msg: '缺少记录ID' }

  await db.collection('anniversaries').doc(id).update({
    data: { name, date, remark, remindDays, isRepeat }
  })

  return { code: 0, data: {} }
}

async function deleteAnniversary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  if (!id) return { code: -1, msg: '缺少记录ID' }

  await db.collection('anniversaries').doc(id).remove()
  return { code: 0, data: {} }
}

async function getReminders(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('anniversaries').where({ coupleId }).get()
  const now = new Date()
  const reminders = []

  res.data.forEach(item => {
    const targetDate = new Date(item.date)
    let nextDate = new Date(now.getFullYear(), targetDate.getMonth(), targetDate.getDate())
    if (item.isRepeat && nextDate < now) {
      nextDate = new Date(now.getFullYear() + 1, targetDate.getMonth(), targetDate.getDate())
    }
    const daysUntil = Math.ceil((nextDate - now) / (24 * 60 * 60 * 1000))
    if (daysUntil <= (item.remindDays || 7) && daysUntil >= 0) {
      reminders.push({ ...item, daysUntil })
    }
  })

  return { code: 0, data: reminders }
}