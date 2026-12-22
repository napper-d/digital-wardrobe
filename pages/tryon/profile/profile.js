const {store} = require('../../../mock/tryon')
Page({
  ...require('../shared'),
  data:{photo:store.profile,saved:!!store.profile},
  select(){
    wx.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],
      success:r=>{
        const file=r.tempFiles[0].tempFilePath
        wx.getImageInfo({src:file,success:info=>{
          if(info.width<320||info.height<480)return this.ask('照片清晰度不足','请重新选择至少 320 × 480 像素的清晰全身照。')
          this.setData({photo:file})
        },fail:()=>this.ask('读取失败','请选择其他图片。')})
      },fail:r=>{if(!r.errMsg.includes('cancel'))this.ask('无法获取照片','请检查相机或相册权限，或稍后重试。')}})
  },
  save(){
    if(!this.data.photo)return this.ask('还没有照片','请先拍摄或选择一张正面全身照。')
    store.profile=this.data.photo
    this.setData({saved:true})
    this.toast('档案已保存')
  },
  remove(){this.ask('删除人体档案？','将移除当前人体照，保留已生成的试穿历史。再次试穿需要重新建档。','确认删除','erase','取消')},
  erase(){store.profile='';this.setData({photo:'',saved:false})}

})
