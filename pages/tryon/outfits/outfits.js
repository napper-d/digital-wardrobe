const {store,look} = require('../../../mock/tryon')
Page({
  ...require('../shared'),
  data:{},
  onShow(){this.setData({rows:store.outfits})},
  edit(e){wx.navigateTo({url:'/pages/tryon/edit/edit?id='+e.currentTarget.dataset.id})},
  use(e){
    const row=this.data.rows[e.currentTarget.dataset.i]
    store.selected=look(row.name,row.ids,row.id)
    wx.navigateBack()
  },
  remove(e){
    this.target=this.data.rows[e.currentTarget.dataset.i]
    this.ask('删除这套搭配？','移除方案及其单品关联。衣橱中的衣物和历史试穿快照仍会保留。','确认删除','erase','取消')
  },
  erase(){
    store.outfits=store.outfits.filter(r=>r.id!==this.target.id)
    if(store.selected.id===this.target.id)store.selected=store.outfits[0]||look('自由搭配',[0,2],0)
    this.onShow()
  },
  collapse(){this.setData({zoom:null})},
  detail(e){
    const row=this.data.rows[e.currentTarget.dataset.i]
    this.setData({zoom:row.image})
  },
  recommend(){wx.navigateTo({url:'/pages/tryon/edit/edit?mode=recommend'})}

})
