// cloud.js - 云开发统一调用封装

/**
 * 封装云函数调用
 */
function callFunction(name, data) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: name,
      data: data,
      success: res => {
        if (res.result && res.result.code === 0) {
          resolve(res.result.data)
        } else {
          reject(res.result || { code: -1, msg: '操作失败' })
        }
      },
      fail: err => {
        reject(err)
      }
    })
  })
}

/**
 * 封装数据库查询
 */
function queryCollection(collection, where, options) {
  const db = wx.cloud.database()
  let query = db.collection(collection).where(where)

  if (options) {
    if (options.orderBy) {
      query = query.orderBy(options.orderBy.field, options.orderBy.order || 'desc')
    }
    if (options.limit) {
      query = query.limit(options.limit)
    }
    if (options.skip) {
      query = query.skip(options.skip)
    }
  }

  return new Promise((resolve, reject) => {
    query.get({
      success: res => resolve(res.data),
      fail: err => reject(err)
    })
  })
}

/**
 * 封装数据库计数
 */
function countCollection(collection, where) {
  const db = wx.cloud.database()
  return new Promise((resolve, reject) => {
    db.collection(collection).where(where).count({
      success: res => resolve(res.total),
      fail: err => reject(err)
    })
  })
}

/**
 * 封装数据库新增
 */
function addDocument(collection, data) {
  const db = wx.cloud.database()
  return new Promise((resolve, reject) => {
    db.collection(collection).add({
      data: data,
      success: res => resolve(res._id),
      fail: err => reject(err)
    })
  })
}

/**
 * 封装数据库更新
 */
function updateDocument(collection, docId, data) {
  const db = wx.cloud.database()
  return new Promise((resolve, reject) => {
    db.collection(collection).doc(docId).update({
      data: data,
      success: res => resolve(res),
      fail: err => reject(err)
    })
  })
}

/**
 * 封装数据库删除
 */
function deleteDocument(collection, docId) {
  const db = wx.cloud.database()
  return new Promise((resolve, reject) => {
    db.collection(collection).doc(docId).remove({
      success: res => resolve(res),
      fail: err => reject(err)
    })
  })
}

/**
 * 上传文件到云存储
 */
function uploadFile(cloudPath, filePath) {
  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: filePath,
      success: res => resolve(res.fileID),
      fail: err => reject(err)
    })
  })
}

/**
 * 删除云存储文件
 */
function deleteFile(fileIDs) {
  return new Promise((resolve, reject) => {
    wx.cloud.deleteFile({
      fileList: Array.isArray(fileIDs) ? fileIDs : [fileIDs],
      success: res => resolve(res.fileList),
      fail: err => reject(err)
    })
  })
}

module.exports = {
  callFunction,
  queryCollection,
  countCollection,
  addDocument,
  updateDocument,
  deleteDocument,
  uploadFile,
  deleteFile
}