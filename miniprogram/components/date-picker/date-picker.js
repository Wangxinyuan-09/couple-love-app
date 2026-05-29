// components/date-picker/date-picker.js
Component({
  properties: {
    value: { type: String, value: '' },
    placeholder: { type: String, value: '请选择日期' },
    start: { type: String, value: '1900-01-01' },
    end: { type: String, value: '2099-12-31' }
  },

  data: {
    displayValue: ''
  },

  observers: {
    'value': function(val) {
      this.setData({ displayValue: val })
    }
  },

  methods: {
    showPicker() {
      // 通过selectComponent获取picker并触发
      this.createSelectorQuery()
        .select('#datePicker')
        .node()
        .exec()
    },
    onChange(e) {
      const value = e.detail.value
      this.setData({ displayValue: value })
      this.triggerEvent('change', { value })
    }
  }
})