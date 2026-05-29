// components/status-tag/status-tag.js
const { ORDER_STATUS_TEXT } = require('../../utils/constants.js')

Component({
  properties: {
    status: { type: String, value: 'pending' }
  },

  data: {
    text: '',
    statusClass: ''
  },

  observers: {
    'status': function(status) {
      const textMap = ORDER_STATUS_TEXT
      const classMap = {
        pending: 'tag-pending',
        accepted: 'tag-accepted',
        completed: 'tag-completed',
        rejected: 'tag-rejected'
      }
      this.setData({
        text: textMap[status] || '未知',
        statusClass: classMap[status] || 'tag-pending'
      })
    }
  }
})