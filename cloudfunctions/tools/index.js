// cloudfunctions/tools/index.js - 默契问答+随机抽签云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  switch (action) {
    case 'submitQuiz':
      return await submitQuiz(openid, event)
    case 'getQuizResult':
      return await getQuizResult(openid)
    case 'draw':
      return await drawLottery(event)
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

async function submitQuiz(openid, event) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  const { answers } = event
  if (!answers || answers.length === 0) return { code: -1, msg: '答案不能为空' }

  // 查询是否已有答题记录
  const existRes = await db.collection('quiz_answers').where({
    coupleId: coupleData.coupleId, openid
  }).get()

  if (existRes.data.length > 0) {
    // 更新答题记录
    await db.collection('quiz_answers').doc(existRes.data[0]._id).update({
      data: { answers, createTime: db.serverDate() }
    })
  } else {
    // 新增答题记录
    await db.collection('quiz_answers').add({
      data: {
        coupleId: coupleData.coupleId,
        openid,
        answers,
        createTime: db.serverDate()
      }
    })
  }

  return { code: 0, data: {} }
}

async function getQuizResult(openid) {
  const coupleData = await verifyCouple(openid)
  if (!coupleData) return { code: -1, msg: '未绑定情侣' }

  // 查询双方答题记录
  const myRes = await db.collection('quiz_answers').where({
    coupleId: coupleData.coupleId, openid
  }).get()

  const partnerOpenid = coupleData.coupleInfo.user1_openid === openid
    ? coupleData.coupleInfo.user2_openid
    : coupleData.coupleInfo.user1_openid

  const partnerRes = await db.collection('quiz_answers').where({
    coupleId: coupleData.coupleId, openid: partnerOpenid
  }).get()

  if (myRes.data.length === 0 || partnerRes.data.length === 0) {
    return { code: 0, data: { myAnswers: myRes.data[0]?.answers || null, partnerAnswers: partnerRes.data[0]?.answers || null, score: null, completed: false } }
  }

  // 计算默契分数
  const myAnswers = myRes.data[0].answers
  const partnerAnswers = partnerRes.data[0].answers
  let matchCount = 0
  const total = Math.min(myAnswers.length, partnerAnswers.length)

  for (let i = 0; i < total; i++) {
    if (myAnswers[i] === partnerAnswers[i]) {
      matchCount++
    }
  }

  const score = Math.round((matchCount / total) * 100)

  return {
    code: 0,
    data: {
      myAnswers,
      partnerAnswers,
      score,
      matchCount,
      total,
      completed: true
    }
  }
}

// 随机抽签
async function drawLottery(event) {
  const { poolType } = event
  const pools = {
    datePlace: ['电影院', '咖啡厅', '公园散步', '游乐场', '美术馆', '海边', '书店', '商场逛街', '温泉', '屋顶看星星', '烧烤摊', '植物园', '夜市', '湖边骑行', '甜品店'],
    dinnerChoice: ['火锅', '烤肉', '日料寿司', '意大利面', '中式炒菜', '麻辣烫', '海鲜大餐', '披萨', '韩式拌饭', '粤式点心', '兰州拉面', '泰式料理', '串串香', '素食轻餐', '湘菜'],
    houseworkAssign: ['洗碗', '拖地', '做饭', '晾衣服', '倒垃圾', '擦桌子', '收拾客厅', '洗衣服', '浇花', '整理衣柜', '买菜', '擦窗户', '刷马桶', '换床单', '清理冰箱']
  }

  const pool = pools[poolType]
  if (!pool) return { code: -1, msg: '无效的抽签类型' }

  const result = pool[Math.floor(Math.random() * pool.length)]
  return { code: 0, data: { result, poolType } }
}