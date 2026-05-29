// cloudfunctions/timeline/index.js - 恋爱时间轴云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'add':
      return await addEvent(openid, event)
    case 'list':
      return await listEvents(openid)
    case 'delete':
      return await deleteEvent(openid, event)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

async function getCoupleId(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return res1.data[0]._id
  if (res2.data.length > 0) return res2.data[0]._id
  return null
}

async function addEvent(openid, event) {
  const coupleId = await getCoupleId(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { title, date, description } = event
  if (!title || !date) return { code: -1, msg: '名称和日期不能为空' }

  await db.collection('timeline_events').add({
    data: {
      coupleId,
      title,
      date,
      description: description || '',
      createdBy: openid,
      isAuto: false,
      createTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function listEvents(openid) {
  const coupleId = await getCoupleId(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('timeline_events').where({ coupleId }).orderBy('date', 'desc').get()

  // 添加自动事件（绑定日和恋爱起始日）
  const coupleRes = await db.collection('couples').doc(coupleId).get()
  const coupleData = coupleRes.data
  const autoEvents = []

  if (coupleData.bindDate) {
    autoEvents.push({
      _id: 'auto_bind',
      title: '🎀 我们在一起了',
      date: coupleData.loveStartDate || coupleData.bindDate,
      description: '缘分让我们相遇',
      isAuto: true
    })
  }

  const allEvents = [...res.data, ...autoEvents]
  allEvents.sort((a, b) => new Date(b.date) - new Date(a.date))

  return { code: 0, data: allEvents }
}

async function deleteEvent(openid, event) {
  const coupleId = await getCoupleId(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  if (!id) return { code: -1, msg: '缺少ID' }

  await db.collection('timeline_events').doc(id).remove()
  return { code: 0, data: {} }
}