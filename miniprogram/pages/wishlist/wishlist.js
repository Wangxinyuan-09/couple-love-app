// pages/wishlist/wishlist.js
const util = require('../../utils/util.js')

Page({
  data: {
    list: [],
    pendingList: [],
    completedList: [],
    inputText: '',
    showConfirm: false,
    deleteId: ''
  },

  onLoad() {
    this.loadList()
  },

  onShow() {
    this.loadList()
  },

  loadList() {
    wx.cloud.callFunction({
      name: 'wishlist',
      data: { action: 'list' },
      success: (res) => {
        if (res.result.code === 0) {
          // 客户端本地时区格式化，确保和手机时间一致
          const list = (res.result.data || []).map(item => ({
            ...item,
            displayTime: util.formatDateTime(item.createTime),
            displayCompletedTime: item.completedTime ? util.formatDateTime(item.completedTime) : ''
          }))
          this.setData({
            list,
            pendingList: list.filter(i => !i.isCompleted),
            completedList: list.filter(i => i.isCompleted)
          })
        }
      }
    })
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value })
  },

  addItem() {
    const content = this.data.inputText.trim()
    if (!content) {
      wx.showToast({ title: '请输入内容', icon: 'none' })
      return
    }
    wx.showLoading({ title: '添加中...' })
    wx.cloud.callFunction({
      name: 'wishlist',
      data: { action: 'add', content },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '添加成功', icon: 'success' })
        this.setData({ inputText: '' })
        this.loadList()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '添加失败', icon: 'error' })
      }
    })
  },

  completeItem(e) {
    const id = e.currentTarget.dataset.id
    const isCompleted = e.currentTarget.dataset.completed === 'true'
    wx.cloud.callFunction({
      name: 'wishlist',
      data: { action: 'complete', id, isCompleted },
      success: () => {
        this.loadList()
      }
    })
  },

  editItem(e) {
    const id = e.currentTarget.dataset.id
    const index = e.currentTarget.dataset.index
    const item = this.data.pendingList[index]
    // 弹出编辑对话框
    wx.showModal({
      title: '编辑愿望',
      editable: true,
      placeholderText: item.content,
      success: (res) => {
        if (res.confirm && res.content) {
          wx.cloud.callFunction({
            name: 'wishlist',
            data: { action: 'update', id, content: res.content },
            success: () => {
              this.loadList()
            }
          })
        }
      }
    })
  },

  deleteItem(e) {
    this.setData({ deleteId: e.currentTarget.dataset.id, showConfirm: true })
  },

  confirmDelete() {
    wx.cloud.callFunction({
      name: 'wishlist',
      data: { action: 'delete', id: this.data.deleteId },
      success: () => {
        wx.showToast({ title: '删除成功', icon: 'success' })
        this.setData({ showConfirm: false })
        this.loadList()
      }
    })
  }
})