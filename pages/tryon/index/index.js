const {store} = require('../../../mock/tryon')
Page({
  ...require('../shared'),
  data:{busy:false,fail:false},
  onShow(){this.setData({choice:store.selected,profile:store.profile,result:null})},
  change(){wx.navigateTo({url:'/pages/tryon/edit/edit?mode=pick'})},
  profile(){wx.navigateTo({url:'/pages/tryon/profile/profile'})},
  toggle(){this.setData({fail:!this.data.fail})},
  start(){
    if(this.data.busy)return
    if(!store.profile)return this.ask('请先建立人体档案','选择正面全身照并保存，再回来试穿。','去建档','profile','取消')
    this.ask('确认本次试穿','正式服务需要将人体照和所选衣物图交给虚拟试穿服务生成效果图。本次为本地演示，不上传照片。','同意并试穿','submit','取消')
  },
  submit(){
    if(this.data.busy)return
    const choice=this.data.choice,fail=this.data.fail
    this.setData({busy:true,result:null})
    this.timer=setTimeout(()=>{
      this.setData({busy:false,fail:false})
      if(fail)return this.ask('试穿未完成','已确认生成服务失败，未写入历史。所选衣物已保留，可重新提交。','重新试穿','start','稍后再试')
      const d=new Date()
      const result={...choice,id:store.next++,time:(d.getMonth()+1)+'月'+d.getDate()+'日  '+d.toTimeString().slice(0,5)}
      store.history.unshift(result)
      this.setData({result})
    },1100)
  },
  onHide(){clearTimeout(this.timer);this.setData({busy:false})},
  onUnload(){clearTimeout(this.timer)}

})
