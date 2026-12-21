# digital-wardrobe · 数字衣橱

微信小程序。管理个人衣橱、按天气与场合推荐搭配、模拟试穿。

设计文档在平级目录：`../design/`（概要设计规约）、`../requirement specification/`（需求与分析规约）。

## 运行

1. 微信开发者工具 → 导入项目，目录选**本文件夹**（不要再选它的上级目录）
2. AppID 用 `wx520e42bf30166997`；没有权限时选“不使用 AppID”
3. 编译后进首页，底部四个 tab 可切换

## 目录

```
app.js / app.json / app.wxss   全局入口、tabBar、样式变量
pages/user/                    R4：首页、个人信息
pages/clothing/                R1：衣橱、衣物详情、衣物录入
pages/recommend/               R3：今日推荐、推荐统计
pages/tryon/                   R2：模拟试穿、人体档案、我的搭配、试穿历史
components/                    公共组件
mock/                          原型阶段假数据，实现阶段替换为接口请求
```

## 页面归属

| tab / 入口 | 页面 | 负责 | 状态 |
|---|---|---|---|
| 首页 | `pages/user/home/home` | R4 | 有内容，待收敛 |
| 衣橱 | `pages/clothing/index/index` | R1 | 原型完成：统计、三组筛选、列表、多选与批量删除弹窗 |
| 推荐 | `pages/recommend/index/index` | R3 | 原型完成：天气与场合、单件替换、换一套、采用和反馈管理 |
| 我的 | `pages/user/profile/profile` | R4 | 占位 |
| — | `pages/clothing/detail/detail` | R1 | 原型完成：详情、推荐引用提示、删除确认弹窗、撤销条 |
| — | `pages/clothing/edit/edit` | R1 | 原型完成：照片、识别建议、四项必填、保存校验 |
| — | `pages/recommend/stats/stats` | R3 | 原型完成：日期与条件筛选、指标、每日趋势、场合分布和明细 |
| — | 模拟试穿、人体档案、我的搭配、搭配编辑、试穿历史 | R2 | 未建 |

占位页里的 `ph-*` 样式在 `app.wxss`，动手时直接把卡片换成自己的内容，别删页面。

## 约定

- 新页面放在 `pages/<自己的域>/` 下，假数据放 `mock/`。
- 底栏是 `app.json` 的原生 `tabBar`，**不要**在页面里自己画底栏。
- 样式变量统一在 `app.wxss`，不逐页另起一套配色。
- 加页面要改 `app.json` 的 `pages`，改完立刻提交，别攒着——这是唯一的全局冲突点。
- 2.4 的截图从 `main` 的代码截，截图和代码同源。

## 提交

这一阶段不做分支，所有人直接向 `main` 提交：

1. 提交前先 `git pull --rebase`
2. 开发者工具里编译通过再提交
3. 只改自己域下的目录，跨域改动先在群里说一声
4. 提交信息写清楚，例如 `R1: 衣橱页列表与筛选`
