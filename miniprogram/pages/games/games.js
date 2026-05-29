// pages/games/games.js
const { RPS_LABELS, TRUTH_POOL, DARE_POOL, WORD_GUESS_POOLS } = require('../../utils/constants.js')
const { callFunction } = require('../../utils/cloud.js')

Page({
  data: {
    currentView: 'hub',
    recentGames: [],
    // 石头剪刀布
    rpsStep: 'choose',
    rpsMyChoice: null,
    rpsPartnerChoice: null,
    rpsResult: null,
    rpsResultText: '',
    rpsLabels: RPS_LABELS,
    rpsRoundId: '',
    // 猜数字
    guessStep: 'role',
    guessRole: null,
    guessSecret: '',
    guessGuesserInput: '',
    guessGuesses: [],
    // 真心话大冒险
    truthDareType: null,
    truthDarePrompt: '',
    // 默契猜词
    wordStep: 'role',
    wordRole: null,
    wordCategory: null,
    wordCategoryLabel: '',
    wordPool: [],
    wordTarget: '',
    wordGuesserInput: '',
    wordGuessResult: null
  },

  onShow() {
    this.loadGameHistory()
  },

  selectGame(e) {
    const game = e.currentTarget.dataset.game
    this.setData({ currentView: game })
    if (game === 'rps') {
      this.setData({ rpsStep: 'choose', rpsMyChoice: null })
    } else if (game === 'guessNum') {
      this.setData({ guessStep: 'role', guessGuesses: [], guessSecret: '', guessGuesserInput: '' })
    } else if (game === 'truthDare') {
      this.setData({ truthDareType: null, truthDarePrompt: '' })
    } else if (game === 'wordGuess') {
      this.setData({ wordStep: 'role', wordCategory: null, wordPool: [], wordTarget: '' })
    }
  },

  goBack() {
    this.setData({ currentView: 'hub' })
    this.loadGameHistory()
  },

  async loadGameHistory() {
    try {
      const res = await callFunction('games', { action: 'gameHistory' })
      if (res.code === 0) {
        this.setData({ recentGames: res.data.list || [] })
      }
    } catch {}
  },

  // ===== 石头剪刀布 =====
  rpsSelectChoice(e) {
    this.setData({ rpsMyChoice: e.currentTarget.dataset.choice })
  },

  async rpsSubmit() {
    wx.showLoading({ title: '提交中...' })
    try {
      const res = await callFunction('games', {
        action: 'rpsSubmit',
        choice: this.data.rpsMyChoice
      })
      wx.hideLoading()
      if (res.code === 0) {
        if (res.data.waiting) {
          this.setData({ rpsStep: 'waiting', rpsRoundId: res.data.roundId })
        } else if (res.data.completed) {
          this.setData({
            rpsStep: 'result',
            rpsPartnerChoice: res.data.partnerChoice,
            rpsResult: res.data.result,
            rpsResultText: res.data.resultText
          })
        }
      }
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '提交失败', icon: 'error' })
    }
  },

  rpsNewRound() {
    this.setData({ rpsStep: 'choose', rpsMyChoice: null, rpsPartnerChoice: null, rpsResult: null })
  },

  // ===== 猜数字 =====
  guessBeSetter() {
    this.setData({ guessStep: 'setter', guessRole: 'setter' })
  },

  guessBeGuesser() {
    this.setData({ guessStep: 'guesser', guessRole: 'guesser' })
    this.loadGuessRound()
  },

  onGuessSetterInput(e) {
    this.setData({ guessSecret: e.detail.value })
  },

  async guessSetNumber() {
    const num = parseInt(this.data.guessSecret)
    if (!num || num < 1 || num > 100) {
      wx.showToast({ title: '请输入1-100之间的数字', icon: 'none' })
      return
    }
    wx.showLoading({ title: '设置中...' })
    try {
      const res = await callFunction('games', {
        action: 'guessSetNumber',
        secretNumber: num
      })
      wx.hideLoading()
      if (res.code === 0) {
        this.setData({ guessStep: 'setterWait' })
      }
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '设置失败', icon: 'error' })
    }
  },

  onGuessGuesserInput(e) {
    this.setData({ guessGuesserInput: e.detail.value })
  },

  async loadGuessRound() {
    try {
      const res = await callFunction('games', { action: 'guessGetRound' })
      if (res.code === 0 && res.data.round) {
        this.setData({ guessGuesses: res.data.round.guesses || [] })
      }
    } catch {}
  },

  async guessSubmitGuess() {
    const num = parseInt(this.data.guessGuesserInput)
    if (!num || num < 1 || num > 100) {
      wx.showToast({ title: '请输入1-100之间的数字', icon: 'none' })
      return
    }
    try {
      const res = await callFunction('games', {
        action: 'guessSubmit',
        guessNumber: num
      })
      if (res.code === 0) {
        const guesses = [...this.data.guessGuesses, { num, result: res.data.result }]
        this.setData({ guessGuesses: guesses, guessGuesserInput: '' })
        if (res.data.result === 'correct') {
          this.setData({ guessStep: 'guessResult' })
        }
      }
    } catch {
      wx.showToast({ title: '猜测失败', icon: 'error' })
    }
  },

  guessNewRound() {
    this.setData({ guessStep: 'role', guessGuesses: [], guessSecret: '', guessGuesserInput: '' })
  },

  // ===== 真心话大冒险 =====
  drawTruthDare(e) {
    const type = e.currentTarget.dataset.type
    const pool = type === 'truth' ? TRUTH_POOL : DARE_POOL
    const prompt = pool[Math.floor(Math.random() * pool.length)]
    this.setData({ truthDareType: type, truthDarePrompt: prompt })
  },

  // ===== 默契猜词 =====
  selectWordCategory(e) {
    const cat = e.currentTarget.dataset.cat
    const labels = { food: '食物', movie: '电影', song: '歌曲', place: '地点' }
    this.setData({
      wordCategory: cat,
      wordCategoryLabel: labels[cat],
      wordPool: WORD_GUESS_POOLS[cat]
    })
  },

  selectWord(e) {
    this.setData({ wordTarget: e.currentTarget.dataset.word })
  },

  wordBeSetter() {
    this.setData({ wordStep: 'setter', wordRole: 'setter' })
  },

  wordBeGuesser() {
    this.setData({ wordStep: 'guesser', wordRole: 'guesser' })
  },

  async wordSetTarget() {
    wx.showLoading({ title: '设置中...' })
    try {
      const res = await callFunction('games', {
        action: 'wordSetTarget',
        category: this.data.wordCategory,
        targetWord: this.data.wordTarget
      })
      wx.hideLoading()
      if (res.code === 0) {
        this.setData({ wordStep: 'setterWait' })
      }
    } catch {
      wx.hideLoading()
      wx.showToast({ title: '设置失败', icon: 'error' })
    }
  },

  onWordGuesserInput(e) {
    this.setData({ wordGuesserInput: e.detail.value })
  },

  async wordSubmitGuess() {
    if (!this.data.wordGuesserInput.trim()) {
      wx.showToast({ title: '请输入猜测', icon: 'none' })
      return
    }
    try {
      const res = await callFunction('games', {
        action: 'wordGuess',
        guess: this.data.wordGuesserInput.trim()
      })
      if (res.code === 0) {
        this.setData({ wordGuessResult: res.data.result })
        if (res.data.result === 'correct') {
          setTimeout(() => { this.setData({ wordStep: 'wordResult' }) }, 1500)
        } else {
          setTimeout(() => { this.setData({ wordGuessResult: null, wordGuesserInput: '' }) }, 1500)
        }
      }
    } catch {
      wx.showToast({ title: '猜测失败', icon: 'error' })
    }
  },

  wordNewRound() {
    this.setData({ wordStep: 'role', wordCategory: null, wordPool: [], wordTarget: '', wordGuesserInput: '', wordGuessResult: null })
  }
})