const m=require('../../../mock/recommend')
const last=n=>({start:m.day(1-n),end:m.day(),range:n})
const titles={total:'成功推荐',adopted:'已采用',rejected:'曾拒绝',rate:'采用率'}
const format=d=>d.slice(5).replace('-','/')
Page({
  data:{
    f:{...last(7),scene:'',sky:''},ranges:[7,30,0],sceneOptions:['全部',...m.scenes],
    weatherOptions:['全部',...m.phenomena],sheet:'',draft:{},error:'',dateError:'',
    detailOptions:[{key:'total',label:'全部'},{key:'adopted',label:'已采用'},{key:'rejected',label:'曾拒绝'}],
    metrics:[],bars:[],counts:[],today:m.day(),totals:{},rows:[],stamp:'',partial:false
  },
  onShow(){
    this.setData({today:m.day()})
    this.query(this.data.f)
  },
  onPullDownRefresh(){
    this.refresh()
    wx.stopPullDownRefresh()
  },
  refresh(){
    this.query(this.pending || this.data.f)
    if(!this.data.error)wx.showToast({title:'统计已刷新',icon:'none'})
  },
  query(filters,plotEnd=''){
    const f=filters.range?{...filters,...last(filters.range)}:filters
    let result
    try{
      if(m.demo.statsFailed)throw new Error('mock')
      result=m.summary(m.load(),{...f,plotEnd})
    }catch(e){
      this.pending=f
      this.setData({error:'统计未更新，请稍后重试。',sheet:''})
      return
    }
    this.pending=null
    const {totals,bars,scale,records,counts,plot}=result
    this.records=records
    const partial=m.demo.partialStats
    const metrics=['total','adopted','rejected'].map(k=>({key:k,label:titles[k],value:k==='rejected'&&partial?'—':totals[k]}))
    const dates=f.start.slice(0,4)===f.end.slice(0,4)?format(f.start)+' – '+format(f.end):f.start+' 至 '+f.end
    const span=bars.length>7?bars.length*88:0
    this.setData({f,plot,totals,metrics,bars,counts,scale,span,partial,dates,stamp:m.time(new Date()),
      error:'',sheet:'',scrollLeft:0,applied:[f.scene,f.sky].filter(Boolean).join(' · ')})
    if(span)wx.nextTick(()=>this.setData({scrollLeft:span}))
  },
  plotTap(e){this.query(this.data.f,e.currentTarget.dataset.end)},
  rangeTap(e){
    const n=Number(e.currentTarget.dataset.days)
    if(!n)return this.openDates()
    this.query({...this.data.f,...last(n)})
  },
  openDates(){this.setData({sheet:'dates',draft:{...this.data.f,range:0},dateError:''})},
  dateChanged(e){
    const field=e.currentTarget.dataset.field
    this.setData({['draft.'+field]:e.detail.value,dateError:''})
  },
  filter(){this.setData({sheet:'filter',draft:{...this.data.f}})},
  choice(e){
    const {value,field}=e.currentTarget.dataset
    this.setData({['draft.'+field]:value==='全部'?'':value})
  },
  reset(){this.setData({'draft.sky':'','draft.scene':''})},
  recommend(){wx.switchTab({url:'/pages/recommend/index/index'})},
  clear(){this.query({scene:'',sky:'',...last(7)})},
  apply(){
    const f=this.data.draft
    if(!f.start||!f.end)return this.setData({dateError:'请选择开始和结束日期。'})
    if(f.start>f.end)return this.setData({dateError:'开始日期不能晚于结束日期。'})
    this.query(f)
  },
  detail(e){
    const {metric,date,scene}=e.currentTarget.dataset
    if(this.data.partial&&metric==='rejected')return wx.showToast({title:'拒绝记录不完整',icon:'none'})
    this.detailBase=this.records.filter(r=>(!date||r.date===date)&&(!scene||r.scene===scene))
    const title=date?m.label(date):scene?scene+'搭配':'推荐明细'
    this.setData({detailTitle:title})
    this.showRows(metric==='rate'?'adopted':metric||'total')
  },
  changeMetric(e){this.showRows(e.currentTarget.dataset.metric)},
  showRows(k){
    if(this.data.partial&&k==='rejected')return wx.showToast({title:'拒绝记录不完整',icon:'none'})
    const rows=this.detailBase.filter(r=>k==='total'||r[k]).reverse().map(r=>({
          id:r.id,when:format(r.date)+' '+r.at,scene:r.scene,sky:r.sky,items:r.original.map(m.info),list:m.names(r.original),
          status:[r.adopted?'已采用':'',!this.data.partial&&r.rejected?'曾拒绝':''].filter(Boolean).join(' · ')||'已推荐'
        }))
    this.setData({sheet:'detail',selectedMetric:k,rows})
  },
  close(){this.setData({sheet:''})},
  noop(){}
})
