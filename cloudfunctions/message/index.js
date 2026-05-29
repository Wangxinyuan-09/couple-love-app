// cloudfunctions/message/index.js - 订阅消息推送云函数
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { action, touser, templateId, data, page } = event

  if (action === 'send') {
    try {
      const result = await cloud.openapi.subscribeMessage.send({
        touser,
        templateId,
        page: page || '',
        data
      })
      return { code: 0, data: result }
    } catch (err) {
      console.error('发送订阅消息失败', err)
      return { code: -1, msg: '发送失败', error: err }
    }
  }

  return { code: -1, msg: '未知操作' }
}