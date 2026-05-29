const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

module.exports = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const { action } = event

  const coupleRes = await db.collection('couples').where({
    $or: [{ user1: OPENID }, { user2: OPENID }]
  }).get()

  if (!coupleRes.data || coupleRes.data.length === 0) {
    return { code: -1, msg: '未绑定情侣' }
  }

  const couple = coupleRes.data[0]
  const coupleId = couple._id
  const partnerOpenid = OPENID === couple.user1 ? couple.user2 : couple.user1

  try {
    switch (action) {
      // ===== 石头剪刀布 =====
      case 'rpsSubmit': {
        const { choice } = event
        // 查找当前未完成的回合
        const existing = await db.collection('game_records').where({
          coupleId, gameId: 'rps', completed: false
        }).orderBy('createTime', 'desc').limit(1).get()

        if (existing.data.length === 0) {
          // 新建回合
          const addRes = await db.collection('game_records').add({
            data: {
              coupleId, gameId: 'rps',
              user1Choice: OPENID === couple.user1 ? choice : null,
              user2Choice: OPENID === couple.user2 ? choice : null,
              user1Openid: couple.user1,
              user2Openid: couple.user2,
              completed: false,
              createTime: db.serverDate()
            }
          })
          return { code: 0, data: { waiting: true, roundId: addRes._id } }
        }

        const round = existing.data[0]
        // 对方已出拳，补上自己的
        const updateData = {}
        if (OPENID === couple.user1 && !round.user1Choice) {
          updateData.user1Choice = choice
        } else if (OPENID === couple.user2 && !round.user2Choice) {
          updateData.user2Choice = choice
        } else {
          return { code: -1, msg: '你已经出过拳了' }
        }

        // 检查是否两人都出了
        const u1 = OPENID === couple.user1 ? choice : round.user1Choice
        const u2 = OPENID === couple.user2 ? choice : round.user2Choice

        if (u1 && u2) {
          const result = judgeRPS(u1, u2)
          const myResult = OPENID === couple.user1 ? result.user1 : result.user2
          updateData.completed = true
          updateData.result = myResult
          await db.collection('game_records').doc(round._id).update({ data: updateData })

          const partnerChoice = OPENID === couple.user1 ? u2 : u1
          const resultText = myResult === 'win' ? '🎉 你赢了！' : myResult === 'lose' ? '😢 你输了～' : '🤝 平局！'
          return { code: 0, data: { completed: true, partnerChoice, result: myResult, resultText } }
        }

        await db.collection('game_records').doc(round._id).update({ data: updateData })
        return { code: 0, data: { waiting: true, roundId: round._id } }
      }

      // ===== 猜数字 =====
      case 'guessSetNumber': {
        const { secretNumber } = event
        await db.collection('game_records').add({
          data: {
            coupleId, gameId: 'guessNum',
            setterOpenid: OPENID,
            secretNumber,
            guesses: [],
            completed: false,
            createTime: db.serverDate()
          }
        })
        return { code: 0, data: {} }
      }

      case 'guessGetRound': {
        const round = await db.collection('game_records').where({
          coupleId, gameId: 'guessNum', setterOpenid: partnerOpenid, completed: false
        }).orderBy('createTime', 'desc').limit(1).get()
        if (round.data.length > 0) {
          return { code: 0, data: { round: round.data[0] } }
        }
        return { code: 0, data: { round: null } }
      }

      case 'guessSubmit': {
        const { guessNumber } = event
        const round = await db.collection('game_records').where({
          coupleId, gameId: 'guessNum', setterOpenid: partnerOpenid, completed: false
        }).orderBy('createTime', 'desc').limit(1).get()

        if (round.data.length === 0) {
          return { code: -1, msg: '对方还没有出题' }
        }

        const r = round.data[0]
        const result = guessNumber > r.secretNumber ? 'lower' : guessNumber < r.secretNumber ? 'higher' : 'correct'
        const guesses = [...(r.guesses || []), { openid: OPENID, number: guessNumber, result }]
        const updateData = { guesses }
        if (result === 'correct') {
          updateData.completed = true
        }
        await db.collection('game_records').doc(r._id).update({ data: updateData })
        return { code: 0, data: { result } }
      }

      // ===== 默契猜词 =====
      case 'wordSetTarget': {
        const { category, targetWord } = event
        await db.collection('game_records').add({
          data: {
            coupleId, gameId: 'wordGuess',
            category, targetWord,
            setterOpenid: OPENID,
            completed: false,
            createTime: db.serverDate()
          }
        })
        return { code: 0, data: {} }
      }

      case 'wordGuess': {
        const { guess } = event
        const round = await db.collection('game_records').where({
          coupleId, gameId: 'wordGuess', setterOpenid: partnerOpenid, completed: false
        }).orderBy('createTime', 'desc').limit(1).get()

        if (round.data.length === 0) {
          return { code: -1, msg: '对方还没有选词' }
        }

        const r = round.data[0]
        const result = guess === r.targetWord ? 'correct' : 'wrong'
        if (result === 'correct') {
          await db.collection('game_records').doc(r._id).update({ data: { completed: true } })
        }
        return { code: 0, data: { result } }
      }

      // ===== 历史记录 =====
      case 'gameHistory': {
        const list = await db.collection('game_records').where({
          coupleId, completed: true
        }).orderBy('createTime', 'desc').limit(10).get()

        const gameNames = { rps: '石头剪刀布', guessNum: '猜数字', wordGuess: '默契猜词' }
        const gameIcons = { rps: '✊', guessNum: '🔢', wordGuess: '💬' }
        const records = list.data.map(r => {
          let resultText = ''
          if (r.gameId === 'rps') {
            const myResult = OPENID === r.user1Openid ? r.result : (r.result === 'win' ? 'lose' : r.result === 'lose' ? 'win' : 'draw')
            resultText = myResult === 'win' ? '胜利' : myResult === 'lose' ? '失败' : '平局'
          } else if (r.gameId === 'guessNum') {
            resultText = `猜了${r.guesses ? r.guesses.length : 0}次`
          } else {
            resultText = '完成'
          }
          const date = r.createTime ? new Date(r.createTime) : new Date()
          return {
            _id: r._id,
            icon: gameIcons[r.gameId] || '🎮',
            gameName: gameNames[r.gameId] || r.gameId,
            resultText,
            date: `${date.getMonth()+1}/${date.getDate()}`
          }
        })
        return { code: 0, data: { list: records } }
      }

      default:
        return { code: -1, msg: '未知操作' }
    }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

function judgeRPS(u1, u2) {
  if (u1 === u2) return { user1: 'draw', user2: 'draw' }
  const wins = { rock: 'scissors', scissors: 'paper', paper: 'rock' }
  if (wins[u1] === u2) return { user1: 'win', user2: 'lose' }
  return { user1: 'lose', user2: 'win' }
}