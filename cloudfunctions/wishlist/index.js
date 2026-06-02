// cloudfunctions/wishlist/index.js - 愿望清单云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'add':
      return await addItem(openid, event)
    case 'list':
      return await listItems(openid)
    case 'complete':
      return await completeItem(openid, event)
    case 'update':
      return await updateItem(openid, event)
    case 'delete':
      return await deleteItem(openid, event)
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

async function addItem(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { content } = event
  if (!content) return { code: -1, msg: '内容不能为空' }

  await db.collection('wish_lists').add({
    data: {
      coupleId,
      content,
      isCompleted: false,
      createdBy: openid,
      createTime: db.serverDate(),
      completedTime: null
    }
  })

  return { code: 0, data: {} }
}

async function listItems(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('wish_lists').where({ coupleId }).orderBy('createTime', 'desc').get()
  // 返回原始数据，时间格式化由客户端根据用户本地时区处理
  return { code: 0, data: res.data }
}

async function completeItem(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id, isCompleted } = event
  await db.collection('wish_lists').doc(id).update({
    data: {
      isCompleted: isCompleted !== undefined ? isCompleted : true,
      completedTime: isCompleted ? db.serverDate() : null
    }
  })

  return { code: 0, data: {} }
}

async function updateItem(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id, content } = event
  await db.collection('wish_lists').doc(id).update({ data: { content } })
  return { code: 0, data: {} }
}

async function deleteItem(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  await db.collection('wish_lists').doc(id).remove()
  return { code: 0, data: {} }
}