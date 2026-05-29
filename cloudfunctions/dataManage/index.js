// cloudfunctions/dataManage/index.js - 数据清空管理云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action, dataType } = event

  switch (action) {
    case 'clearAlbum':
      return await clearAlbum(openid)
    case 'clearWishlist':
      return await clearWishlist(openid)
    case 'clearCheckin':
      return await clearCheckin(openid)
    case 'clearOrders':
      return await clearOrders(openid)
    case 'clearChat':
      return await clearChat(openid)
    case 'clearDiary':
      return await clearDiary(openid)
    case 'clearAccounting':
      return await clearAccounting(openid)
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

async function clearCollection(coupleId, collectionName) {
  const res = await db.collection(collectionName).where({ coupleId }).get()
  const deletePromises = res.data.map(item =>
    db.collection(collectionName).doc(item._id).remove()
  )
  await Promise.all(deletePromises)

  // 如果超过批量限制，可能需要多次删除
  if (res.data.length >= 20) {
    await clearCollection(coupleId, collectionName)
  }
}

async function clearAlbum(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  // 先获取所有图片fileID，删除云存储
  const res = await db.collection('album_images').where({ coupleId }).get()
  const fileIDs = res.data.map(item => item.fileID).filter(id => id)
  if (fileIDs.length > 0) {
    try {
      await cloud.deleteFile({ fileList: fileIDs })
    } catch (e) {
      console.error('删除云存储文件失败', e)
    }
  }

  await clearCollection(coupleId, 'album_images')
  return { code: 0, data: {} }
}

async function clearWishlist(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'wish_lists')
  return { code: 0, data: {} }
}

async function clearCheckin(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'daily_checks')
  return { code: 0, data: {} }
}

async function clearOrders(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'wish_orders')
  return { code: 0, data: {} }
}

async function clearChat(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'chat_messages')
  return { code: 0, data: {} }
}

async function clearDiary(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'diaries')
  return { code: 0, data: {} }
}

async function clearAccounting(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }
  await clearCollection(coupleId, 'accounting_records')
  return { code: 0, data: {} }
}