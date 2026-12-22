const {store,look,clothes} = require('../../../mock/tryon')
Page({
  ...require('../shared'),
  data:{name:'',mode:'',id:0},
  onLoad(q){
    const row=q.mode==='pick'?store.selected:q.mode==='recommend'?store.recommendation:store.outfits.find(r=>r.id===Number(q.id))
    this.setData({name:row?row.name:'',mode:q.mode||'',id:Number(q.id)||0})
    this.refresh(row?row.ids:[])
  },
  refresh(ids){
    this.setData({ids,options:clothes.map(c=>({...c,active:ids.includes(c.id)}))})
  },
  input(e){this.setData({name:e.detail.value})},
  choose(e){
    const id=Number(e.currentTarget.dataset.id), ids=this.data.ids
    const next=ids.filter(i=>clothes[i].slot!==clothes[id].slot)
    if(!ids.includes(id))next.push(id)
    this.refresh(next)
  },
  save(){
    const {id,mode,ids}=this.data
    const name=mode==='pick'?'自由搭配':this.data.name.trim()
    if(!name)return this.ask('请填写搭配名称','输入一个方便查找的名称，已选单品将保留。')
    if(![0,1].some(x=>ids.includes(x))||![2,3].some(x=>ids.includes(x)))
      return this.ask('搭配还不完整','请至少选择一件上装和一件下装，外套可选。')
    if(mode==='pick'){
      store.selected=look(name,ids,0)
    }else{
      if(store.outfits.some(r=>r.id!==id&&r.name===name))return this.ask('搭配名称已存在','请换一个名称，或返回列表编辑原搭配。')
      const row=look(name,ids,id||store.next++)
      if(id)store.outfits=store.outfits.map(r=>r.id===id?row:r)
      else store.outfits.unshift(row)
      if(store.selected.id===id&&id)store.selected=row
    }
    wx.navigateBack()
  }

})
