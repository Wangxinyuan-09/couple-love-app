// cloudfunctions/couple/index.js - 情侣绑定/解绑/查询云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'generateCode':
      return await generateInviteCode(openid, event.nickName, event.avatarUrl)
    case 'bind':
      return await bindByCode(openid, event.code, event.nickName, event.avatarUrl)
    case 'queryStatus':
      return await queryStatus(openid)
    case 'queryPartner':
      return await queryPartner(openid)
    case 'updateLoveStartDate':
      return await updateLoveStartDate(openid, event.loveStartDate)
    case 'updatePartnerNickName':
      return await updatePartnerNickName(openid, event.nickName)
    case 'syncProfile':
      return await syncProfile(openid, event.nickName, event.avatarUrl)
    case 'debugInfo':
      return await debugInfo(openid)
    case 'initUnbind':
      return await initUnbind(openid)
    case 'confirmUnbind':
      return await confirmUnbind(openid)
    case 'rejectUnbind':
      return await rejectUnbind(openid)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

async function getBoundCoupleInfo(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) return { coupleInfo: res1.data[0], isUser1: true }
  if (res2.data.length > 0) return { coupleInfo: res2.data[0], isUser1: false }
  return null
}

async function findUserByOpenid(targetOpenid) {
  let res = await db.collection('users').where({ _openid: targetOpenid }).limit(1).get()
  if (res.data.length > 0) return res.data[0]
  res = await db.collection('users').where({ openid: targetOpenid }).limit(1).get()
  if (res.data.length > 0) return res.data[0]
  res = await db.collection('users').limit(100).get()
  for (const user of res.data) {
    if (user._openid === targetOpenid) return user
  }
  return null
}

