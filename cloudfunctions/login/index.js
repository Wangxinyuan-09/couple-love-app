// cloudfunctions/login/index.js - 登录云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  // 查询是否已有用户记录 - 先用 _openid 查
  let userRes = await db.collection('users').where({ _openid: openid }).get()
  let userId = ''

  if (userRes.data.length === 0) {
    // _openid 查不到，可能是老记录没有这个字段
    // 用 openid 字段兜底查询（兼容旧数据）
    const fallbackRes = await db.collection('users').where({ openid: openid }).limit(1).get()
    if (fallbackRes.data.length > 0) {
      // 找到了老记录，补上 _openid 字段
      userId = fallbackRes.data[0]._id
      await db.collection('users').doc(userId).update({
        data: { _openid: openid }
      })
      // 继续更新头像昵称
      if (event.nickName || event.avatarUrl) {
        await db.collection('users').doc(userId).update({
          data: {
            nickName: event.nickName || fallbackRes.data[0].nickName,
            avatarUrl: event.avatarUrl || fallbackRes.data[0].avatarUrl
          }
        })
      }
    } else {
      // 真的是新用户，创建记录
      const addRes = await db.collection('users').add({
        data: {
          _openid: openid,
          openid: openid,
          nickName: event.nickName || '',
          avatarUrl: event.avatarUrl || '',
          gender: event.gender || 0,
          createTime: db.serverDate()
        }
      })
      userId = addRes._id
    }
  } else {
    userId = userRes.data[0]._id
    // 确保 openid 字段也存在（双保险）
    if (!userRes.data[0].openid) {
      await db.collection('users').doc(userId).update({
        data: { openid: openid }
      })
    }
    // 已有用户，更新头像昵称（如有传入）
    if (event.nickName || event.avatarUrl) {
      await db.collection('users').doc(userId).update({
        data: {
          nickName: event.nickName || userRes.data[0].nickName,
          avatarUrl: event.avatarUrl || userRes.data[0].avatarUrl
        }
      })
    }
  }

  return {
    code: 0,
    data: { openid, userId }
  }
}