// cloudfunctions/album/index.js - 相册云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'list':
      return await listImages(openid)
    case 'delete':
      return await deleteImage(openid, event)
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

async function listImages(openid) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('album_images').where({ coupleId }).orderBy('createTime', 'desc').get()
  return { code: 0, data: res.data }
}

async function deleteImage(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id, fileID } = event
  if (!id) return { code: -1, msg: '缺少图片ID' }

  // 删除云存储文件
  if (fileID) {
    try {
      await cloud.deleteFile({ fileList: [fileID] })
    } catch (e) {
      console.error('删除云存储文件失败', e)
    }
  }

  // 删除数据库记录
  await db.collection('album_images').doc(id).remove()
  return { code: 0, data: {} }
}