async function queryPartner(openid) {
  const coupleData = await getBoundCoupleInfo(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const coupleInfo = coupleData.coupleInfo
  const isUser1 = coupleData.isUser1
  const partnerOpenid = isUser1 ? coupleInfo.user2_openid : coupleInfo.user1_openid

  // 从 couples 记录构建基本信息
  let needUpdate = false
  const updateFields = {}
  const myNickName = isUser1 ? (coupleInfo.user1_nickName || '') : (coupleInfo.user2_nickName || '')
  const myAvatarUrl = isUser1 ? (coupleInfo.user1_avatarUrl || '') : (coupleInfo.user2_avatarUrl || '')
  const partnerNickName = isUser1 ? (coupleInfo.user2_nickName || '') : (coupleInfo.user1_nickName || '')
  const partnerAvatarUrl = isUser1 ? (coupleInfo.user2_avatarUrl || '') : (coupleInfo.user1_avatarUrl || '')

  // 如果 couples 记录里缺头像昵称，从 users 表补充
  if (!myNickName || !myAvatarUrl) {
    const myUser = await findUserByOpenid(openid)
    if (myUser) {
      if (!myNickName && myUser.nickName) {
        updateFields[isUser1 ? 'user1_nickName' : 'user2_nickName'] = myUser.nickName
        needUpdate = true
      }
      if (!myAvatarUrl && myUser.avatarUrl) {
        updateFields[isUser1 ? 'user1_avatarUrl' : 'user2_avatarUrl'] = myUser.avatarUrl
        needUpdate = true
      }
    }
  }
  if (!partnerNickName || !partnerAvatarUrl) {
    const partnerUser = await findUserByOpenid(partnerOpenid)
    if (partnerUser) {
      if (!partnerNickName && partnerUser.nickName) {
        updateFields[isUser1 ? 'user2_nickName' : 'user1_nickName'] = partnerUser.nickName
        needUpdate = true
      }
      if (!partnerAvatarUrl && partnerUser.avatarUrl) {
        updateFields[isUser1 ? 'user2_avatarUrl' : 'user1_avatarUrl'] = partnerUser.avatarUrl
        needUpdate = true
      }
    }
  }

  if (needUpdate) {
    await db.collection('couples').doc(coupleInfo._id).update({ data: updateFields })
  }

  // 用云函数管理员权限把 cloud:// 头像转成临时公开链接
  const tempUpdate = {}
  const u1Avatar = updateFields.user1_avatarUrl || coupleInfo.user1_avatarUrl || ''
  const u2Avatar = updateFields.user2_avatarUrl || coupleInfo.user2_avatarUrl || ''

  if (!coupleInfo.user1_avatarTempUrl && u1Avatar.startsWith('cloud://')) {
    try {
      const r = await cloud.getTempFileURL({ fileList: [u1Avatar] })
      if (r.fileList && r.fileList[0] && r.fileList[0].status === 0) {
        tempUpdate.user1_avatarTempUrl = r.fileList[0].tempFileURL
      }
    } catch (e) {}
  }
  if (!coupleInfo.user2_avatarTempUrl && u2Avatar.startsWith('cloud://')) {
    try {
      const r = await cloud.getTempFileURL({ fileList: [u2Avatar] })
      if (r.fileList && r.fileList[0] && r.fileList[0].status === 0) {
        tempUpdate.user2_avatarTempUrl = r.fileList[0].tempFileURL
      }
    } catch (e) {}
  }
  if (Object.keys(tempUpdate).length > 0) {
    await db.collection('couples').doc(coupleInfo._id).update({ data: tempUpdate })
  }

  // 合并所有来源，优先用临时公开链接
  const finalMyNickName = updateFields[isUser1 ? 'user1_nickName' : 'user2_nickName'] || myNickName
  const finalMyAvatarUrl = tempUpdate[isUser1 ? 'user1_avatarTempUrl' : 'user2_avatarTempUrl'] || coupleInfo[isUser1 ? 'user1_avatarTempUrl' : 'user2_avatarTempUrl'] || updateFields[isUser1 ? 'user1_avatarUrl' : 'user2_avatarUrl'] || myAvatarUrl
  const finalPartnerNickName = updateFields[isUser1 ? 'user2_nickName' : 'user1_nickName'] || partnerNickName
  const finalPartnerAvatarUrl = tempUpdate[isUser1 ? 'user2_avatarTempUrl' : 'user1_avatarTempUrl'] || coupleInfo[isUser1 ? 'user2_avatarTempUrl' : 'user1_avatarTempUrl'] || updateFields[isUser1 ? 'user2_avatarUrl' : 'user1_avatarUrl'] || partnerAvatarUrl

  const myInfo = { openid, nickName: finalMyNickName, avatarUrl: finalMyAvatarUrl }
  const partnerInfo = { openid: partnerOpenid, nickName: finalPartnerNickName, avatarUrl: finalPartnerAvatarUrl }

  const partnerNickNameKey = isUser1 ? 'user1_partnerNickName' : 'user2_partnerNickName'
  const customPartnerNickName = coupleInfo[partnerNickNameKey] || ''
  if (customPartnerNickName) {
    partnerInfo.customNickName = customPartnerNickName
  }

  return {
    code: 0,
    data: { partnerInfo, myInfo, coupleInfo }
  }
}

async function debugInfo(openid) {
  const coupleData = await getBoundCoupleInfo(openid)
  const coupleFields = coupleData ? Object.keys(coupleData.coupleInfo) : []
  const myUser = await findUserByOpenid(openid)
  const partnerOpenid = coupleData ? (coupleData.isUser1 ? coupleData.coupleInfo.user2_openid : coupleData.coupleInfo.user1_openid) : ''
  const partnerUser = partnerOpenid ? await findUserByOpenid(partnerOpenid) : null

  return {
    code: 0,
    data: {
      myOpenid: openid,
      partnerOpenid,
      isUser1: coupleData ? coupleData.isUser1 : null,
      coupleRecordFields: coupleFields,
      coupleId: coupleData ? coupleData.coupleInfo._id : null,
      myUserFound: !!myUser,
      myUserNickName: myUser ? myUser.nickName : null,
      myUserAvatarUrl: myUser ? myUser.avatarUrl : null,
      partnerUserFound: !!partnerUser,
      partnerUserNickName: partnerUser ? partnerUser.nickName : null,
      partnerUserAvatarUrl: partnerUser ? partnerUser.avatarUrl : null,
    }
  }
}

async function generateInviteCode(openid, nickName, avatarUrl) {
  const boundRes = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const boundRes2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (boundRes.data.length > 0 || boundRes2.data.length > 0) return { code: -1, msg: '您已绑定，无法再次发起绑定' }

  const existingRes = await db.collection('couples').where({ status: 'pending', user1_openid: openid }).get()
  if (existingRes.data.length > 0) {
    await db.collection('couples').doc(existingRes.data[0]._id).update({
      data: { user1_nickName: nickName || '', user1_avatarUrl: avatarUrl || '' }
    })
    return { code: 0, data: { inviteCode: existingRes.data[0].inviteCode, coupleId: existingRes.data[0]._id } }
  }

  let code = ''
  let exists = true
  while (exists) {
    code = Math.floor(100000 + Math.random() * 900000).toString()
    const codeRes = await db.collection('couples').where({ inviteCode: code }).count()
    exists = codeRes.total > 0
  }

  const addRes = await db.collection('couples').add({
    data: {
      user1_openid: openid,
      user1_nickName: nickName || '',
      user1_avatarUrl: avatarUrl || '',
      user2_openid: '',
      user2_nickName: '',
      user2_avatarUrl: '',
      inviteCode: code,
      status: 'pending',
      bindDate: null,
      unbindInitiator: '',
      createTime: db.serverDate()
    }
  })
  return { code: 0, data: { inviteCode: code, coupleId: addRes } }
}

async function bindByCode(openid, code, nickName, avatarUrl) {
  if (!code) return { code: -1, msg: '邀请码不能为空' }
  const boundRes = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const boundRes2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (boundRes.data.length > 0 || boundRes2.data.length > 0) return { code: -1, msg: '您已绑定，无法再次绑定' }

  const codeRes = await db.collection('couples').where({ inviteCode: code, status: 'pending' }).get()
  if (codeRes.data.length === 0) return { code: -1, msg: '邀请码无效或已过期' }
  if (codeRes.data[0].user1_openid === openid) return { code: -1, msg: '不能绑定自己发出的邀请码' }

  await db.collection('couples').doc(codeRes.data[0]._id).update({
    data: {
      user2_openid: openid,
      user2_nickName: nickName || '',
      user2_avatarUrl: avatarUrl || '',
      status: 'bound',
      bindDate: db.serverDate(),
      inviteCode: ''
    }
  })
  return { code: 0, data: { coupleId: codeRes.data[0]._id } }
}

async function queryStatus(openid) {
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  const pending1 = await db.collection('couples').where({ status: 'pending', user1_openid: openid }).get()
  const unbinding1 = await db.collection('couples').where({ status: 'unbinding', user1_openid: openid }).get()
  const unbinding2 = await db.collection('couples').where({ status: 'unbinding', user2_openid: openid }).get()

  if (res1.data.length > 0) return { code: 0, data: { status: 'bound', coupleInfo: res1.data[0] } }
  if (res2.data.length > 0) return { code: 0, data: { status: 'bound', coupleInfo: res2.data[0] } }
  if (pending1.data.length > 0) return { code: 0, data: { status: 'pending', coupleInfo: pending1.data[0] } }
  if (unbinding1.data.length > 0) return { code: 0, data: { status: 'unbinding', coupleInfo: unbinding1.data[0] } }
  if (unbinding2.data.length > 0) return { code: 0, data: { status: 'unbinding', coupleInfo: unbinding2.data[0] } }
  return { code: 0, data: { status: 'none' } }
}

async function syncProfile(openid, nickName, avatarUrl) {
  const coupleData = await getBoundCoupleInfo(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const updateData = {}
  if (coupleData.isUser1) {
    if (nickName) updateData.user1_nickName = nickName
    if (avatarUrl) updateData.user1_avatarUrl = avatarUrl
  } else {
    if (nickName) updateData.user2_nickName = nickName
    if (avatarUrl) updateData.user2_avatarUrl = avatarUrl
  }

  if (avatarUrl && avatarUrl.startsWith('cloud://')) {
    try {
      const tempUrlRes = await cloud.getTempFileURL({ fileList: [avatarUrl] })
      if (tempUrlRes.fileList && tempUrlRes.fileList[0] && tempUrlRes.fileList[0].status === 0) {
        const tempKey = coupleData.isUser1 ? 'user1_avatarTempUrl' : 'user2_avatarTempUrl'
        updateData[tempKey] = tempUrlRes.fileList[0].tempFileURL
      }
    } catch (e) {}
  }

  if (Object.keys(updateData).length > 0) {
    await db.collection('couples').doc(coupleData.coupleInfo._id).update({ data: updateData })
  }
  return { code: 0, data: {} }
}

async function initUnbind(openid) {
  let coupleId = ''
  const res1 = await db.collection('couples').where({ status: 'bound', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'bound', user2_openid: openid }).get()
  if (res1.data.length > 0) { coupleId = res1.data[0]._id }
  else if (res2.data.length > 0) { coupleId = res2.data[0]._id }
  else return { code: -1, msg: '您当前未绑定' }

  await db.collection('couples').doc(coupleId).update({ data: { status: 'unbinding', unbindInitiator: openid } })
  return { code: 0, data: { coupleId } }
}

async function confirmUnbind(openid) {
  const res1 = await db.collection('couples').where({ status: 'unbinding', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'unbinding', user2_openid: openid }).get()
  let coupleId = ''
  if (res1.data.length > 0) { coupleId = res1.data[0]._id; if (res1.data[0].unbindInitiator === openid) return { code: -1, msg: '您不能确认自己发起的解绑' } }
  else if (res2.data.length > 0) { coupleId = res2.data[0]._id; if (res2.data[0].unbindInitiator === openid) return { code: -1, msg: '您不能确认自己发起的解绑' } }
  else return { code: -1, msg: '没有待确认的解绑请求' }

  await db.collection('couples').doc(coupleId).update({ data: { status: 'unbound', unbindConfirmTime: db.serverDate() } })
  return { code: 0, data: { coupleId } }
}

async function rejectUnbind(openid) {
  const res1 = await db.collection('couples').where({ status: 'unbinding', user1_openid: openid }).get()
  const res2 = await db.collection('couples').where({ status: 'unbinding', user2_openid: openid }).get()
  let coupleId = ''
  if (res1.data.length > 0) { coupleId = res1.data[0]._id; if (res1.data[0].unbindInitiator === openid) return { code: -1, msg: '您不能拒绝自己发起的解绑，请撤回' } }
  else if (res2.data.length > 0) { coupleId = res2.data[0]._id; if (res2.data[0].unbindInitiator === openid) return { code: -1, msg: '您不能拒绝自己发起的解绑，请撤回' } }
  else return { code: -1, msg: '没有待处理的解绑请求' }

  await db.collection('couples').doc(coupleId).update({ data: { status: 'bound', unbindInitiator: '' } })
  return { code: 0, data: { coupleId } }
}

async function updateLoveStartDate(openid, loveStartDate) {
  if (!loveStartDate) return { code: -1, msg: '日期不能为空' }
  const coupleData = await getBoundCoupleInfo(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }
  await db.collection('couples').doc(coupleData.coupleInfo._id).update({
    data: { loveStartDate }
  })
  return { code: 0, data: {} }
}

async function updatePartnerNickName(openid, nickName) {
  const coupleData = await getBoundCoupleInfo(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }
  const key = coupleData.isUser1 ? 'user1_partnerNickName' : 'user2_partnerNickName'
  await db.collection('couples').doc(coupleData.coupleInfo._id).update({
    data: { [key]: nickName }
  })
  return { code: 0, data: {} }
}