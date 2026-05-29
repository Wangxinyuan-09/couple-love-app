// cloudfunctions/accounting/index.js - 记账云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'add':
      return await addRecord(openid, event)
    case 'list':
      return await listRecords(openid, event)
    case 'summary':
      return await getSummary(openid, event)
    case 'delete':
      return await deleteRecord(openid, event)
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

async function addRecord(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { amount, category, remark, consumeDate } = event
  if (!amount || !category) return { code: -1, msg: '金额和分类不能为空' }

  await db.collection('accounting_records').add({
    data: {
      coupleId,
      amount: parseFloat(amount),
      category,
      remark: remark || '',
      paidBy: openid,
      consumeDate: consumeDate || db.serverDate(),
      createTime: db.serverDate()
    }
  })

  return { code: 0, data: {} }
}

async function listRecords(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { month } = event
  let query = db.collection('accounting_records').where({ coupleId })

  if (month) {
    // 按月份筛选
    const startDate = new Date(month + '-01')
    const endDate = new Date(startDate)
    endDate.setMonth(endDate.getMonth() + 1)
    query = query.where({
      coupleId,
      consumeDate: db.command.gte(startDate).and(db.command.lt(endDate))
    })
  }

  const res = await query.orderBy('createTime', 'desc').limit(100).get()
  return { code: 0, data: res.data }
}

async function getSummary(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { month } = event
  if (!month) return { code: -1, msg: '请指定月份' }

  const startDate = new Date(month + '-01')
  const endDate = new Date(startDate)
  endDate.setMonth(endDate.getMonth() + 1)

  const res = await db.collection('accounting_records').where({
    coupleId,
    consumeDate: db.command.gte(startDate).and(db.command.lt(endDate))
  }).get()

  let totalAmount = 0
  const categorySummary = {}

  res.data.forEach(record => {
    totalAmount += record.amount
    if (!categorySummary[record.category]) {
      categorySummary[record.category] = 0
    }
    categorySummary[record.category] += record.amount
  })

  return {
    code: 0,
    data: {
      totalAmount,
      categorySummary,
      recordCount: res.data.length
    }
  }
}

async function deleteRecord(openid, event) {
  const coupleId = await verifyCouple(openid)
  if (!coupleId) return { code: -1, msg: '未绑定情侣' }

  const { id } = event
  await db.collection('accounting_records').doc(id).remove()
  return { code: 0, data: {} }
}