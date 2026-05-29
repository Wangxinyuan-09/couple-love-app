// pages/album/album.js
const app = getApp()
const cloudUtil = require('../../utils/cloud.js')

Page({
  data: {
    images: [],
    uploading: false,
    uploadProgress: 0,
    uploadTotal: 0,
    showDeleteConfirm: false,
    deleteTarget: null
  },

  onLoad() {
    this.loadImages()
  },

  // 禁止转发分享
  onShareAppMessage() {
    return null
  },

  // 加载图片列表
  loadImages() {
    wx.cloud.callFunction({
      name: 'album',
      data: { action: 'list' },
      success: (res) => {
        if (res.result.code === 0) {
          this.setData({ images: res.result.data })
        }
      }
    })
  },

  // 选择图片并上传
  chooseImage() {
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFiles = res.tempFiles
        this.setData({
          uploading: true,
          uploadTotal: tempFiles.length,
          uploadProgress: 0
        })
        this.uploadImages(tempFiles)
      }
    })
  },

  // 批量上传图片
  async uploadImages(tempFiles) {
    const coupleId = app.globalData.coupleInfo._id
    const openid = app.globalData.openid

    for (let i = 0; i < tempFiles.length; i++) {
      this.setData({ uploadProgress: i + 1 })

      const filePath = tempFiles[i].tempFilePath
      // 先压缩图片
      try {
        const compressRes = await wx.compressImage({
          src: filePath,
          quality: 80
        })
        const compressedPath = compressRes.tempFilePath
        const cloudPath = `album/${coupleId}/${Date.now()}_${i}.jpg`

        // 上传到云存储
        const fileID = await cloudUtil.uploadFile(cloudPath, compressedPath)

        // 保存记录到数据库
        await cloudUtil.addDocument('album_images', {
          coupleId,
          fileID,
          uploadedBy: openid,
          createTime: new Date()
        })
      } catch (err) {
        console.error('上传失败', err)
      }
    }

    this.setData({ uploading: false })
    wx.showToast({ title: '上传完成', icon: 'success' })
    this.loadImages()
  },

  // 预览图片
  previewImage(e) {
    const index = e.currentTarget.dataset.index
    const urls = this.data.images.map(item => item.fileID)
    wx.previewImage({
      current: urls[index],
      urls
    })
  },

  // 长按删除
  onLongPress(e) {
    const id = e.currentTarget.dataset.id
    const fileID = e.currentTarget.dataset.fileid
    this.setData({
      showDeleteConfirm: true,
      deleteTarget: { id, fileID }
    })
  },

  confirmDeleteImage() {
    const { id, fileID } = this.data.deleteTarget
    wx.showLoading({ title: '删除中...' })
    wx.cloud.callFunction({
      name: 'album',
      data: { action: 'delete', id, fileID },
      success: () => {
        wx.hideLoading()
        wx.showToast({ title: '删除成功', icon: 'success' })
        this.setData({ showDeleteConfirm: false })
        this.loadImages()
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '删除失败', icon: 'error' })
      }
    })
  },

  cancelDelete() {
    this.setData({ showDeleteConfirm: false })
  }
})