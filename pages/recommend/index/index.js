const m = require('../../../mock/recommend')
const say = title => wx.showToast({title,icon:'none'})
Page({
  data: {
    scenes:m.scenes, cities:m.cities, skies:m.phenomena, sheet:'', undo:null, error:'',
    dialog:null, weatherMissing:false, items:[], rules:[], w:{}, active:false, form:{}, weatherError:''
  },
  onShow(){
    if(!this.state || this.state.date!==m.day()){
      this.state=m.load()
      this.setData({sheet:'',dialog:null,undo:null})
      if(!this.state.w.city){
        this.paint('请先选择城市，获取当地天气。')
      }else if(!this.state.currentId && (!m.demo.weatherFailed || this.state.w.manual)){
        this.generate(this.state.scene,this.state.w)
      }else{
        this.paint(!this.state.currentId?'天气暂时不可用，请重试或手动设置本次天气。':'')
      }
    }
  },
  paint(error='',extra={}){
    const s=this.state
    const r=m.current(s)
    this.setData({date:m.label(s.date),w:s.w,scene:s.scene,rules:s.rules,
      noCity:!s.w.city,weatherMissing:!!(m.demo.weatherFailed&&!r&&!s.w.manual),active:!!r,items:r?r.ids.map(m.info):[],adopted:!!(r&&r.adopted&&m.key(r.ids)===m.key(r.adopted)),
      reason:r?m.reason(r.ids,s.scene,s.w):'',error,empty:m.demo.emptyWardrobe,...extra})
  },
  // 写操作使用副本，持久化失败时保留用户正在看的组合。
  commit(next,error='',extra={}){
    try {m.save(next)}catch(e){say('待提交，请重试');return false}
    this.state=next
    this.paint(error,{sheet:'',dialog:null,undo:null,...extra})
    return true
  },
  copy(){return JSON.parse(JSON.stringify(this.state))},
  generate(scene,w,another=false){
    const next=this.copy()
    const error=m.generate(next,scene,w,another)
    if(error){
      if(this.data.sheet==='weather'){this.setData({weatherError:error});return}
      this.paint(error)
      return
    }
    this.commit(next)
  },
  sceneTap(e){
    if(this.data.noCity||this.data.weatherMissing)return this.openWeather()
    const scene=e.currentTarget.dataset.scene
    if(scene!==this.state.scene || !this.data.active)this.generate(scene,this.state.w)
  },
  next(){this.close();this.generate(this.state.scene,this.state.w,true)},
  retry(){
    if(this.data.noCity)return this.openWeather()
    if(this.data.empty)return wx.navigateTo({url:'/pages/clothing/edit/edit'})
    if(this.data.weatherMissing)return this.openWeather()
    this.generate(this.state.scene,this.state.w)
  },
  adopt(){
    if(this.data.adopted)return
    const s=this.copy(),r=m.current(s)
    if(!r)return
    r.adopted=r.ids.slice()
    if(this.commit(s))say('已采用这套搭配')
  },
  openItem(e){
    const id=Number(e.currentTarget.dataset.id)
    this.setData({sheet:'replace',selected:m.info(id),choices:m.candidates(this.state,id)})
  },
  choose(e){
    const s=this.copy()
    if(!m.replace(s,this.data.selected.id,Number(e.currentTarget.dataset.id)))return say('候选已变化，请重新选择')
    if(this.commit(s))say('已更换单件')
  },
  reject(){
    this.setData({dialog:{id:null,title:'不再推荐这套搭配？',text:'这几件衣物仍可分别用于其他搭配。你可以在反馈管理中撤销。',action:'拒绝整套'}})
  },
  exclude(){
    const {name,id}=this.data.selected
    this.setData({dialog:{id,title:'不再推荐这件衣物？',text:'排除「'+name+'」后，新的搭配都不会包含它。可在反馈管理中撤销。',action:'排除单件'}})
  },
  confirm(){
    if(!this.data.dialog)return
    const s=this.copy()
    const result=m.feedback(s,this.data.dialog.id)
    if(!result)return
    const {rule,error}=result
    this.commit(s,error?'反馈已保存，暂未生成替代搭配。'+error:'',{undo:{id:rule.id,text:rule.item?'已保存 · 已排除'+rule.name:'已保存 · 已拒绝这套搭配'}})
  },
  cancel(){this.setData({dialog:null})},
  manage(){this.setData({sheet:'manage'})},
  revoke(e){
    const s=this.copy()
    m.revoke(s,e.currentTarget.dataset.id)
    const nextSheet=this.data.sheet==='manage'&&s.rules.length?'manage':''
    if(this.commit(s,s.currentId?'':'已恢复候选资格，重新生成即可查看可用搭配。',{sheet:nextSheet}))say('已撤销反馈')
  },
  openWeather(){
    const w=this.state.w.city?this.state.w:m.weather(m.cities[0])
    this.setData({sheet:'weather',form:{...w,value:this.data.weatherMissing?'':String(w.temp),cityIndex:m.cities.indexOf(w.city)},
      weatherError:m.demo.weatherFailed&&!w.manual?'获取天气失败，可以重试或手动设置。':''})
  },
  cityChange(e){
    const i=Number(e.detail.value),city=m.cities[i]
    if(this.data.form.manual||m.demo.weatherFailed)this.setData({'form.city':city,'form.cityIndex':i})
    else this.setData({form:{...m.weather(city),value:String(m.weather(city).temp),cityIndex:i}})
  },
  manual(){
    this.setData({'form.manual':true,weatherError:''})
  },
  refreshWeather(){
    if(m.demo.weatherFailed)return this.setData({weatherError:'刷新失败，请重试或手动设置。'})
    const city=this.data.form.city, w=m.weather(city)
    this.setData({weatherError:'',form:{...w,value:String(w.temp),cityIndex:m.cities.indexOf(city)}})
    say('已获取天气，确认后生效')
  },
  tempInput(e){this.setData({'form.value':e.detail.value,weatherError:''})},
  setSky(e){this.setData({'form.sky':e.currentTarget.dataset.sky})},
  applyWeather(){
    const {city,value,sky,manual}=this.data.form
    const temp=Number(value)
    if(manual && (!/^-?\d{1,3}(\.\d{1,4})?$/.test(value.trim()) || !Number.isFinite(temp)))
      return this.setData({weatherError:'请填写有效的最低气温，例如 12.5 或 -2。'})
    if(!manual&&m.demo.weatherFailed)return this.setData({weatherError:'天气不可用，请改为手动设置。'})
    const w=m.weather(city,manual?{temp,sky}:null)
    const old=this.state.w
    if(this.data.active&&['city','temp','sky','manual','stamp'].every(k=>old[k]===w[k]))return this.close()
    this.generate(this.state.scene,w)
  },
  addClothing(){this.close();wx.navigateTo({url:'/pages/clothing/edit/edit'})},
  stats(){wx.navigateTo({url:'/pages/recommend/stats/stats'})},
  close(){this.setData({sheet:'',dialog:null})},
  noop(){}
})
