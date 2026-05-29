// cloudfunctions/chat/index.js - 聊天消息云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'send':
      return await sendMessage(openid, event)
    case 'list':
      return await listMessages(openid, event)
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

async function sendMessage(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { content } = event
  if (!content || !content.trim()) return { code: -1, msg: '消息内容不能为空' }

  await db.collection('chat_messages').add({
    data: {
      coupleId,
      content: content.trim(),
      sentBy: openid,
      createTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function listMessages(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { lastTime, limit } = event
  let query = db.collection('chat_messages').where({ coupleId })

  if (lastTime) {
    query = query.where({ coupleId, createTime: db.command.lt(new Date(lastTime)) })
  }

  const res = await query.orderBy('createTime', 'desc').limit(limit || 20).get()
  return { code: 0, data: res.data.reverse() }
}