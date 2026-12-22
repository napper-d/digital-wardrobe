module.exports = {
  open(e) {
    const path=e.currentTarget.dataset.path
    wx.navigateTo({url:'/pages/tryon/'+path+'/'+path})
  },
  ask(title,text,ok='知道了',action='',cancel='') {
    this.setData({dialog:{title,text,ok,action,cancel}})
  },
  close(){ this.setData({dialog:null}) },
  confirm(){
    const {action}=this.data.dialog
    this.close()
    if(action) this[action]()
  },
  toast(title){wx.showToast({title,icon:'none'})},

}
