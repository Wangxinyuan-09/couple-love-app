// pages/tools/tools.js
const { QUIZ_QUESTIONS, LOVE_THERMO_QUESTIONS, PERSONALITY_COLOR_QUESTIONS, COLOR_PROFILES } = require('../../utils/constants.js')

Page({
  data: {
    // 默契问答
    quizStep: 'start',
    questions: QUIZ_QUESTIONS,
    currentQ: 0,
    myAnswers: [],
    hasAnswered: false,
    quizResult: { score: 0, matchCount: 0, total: 0 },
    // 随机抽签
    drawResult: '',
    // 爱情温度计
    thermoStep: 'idle',
    thermoQuestions: LOVE_THERMO_QUESTIONS,
    thermoCurrentQ: 0,
    thermoAnswers: new Array(5).fill(-1),
    thermoScore: 0,
    // 性格配色
    colorStep: 'idle',
    colorQuestions: PERSONALITY_COLOR_QUESTIONS,
    colorCurrentQ: 0,
    colorAnswers: new Array(8).fill(-1),
    colorResult: null
  },

  onLoad() {
    this.checkHasAnswered()
  },

  // 检查是否已答题
  checkHasAnswered() {
    wx.cloud.callFunction({
      name: 'tools',
      data: { action: 'getQuizResult' },
      success: (res) => {
        if (res.result.code === 0 && res.result.data.myAnswers) {
          this.setData({ hasAnswered: true })
        }
      }
    })
  },

  // 开始答题
  startQuiz() {
    this.setData({
      quizStep: 'answering',
      currentQ: 0,
      myAnswers: new Array(20).fill(-1)
    })
  },

  // 选择答案
  selectAnswer(e) {
    const index = e.currentTarget.dataset.index
    const answers = this.data.myAnswers
    answers[this.data.currentQ] = index
    this.setData({ myAnswers: answers })
  },

  // 上一题
  prevQuestion() {
    if (this.data.currentQ > 0) {
      this.setData({ currentQ: this.data.currentQ - 1 })
    }
  },

  // 下一题/提交
  nextQuestion() {
    if (this.data.myAnswers[this.data.currentQ] === -1) {
      wx.showToast({ title: '请先选择答案', icon: 'none' })
      return
    }
    if (this.data.currentQ < 19) {
      this.setData({ currentQ: this.data.currentQ + 1 })
    } else {
      this.submitQuiz()
    }
  },

  // 提交答题
  submitQuiz() {
    wx.showLoading({ title: '提交中...' })
    wx.cloud.callFunction({
      name: 'tools',
      data: {
        action: 'submitQuiz',
        answers: this.data.myAnswers
      },
      success: () => {
        wx.hideLoading()
        this.setData({ hasAnswered: true })
        this.viewQuizResult()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '提交失败', icon: 'error' })
      }
    })
  },

  // 查看结果
  viewQuizResult() {
    wx.showLoading({ title: '计算中...' })
    wx.cloud.callFunction({
      name: 'tools',
      data: { action: 'getQuizResult' },
      success: (res) => {
        wx.hideLoading()
        if (res.result.code === 0) {
          const data = res.result.data
          if (data.completed) {
            this.setData({
              quizStep: 'result',
              quizResult: {
                score: data.score,
                matchCount: data.matchCount,
                total: data.total
              }
            })
          } else {
            wx.showToast({ title: '对方还未答题哦', icon: 'none' })
            this.setData({ quizStep: 'start' })
          }
        }
      }
    })
  },

  // 随机抽签
  drawLottery(e) {
    const poolType = e.currentTarget.dataset.type
    wx.cloud.callFunction({
      name: 'tools',
      data: { action: 'draw', poolType },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({ drawResult: res.result.data.result })
        }
      }
    })
  },

  // ===== 爱情温度计 =====
  startLoveThermo() {
    this.setData({
      thermoStep: 'answering',
      thermoCurrentQ: 0,
      thermoAnswers: new Array(5).fill(-1),
      thermoScore: 0
    })
  },

  selectThermoAnswer(e) {
    const index = e.currentTarget.dataset.index
    const answers = this.data.thermoAnswers
    answers[this.data.thermoCurrentQ] = index
    this.setData({ thermoAnswers: answers })
  },

  prevThermoQuestion() {
    if (this.data.thermoCurrentQ > 0) {
      this.setData({ thermoCurrentQ: this.data.thermoCurrentQ - 1 })
    }
  },

  nextThermoQuestion() {
    if (this.data.thermoAnswers[this.data.thermoCurrentQ] === -1) {
      wx.showToast({ title: '请先选择答案', icon: 'none' })
      return
    }
    if (this.data.thermoCurrentQ < 4) {
      this.setData({ thermoCurrentQ: this.data.thermoCurrentQ + 1 })
    } else {
      this.submitLoveThermo()
    }
  },

  submitLoveThermo() {
    let score = 0
    this.data.thermoAnswers.forEach((ans, i) => {
      if (ans >= 0) {
        score += LOVE_THERMO_QUESTIONS[i].scores[ans]
      }
    })
    this.setData({ thermoStep: 'result', thermoScore: score })
  },

  // ===== 性格配色 =====
  startColorTest() {
    this.setData({
      colorStep: 'answering',
      colorCurrentQ: 0,
      colorAnswers: new Array(8).fill(-1),
      colorResult: null
    })
  },

  selectColorAnswer(e) {
    const index = e.currentTarget.dataset.index
    const answers = this.data.colorAnswers
    answers[this.data.colorCurrentQ] = index
    this.setData({ colorAnswers: answers })
  },

  prevColorQuestion() {
    if (this.data.colorCurrentQ > 0) {
      this.setData({ colorCurrentQ: this.data.colorCurrentQ - 1 })
    }
  },

  nextColorQuestion() {
    if (this.data.colorAnswers[this.data.colorCurrentQ] === -1) {
      wx.showToast({ title: '请先选择答案', icon: 'none' })
      return
    }
    if (this.data.colorCurrentQ < 7) {
      this.setData({ colorCurrentQ: this.data.colorCurrentQ + 1 })
    } else {
      this.submitColorTest()
    }
  },

  submitColorTest() {
    // 计算最倾向的颜色
    const colorCount = { pink: 0, blue: 0, green: 0, yellow: 0 }
    this.data.colorAnswers.forEach((ans, i) => {
      if (ans >= 0) {
        const color = PERSONALITY_COLOR_QUESTIONS[i].colors[ans]
        colorCount[color]++
      }
    })
    let maxColor = 'pink'
    let maxCount = 0
    Object.keys(colorCount).forEach(c => {
      if (colorCount[c] > maxCount) {
        maxColor = c
        maxCount = colorCount[c]
      }
    })
    const result = COLOR_PROFILES[maxColor]
    this.setData({ colorStep: 'result', colorResult: result })
  }
})