// 两个页面共用的本地原型数据。所有城市和天气均为演示值，不需要定位或联网。
const demo = { emptyWardrobe: false, weatherFailed: false, statsFailed: false, partialStats: false }
const scenes = ['日常', '通勤', '运动', '正式']
const phenomena = ['多云', '晴', '阴', '小雨', '小雪']
const cities = ['杭州', '上海', '北京', '广州', '南京', '成都', '武汉', '深圳']
const climates = [[18,0],[16,3],[6,1],[24,1],[14,2],[12,3],[15,0],[25,1]]
const pictures = ['cloud','sun','overcast','rain','snow']
const pad = n => String(n).padStart(2, '0')
const time = d => pad(d.getHours()) + ':' + pad(d.getMinutes())
function day(offset=0, date=new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()+offset, 12)
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
function dateOf(str) {
  const [y,m,d] = str.split('-').map(Number)
  return new Date(y,m-1,d,12)
}
function label(str) {
  const d = dateOf(str)
  return (d.getMonth()+1)+'月'+d.getDate()+'日 周'+'日一二三四五六'[d.getDay()]
}
function weather(city, input) {
  const i = Math.max(0,cities.indexOf(city))
  const [low, icon] = climates[i]
  const temp = input ? input.temp : low
  const sky = input ? input.sky : phenomena[icon]
  return {city:cities[i], temp, sky, icon:pictures[phenomena.indexOf(sky)], manual:!!input, stamp:time(new Date())}
}
const closet = [
  [7,'米色风衣','外套','春秋','coat','a'],
  [8,'白色针织衫','上装','冬','knit','b'],
  [9,'直筒牛仔裤','下装','四季','jeans','c'],
  [10,'白色板鞋','鞋履','四季','sneakers','d'],
  [11,'浅蓝衬衫','上装','春秋','shirt','b'],
  [12,'白色衬衫','上装','春夏秋','white','c'],
  [13,'薄荷绿卫衣','上装','春秋','sweat','c'],
  [14,'黑色长裤','下装','四季','black','b'],
  [15,'卡其休闲裤','下装','春夏秋','khaki','a'],
  [16,'灰蓝跑鞋','鞋履','四季','running','b'],
  [17,'棕色皮鞋','鞋履','四季','leather','a'],
  [18,'深灰夹克','外套','春秋','jacket','b'],
  [19,'灰色羊毛大衣','外套','冬','jacket','b'],
  [20,'蓝灰运动衫','上装','四季','sport','b'],
  [21,'珊瑚色薄衫','上装','春夏秋','coral','d'],
  [22,'米色保暖外套','外套','冬','coat','a'],
  [23,'蓝色保暖衫','上装','冬','sport','b'],
  [24,'棕色休闲鞋','鞋履','四季','leather','a']
].map(([id,name,type,season,icon,tone])=>({id,name,type,season,icon,tone:'t-'+tone}))
const info = id => closet.find(c=>c.id===id)
const key = ids => ids.slice().sort((a,b)=>a-b).join(',')
const names = ids => ids.map(id=>info(id).name).join('、')
const plan = {
  '通勤': [[7,18,19,22],[11,12,8,23],[9,14,15],[10,17,24]],
  '日常': [[18,7,22,19],[13,21,11,8,12,23],[15,9,14],[10,16,24]],
  '运动': [[18,7,22,19],[20,13,23],[14,9],[16,10]],
  '正式': [[7,18,19,22],[12,11,8,23],[14,15],[17,24]]
}
function pool(scene, w, rules) {
  const banned = rules.filter(r=>r.item).map(r=>r.item)
  const groups = plan[scene].map(group=>group.filter(id=>{
    const s=info(id).season
    return !banned.includes(id) &&
      (s==='四季' || (w.temp<10 ? s.includes('冬') : w.temp<22 ? /春|秋/.test(s) : s.includes('夏')))
  }))
  if(w.temp>=22) groups[0]=[0]
  else if(w.temp>=10) groups[0]=(w.temp<=18 && scene!=='运动') ? groups[0].concat(0) : [0].concat(groups[0])
  return groups
}
function options(scene, w, rules, history=false) {
  if(demo.emptyWardrobe && !history)return {sets:[],why:'衣橱还是空的，先录入几件衣物吧。'}
  const groups=pool(scene,w,rules)
  const missing=['外套','上装','下装','鞋履'].filter((n,i)=>!groups[i].length)
  const forbidden=rules.map(r=>r.combo)
  // 优先让不同搭配同时改变上装与下装，穷举兜底以免遗漏可用组合。
  let all=[[]]
  groups.forEach(g=>{all=all.reduce((out,row)=>out.concat(g.map(id=>row.concat(id))),[])})
  const firsts = Array.from({length:4},(_,i)=>groups.map(g=>g[i%g.length]))
  const seen=new Set()
  const sets=missing.length?[]:firsts.concat(all).map(s=>s.filter(Boolean)).filter(s=>{
    const k=key(s)
    if(seen.has(k)||forbidden.includes(k))return false
    seen.add(k);return true
  })
  const why=missing.length?'缺少可用的'+missing.join('、')+'，可以补充衣物或调整排除设置。':'现有搭配都已被拒绝，可以调整场合或撤销反馈。'
  return {sets,why}
}
function reason(ids,scene,w) {
  const outer=ids.find(id=>info(id).type==='外套')
  const top=info(ids.find(id=>info(id).type==='上装')).name
  if(scene==='通勤' && outer && w.temp>=10 && !/雨|雪/.test(w.sky)){
    return '通勤路上穿'+info(outer).name+'，室内单穿'+top+'。'
  }
  const lead=w.temp<10?'气温较低，穿上'+info(outer).name+'保暖':w.temp>=22?'天气偏暖，单穿'+info(ids[0]).name+'更轻便':
    outer?'早晚偏凉，'+info(outer).name+'方便穿脱':'气温温和，轻装出门就好'
  const end=/雨|雪/.test(w.sky)?'出门记得带伞。':({'通勤':'进办公室后可以脱下外套。','日常':'适合日常出门。','运动':'运动时留些活动空间。','正式':'利落的线条适合正式场合。'})[scene]
  return lead+'，'+(scene==='通勤'&&!outer&&!/雨|雪/.test(w.sky)?'适合通勤。':end)
}
const storageKey='r3-outfits-demo-v1'
function seed(){
  const dates=[1,4,3,5,2,4,3]
  const history=[]
  let sequence=0
  for(let back=29;back>=1;back--){
    const n=dates[back%7]
    for(let j=0;j<n;j++){
      sequence++
      const scene=scenes[[1,0,2,1,3,0,1,0,1,2][sequence%10]]
      const w=weather('杭州',{temp:18,sky:phenomena[[1,0,2,0,3][(back+j)%5]]})
      const original=options(scene,w,[],true).sets[j%3]
      history.push({id:'h'+sequence,date:day(-back),at:pad(7+j*2)+':20',scene,sky:w.sky,original,
        adopted:sequence%3!==0?original:null,rejected:sequence%6===3})
    }
  }
  return history
}
function load(){
  const yesterday=wx.getStorageSync(storageKey)
  if(yesterday && yesterday.date===day())return yesterday
  const previous=yesterday&&yesterday.records
  const user=getApp().globalData.user||{}
  const scene=scenes.includes(user.scene)?user.scene:'日常'
  const w=cities.includes(user.city)?weather(user.city):{city:'',manual:false}
  return {date:day(),scene,w,rules:(yesterday&&yesterday.rules)||[],
    records:previous||seed(),currentId:null}
}
function save(state) { wx.setStorageSync(storageKey,state) }
function current(state){return state.records.find(r=>r.id===state.currentId)}
function generate(s, scene, w, another=false){
  const previous=current(s)
  const {sets,why}=options(scene,w,s.rules)
  if(!sets.length)return why
  let i=0
  if(another && previous){
    const index=sets.findIndex(ids=>key(ids)===key(previous.ids))
    if(index>=0 && sets.length===1)return '暂无其他可用搭配'
    i=(index+1)%sets.length
  }
  const ids=sets[i]
  const id='r'+(s.records.length+1)
  const record={id,date:day(),at:time(new Date()),scene,sky:w.sky,original:ids.slice(),ids,adopted:null,rejected:false}
  s.records.push(record)
  Object.assign(s,{currentId:id,scene,w})
  return ''
}
function candidates(s,id){
  const r=current(s)
  if(!r||!r.ids.includes(id))return []
  const other=r.ids.filter(x=>x!==id)
  const possible=options(s.scene,s.w,s.rules).sets
  return closet.filter(x=>x.type===info(id).type && !r.ids.includes(x.id) &&
    possible.some(ids=>key(ids)===key(other.concat(x.id))))
}
function replace(s,id,newId){
  if(!candidates(s,id).some(x=>x.id===newId))return false
  const r=current(s)
  r.ids=r.ids.map(x=>x===id?newId:x)
  return true
}
function feedback(s,id){
  const r=current(s)
  if(!r || (id && !r.ids.includes(id)))return
  const rule={id:r.id,item:id||null,combo:id?null:key(r.ids),name:id?info(id).name:names(r.ids)}
  if(!id)r.rejected=true
  s.rules.unshift(rule)
  s.currentId=null
  return {rule,error:generate(s,s.scene,s.w)}
}
function revoke(s,id){
  s.rules=s.rules.filter(x=>x.id!==id)
}
function aggregate(list){
  const total=list.length
  const adopted=list.filter(x=>x.adopted).length
  const rejected=list.filter(x=>x.rejected).length
  return {total,adopted,rejected,rate:total?Number((adopted*100/total).toFixed(1))+'%':'—'}
}
function summary(s,f){
  const records=s.records.filter(r=>r.date>=f.start&&r.date<=f.end&&(!f.scene||f.scene===r.scene)&&(!f.sky||f.sky===r.sky))
  const totals=aggregate(records)
  const grouped={}
  records.forEach(r=>{if(!grouped[r.date])grouped[r.date]=[];grouped[r.date].push(r)})
  // 区间汇总始终覆盖全部日期。长区间只分段传送图表，防止单次更新过大。
  const dates=[]
  const end=f.plotEnd||f.end
  const first=day(-30,dateOf(end))
  const start=first>f.start?first:f.start
  const next=day(31,dateOf(end))
  const plot={start,end,prev:start>f.start?day(-1,dateOf(start)):'',next:end<f.end?(next<f.end?next:f.end):''}
  for(let cursor=start;cursor<=end;cursor=day(1,dateOf(cursor))){
    dates.push({date:cursor,label:cursor.slice(5).replace('-','/'),...aggregate(grouped[cursor]||[])})
  }
  const peak=Math.max(2,...dates.map(d=>d.total))
  const scale=Math.ceil(peak/2)*2
  const bars=dates.map(d=>({...d,h:d.total/scale*100,a:d.adopted/scale*100}))
  const counts=scenes.map(name=>({name,count:records.filter(r=>r.scene===name).length}))
    .sort((a,b)=>b.count-a.count)
    .map(x=>({...x,pct:totals.total?Math.round(100*x.count/totals.total):0}))
  return {records,totals,bars,scale,counts,plot}
}
module.exports={demo,scenes,cities,phenomena,day,time,label,weather,info,names,key,load,save,current,generate,
  reason,candidates,replace,feedback,revoke,summary}
