// cloudfunctions/wishorder/index.js - 心愿点单云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'create':
      return await createOrder(openid, event)
    case 'list':
      return await listOrders(openid)
    case 'accept':
      return await acceptOrder(openid, event)
    case 'reject':
      return await rejectOrder(openid, event)
    case 'complete':
      return await completeOrder(openid, event)
    case 'revoke':
      return await revokeOrder(openid, event)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

async function verifyCouple(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return { coupleId: res1.data[0]._id, coupleInfo: res1.data[0] }
  if (res2.data.length > 0) return { coupleId: res2.data[0]._id, coupleInfo: res2.data[0] }
  return null
}

async function createOrder(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { content, isCustom } = event
  if (!content) return { code: -1, msg: '心愿内容不能为空' }

  await db.collection('wish_orders').add({
    data: {
      coupleId: coupleData.coupleId,
      content,
      isCustom: isCustom || false,
      createdBy: openid,
      status: 'pending',
      respondedBy: '',
      respondTime: null,
      completeTime: null,
      createTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function listOrders(openid) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('wish_orders').where({
    coupleId: coupleData.coupleId
  }).orderBy('createTime', 'desc').limit(100).get()

  return { code: 0, data: res.data }
}

async function acceptOrder(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  const orderRes = await db.collection('wish_orders').doc(id).get()
  if (orderRes.data.status !== 'pending') return { code: -1, msg: '订单状态不可操作' }
  if (orderRes.data.createdBy === openid) return { code: -1, msg: '不能接自己的订单' }

  await db.collection('wish_orders').doc(id).update({
    data: {
      status: 'accepted',
      respondedBy: openid,
      respondTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function rejectOrder(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  const orderRes = await db.collection('wish_orders').doc(id).get()
  if (orderRes.data.status !== 'pending') return { code: -1, msg: '订单状态不可操作' }
  if (orderRes.data.createdBy === openid) return { code: -1, msg: '不能拒绝自己的订单' }

  await db.collection('wish_orders').doc(id).update({
    data: {
      status: 'rejected',
      respondedBy: openid,
      respondTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function completeOrder(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  const orderRes = await db.collection('wish_orders').doc(id).get()
  if (orderRes.data.status !== 'accepted') return { code: -1, msg: '订单状态不可完成' }

  await db.collection('wish_orders').doc(id).update({
    data: {
      status: 'completed',
      completeTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function revokeOrder(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  const orderRes = await db.collection('wish_orders').doc(id).get()
  if (orderRes.data.status !== 'pending') return { code: -1, msg: '仅待回应订单可撤回' }
  if (orderRes.data.createdBy !== openid) return { code: -1, msg: '仅发起方可撤回' }

  await db.collection('wish_orders').doc(id).remove()
  return { code: 0, data: {} }
}