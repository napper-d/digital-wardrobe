// 会话内示例。照片临时路径仅在本机内存使用，插画不依赖用户照片。
const base = '/pages/tryon/assets/'
const clothes = ['白色针织衫','松绿色短袖','直筒牛仔裤','深灰西裤','米色风衣'].map((name,id)=>({
  id, name, slot:['上装','上装','下装','下装','外套'][id], image:base+'g'+id+'.png'
}))
function look(name,ids,id) {
  const items = clothes.filter(c=>ids.includes(c.id))
  const code = items.filter(c=>c.id<4).map(c=>c.id).join('') + Number(ids.includes(4))
  return {name,ids,id,items,summary:items.map(c=>c.name).join(' · '),image:base+'look'+code+'.png'}
}
const today = look('春日通勤',[0,2,4],1)
const rest = look('周末散步',[1,3],2)
const store = {
  profile:base+'portrait.png', selected:today, outfits:[today,rest],
  history:[{...today,id:21,time:'12月14日  09:30'},{...rest,id:20,time:'12月12日  14:10'}],
  recommendation:look('今日推荐',[0,2,4],0), next:30
}
module.exports={store,look,clothes}
