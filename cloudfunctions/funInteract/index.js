const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

module.exports = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const { action } = event

  // 获取 coupleId
  const coupleRes = await db.collection('couples').where({
    $or: [{ user1_openid: OPENID }, { user2_openid: OPENID }],
    status: 'bound'
  }).get()

  if (!coupleRes.data || coupleRes.data.length === 0) {
    return { code: -1, msg: '未绑定情侣' }
  }

  const couple = coupleRes.data[0]
  const coupleId = couple._id
  const isUser1 = couple.user1_openid === OPENID
  const partnerOpenid = isUser1 ? couple.user2_openid : couple.user1_openid

  try {
    switch (action) {
      case 'sendGift': {
        const { giftType } = event
        const now = new Date()
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
        await db.collection('gift_records').add({
          data: { coupleId, giftType, sentBy: OPENID, sentTo: partnerOpenid, date: dateStr, createTime: db.serverDate() }
        })
        return { code: 0, data: {} }
      }

      case 'getGiftHistory': {
        const list = await db.collection('gift_records').where({ coupleId }).orderBy('createTime', 'desc').limit(30).get()
        return { code: 0, data: { list: list.data } }
      }

      case 'addMoment': {
        const { content } = event
        const now = new Date()
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
        await db.collection('sweet_moments').add({
          data: { coupleId, openid: OPENID, content, date: dateStr, createTime: db.serverDate() }
        })
        return { code: 0, data: {} }
      }

      case 'getMoments': {
        const list = await db.collection('sweet_moments').where({ coupleId }).orderBy('createTime', 'desc').limit(30).get()
        return { code: 0, data: { list: list.data } }
      }

      case 'saveDoodle': {
        const { fileID, theme } = event
        const now = new Date()
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
        await db.collection('doodle_records').add({
          data: { coupleId, openid: OPENID, fileID, theme, date: dateStr, createTime: db.serverDate() }
        })
        return { code: 0, data: {} }
      }

      case 'getDoodles': {
        const list = await db.collection('doodle_records').where({ coupleId, openid: partnerOpenid }).orderBy('createTime', 'desc').limit(12).get()
        return { code: 0, data: { list: list.data } }
      }

      case 'getStickers': {
        const records = await db.collection('sticker_records').where({ coupleId, openid: OPENID }).get()
        const earned = records.data.map(r => r.stickerType)
        return { code: 0, data: { earned } }
      }

      case 'getTreeStatus': {
        const logs = await db.collection('tree_growth_log').where({ coupleId }).orderBy('createTime', 'desc').limit(50).get()
        let points = 0
        logs.data.forEach(l => { points += l.points || 0 })
        return { code: 0, data: { points, log: logs.data } }
      }

      default:
        return { code: -1, msg: '未知操作' }
    }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}