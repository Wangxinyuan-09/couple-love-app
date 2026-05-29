// pages/anniversary/anniversary.js
const dateUtil = require('../../utils/date.js')

Page({
  data: {
    list: [],
    showForm: false,
    showConfirm: false,
    editingId: '',
    formName: '',
    formDate: '',
    formRemark: '',
    formRemindDays: 1,
    formIsRepeat: true,
    deleteId: ''
  },

  onLoad() {
    this.loadList()
  },

  onShow() {
    this.loadList()
  },

  // 加载纪念日列表
  loadList() {
    wx.cloud.callFunction({
      name: 'anniversary',
      data: { action: 'list' },
      success: (res) => {
        if (res.result.code === 0) {
          const list = res.result.data.map(item => {
            item.daysUntil = dateUtil.daysToNextAnniversary(item.date, item.isRepeat)
            return item
          })
          // 按即将到来排序
          list.sort((a, b) => a.daysUntil - b.daysUntil)
          this.setData({ list })
        }
      }
    })
  },

  // 显示新增表单
  showAddForm() {
    this.setData({
      showForm: true,
      editingId: '',
      formName: '',
      formDate: '',
      formRemark: '',
      formRemindDays: 1,
      formIsRepeat: true
    })
  },

  hideForm() {
    this.setData({ showForm: false })
  },

  // 表单输入
  onNameInput(e) { this.setData({ formName: e.detail.value }) },
  onRemarkInput(e) { this.setData({ formRemark: e.detail.value }) },
  onDateChange(e) { this.setData({ formDate: e.detail.value }) },
  onRepeatChange(e) { this.setData({ formIsRepeat: e.detail.value }) },
  setRemindDays(e) { this.setData({ formRemindDays: parseInt(e.currentTarget.dataset.days) }) },

  // 提交表单
  submitForm() {
    const { formName, formDate, formRemark, formRemindDays, formIsRepeat, editingId } = this.data
    if (!formName || !formDate) {
      wx.showToast({ title: '名称和日期不能为空', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    const action = editingId ? 'update' : 'add'
    const data = {
      action,
      name: formName,
      date: formDate,
      remark: formRemark,
      remindDays: formRemindDays,
      isRepeat: formIsRepeat
    }
    if (editingId) data.id = editingId

    wx.cloud.callFunction({
      name: 'anniversary',
      data,
      success: (res) => {
        wx.hideLoading()
        if (res.result.code === 0) {
          wx.showToast({ title: '保存成功', icon: 'success' })
          this.setData({ showForm: false })
          this.loadList()
        } else {
          wx.showToast({ title: res.result.msg, icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '保存失败', icon: 'error' })
      }
    })
  },

  // 编辑
  editItem(e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.list[index]
    this.setData({
      showForm: true,
      editingId: item._id,
      formName: item.name,
      formDate: item.date,
      formRemark: item.remark,
      formRemindDays: item.remindDays,
      formIsRepeat: item.isRepeat
    })
  },

  // 删除
  deleteItem(e) {
    this.setData({ deleteId: e.currentTarget.dataset.id, showConfirm: true })
  },

  confirmDelete() {
    wx.showLoading({ title: '删除中...' })
    wx.cloud.callFunction({
      name: 'anniversary',
      data: { action: 'delete', id: this.data.deleteId },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '删除成功', icon: 'success' })
        this.setData({ showConfirm: false })
        this.loadList()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '删除失败', icon: 'error' })
      }
    })
  }
})