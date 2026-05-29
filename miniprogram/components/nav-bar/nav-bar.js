// components/nav-bar/nav-bar.js
Component({
  properties: {
    title: { type: String, value: '' },
    showBack: { type: Boolean, value: true }
  },

  data: {
    statusBarHeight: 20
  },

  lifetimes: {
    attached() {
      const systemInfo = wx.getSystemInfoSync()
      this.setData({ statusBarHeight: systemInfo.statusBarHeight || 20 })
    }
  },

  methods: {
    onBack() {
      wx.navigateBack({ delta: 1 })
    }
  }
})