// cloudfunctions/diary/index.js - 心情日记云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'add':
      return await addDiary(openid, event)
    case 'list':
      return await listDiaries(openid, event)
    case 'delete':
      return await deleteDiary(openid, event)
    case 'comment':
      return await addComment(openid, event)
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

async function addDiary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { content } = event
  if (!content || !content.trim()) return { code: -1, msg: '日记内容不能为空' }

  await db.collection('diaries').add({
    data: {
      coupleId,
      content: content.trim(),
      writtenBy: openid,
      createTime: db.serverDate(),
      comments: []
    }
  })

  return { code: 0, data: {} }
}

async function listDiaries(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const res = await db.collection('diaries').where({ coupleId }).orderBy('createTime', 'desc').limit(50).get()
  return { code: 0, data: res.data }
}

async function deleteDiary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  const diaryRes = await db.collection('diaries').doc(id).get()

  // 仅可删除自己发布的日记
  if (diaryRes.data.writtenBy !== openid) {
    return { code: -1, msg: '不能删除对方的日记' }
  }

  await db.collection('diaries').doc(id).remove()
  return { code: 0, data: {} }
}

async function addComment(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id, content } = event
  if (!content || !content.trim()) return { code: -1, msg: '留言内容不能为空' }

  const diaryRes = await db.collection('diaries').doc(id).get()
  const comments = diaryRes.data.comments || []
  comments.push({
    content: content.trim(),
    writtenBy: openid,
    createTime: new Date().toISOString()
  })

  await db.collection('diaries').doc(id).update({
    data: { comments }
  })

  return { code: 0, data: {} }
}