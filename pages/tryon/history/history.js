const {store,look} = require('../../../mock/tryon')
Page({
  ...require('../shared'),
  data:{},
  onShow(){this.setData({rows:store.history})},
  use(e){
    const row=this.data.rows[e.currentTarget.dataset.i]
    store.selected=look(row.name,row.ids,0)
    wx.navigateBack()
  },
  remove(e){
    this.target=this.data.rows[e.currentTarget.dataset.i]
    this.ask('删除试穿记录？','将删除此次结果图和搭配快照，原搭配与衣物不受影响。','确认删除','erase','取消')
  },
  erase(){
    store.history=store.history.filter(r=>r.id!==this.target.id)

    this.onShow()
  },
  collapse(){this.setData({zoom:null})},
  detail(e){
    const row=this.data.rows[e.currentTarget.dataset.i]
    this.setData({zoom:row.image})
  },

})
