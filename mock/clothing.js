// 原型阶段的假数据，实现阶段替换为接口请求

const edit = {
  photo: { icon: '🧥', tone: 't-a' },
  editing: false,
  recognized: true,
  complete: true,
  suggestions: [
    { label: '品类', value: '外套', confidence: '92%' },
    { label: '子类', value: '风衣', confidence: '81%' },
    { label: '主色', value: '米色', confidence: '77%' },
    { label: '季节', value: '春秋', confidence: '64%' }
  ],
  fields: [
    { label: '品类', value: '外套', placeholder: '请选择品类', required: true },
    { label: '子类', value: '风衣', placeholder: '请选择子类', required: true },
    { label: '主色', value: '米色', placeholder: '请选择主色', required: true }
  ],
  seasons: [
    { name: '春', on: true },
    { name: '夏', on: false },
    { name: '秋', on: true },
    { name: '冬', on: false }
  ]
}

// 必填项为空：保存按钮置灰
const editEmpty = JSON.parse(JSON.stringify(edit))
editEmpty.complete = false
editEmpty.fields.forEach((f) => { f.value = '' })
editEmpty.seasons.forEach((s) => { s.on = false })

// 识别失败：建议区转提示，四项留空待填
const editFailed = JSON.parse(JSON.stringify(editEmpty))
editFailed.recognized = false
editFailed.suggestions = []

module.exports = {
  stats: {
    total: 32,
    categories: [
      { name: '外套', count: 6 },
      { name: '上装', count: 11 },
      { name: '下装', count: 9 },
      { name: '鞋履', count: 6 }
    ]
  },
  filters: [
    { name: '品类', options: ['全部', '外套', '上装', '下装', '鞋履'] },
    { name: '颜色', options: ['全部', '米色', '黑色', '白色'] },
    { name: '季节', options: ['全部', '春', '夏', '秋', '冬'] }
  ],
  items: [
    { id: 7, icon: '🧥', tone: 't-a', name: '米色风衣', meta: '外套 · 风衣 · 春秋', selected: true },
    { id: 8, icon: '👕', tone: 't-b', name: '白色针织衫', meta: '上装 · 针织衫 · 冬', selected: false },
    { id: 9, icon: '👖', tone: 't-b', name: '直筒牛仔裤', meta: '下装 · 牛仔裤 · 四季', selected: false },
    { id: 10, icon: '👟', tone: 't-d', name: '白色板鞋', meta: '鞋履 · 板鞋 · 四季', selected: false }
  ],
  detail: {
    icon: '🧥',
    tone: 't-a',
    name: '米色风衣',
    rows: [
      { label: '品类', value: '外套' },
      { label: '子类', value: '风衣' },
      { label: '主色', value: '米色' },
      { label: '适用季节', value: '春 · 秋' },
      { label: '最后保存', value: '2026-01-15 21:10' }
    ]
  },
  edit,
  editEmpty,
  editFailed
}
