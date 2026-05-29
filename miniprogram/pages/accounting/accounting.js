// pages/accounting/accounting.js
const app = getApp()
const { EXPENSE_CATEGORIES } = require('../../utils/constants.js')
const util = require('../../utils/util.js')

Page({
  data: {
    categories: EXPENSE_CATEGORIES,
    selectedCategory: 'date',
    amount: '',
    remark: '',
    consumeDate: '',
    currentMonth: '',
    records: [],
    summary: { totalAmount: 0 },
    categoryList: []
  },

  onLoad() {
    const now = new Date()
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    this.setData({
      currentMonth: month,
      consumeDate: util.getTodayStr(),
      categoryList: EXPENSE_CATEGORIES.map(c => ({ ...c, amount: 0 }))
    })
    this.loadSummary(month)
    this.loadRecords(month)
  },

  onAmountInput(e) { this.setData({ amount: e.detail.value }) },
  onRemarkInput(e) { this.setData({ remark: e.detail.value }) },
  onDateChange(e) { this.setData({ consumeDate: e.detail.value }) },
  selectCategory(e) { this.setData({ selectedCategory: e.currentTarget.dataset.key }) },

  categoryIcon(key) {
    return EXPENSE_CATEGORIES.find(c => c.key === key)?.icon || '📝'
  },
  categoryName(key) {
    return EXPENSE_CATEGORIES.find(c => c.key === key)?.name || '其他'
  },
  formatDate(d) { return util.formatDate(d) },

  changeMonth() {
    // 切换月份选择器
  },

  // 加载月度汇总
  loadSummary(month) {
    wx.cloud.callFunction({
      name: 'accounting',
      data: { action: 'summary', month },
      success: (res) => {
        if (res.result.code === 0) {
          const summary = res.result.data
          const categoryList = EXPENSE_CATEGORIES.map(c => ({
            ...c,
            amount: summary.categorySummary[c.key] || 0
          }))
          this.setData({
            summary: { totalAmount: summary.totalAmount },
            categoryList
          })
        }
      }
    })
  },

  // 加载记录列表
  loadRecords(month) {
    wx.cloud.callFunction({
      name: 'accounting',
      data: { action: 'list', month },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({ records: res.result.data })
        }
      }
    })
  },

  // 新增记录
  addRecord() {
    const { amount, selectedCategory, remark, consumeDate } = this.data
    if (!amount || parseFloat(amount) <= 0) {
      wx.showToast({ title: '请输入金额', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    wx.cloud.callFunction({
      name: 'accounting',
      data: {
        action: 'add',
        amount,
        category: selectedCategory,
        remark,
        consumeDate
      },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '记账成功', icon: 'success' })
        this.setData({ amount: '', remark: '' })
        this.loadSummary(this.data.currentMonth)
        this.loadRecords(this.data.currentMonth)
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '记账失败', icon: 'error' })
      }
    })
  },

  // 删除记录
  deleteRecord(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确认删除该记录？',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'accounting',
            data: { action: 'delete', id },
            success: () => {
              this.loadSummary(this.data.currentMonth)
              this.loadRecords(this.data.currentMonth)
            }
          })
        }
      }
    })
  }
})