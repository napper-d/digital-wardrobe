# digital-wardrobe · 数字衣橱（微信小程序）

管理个人衣橱、按天气与场合推荐搭配、模拟试穿。页面通过 `utils/request.js` 直接调用后端 `digital-wardrobe-server` 的真实接口，不再使用本地假数据。

设计文档在平级目录：`../design/`（概要设计规约）、`../requirement specification/`（需求与分析规约）。

## 运行

1. 启动后端（`../digital-wardrobe-server`）：真实外部服务用 `.\run-local.ps1`，本地演示可用 `.\run-local.ps1 -DevStub`，默认监听 `http://127.0.0.1:8080`。
2. 微信开发者工具 → 导入项目，目录选**本文件夹**（不要再选它的上级目录）。
3. AppID 用 `wx19dc1ca97188d421`（正式小程序）；本地联调需在“详情 → 本地设置”勾选“不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书”。
4. 编译后进首页。首次请求会自动 `wx.login` 换取登录令牌并保存在本地。

## 接口地址配置

`utils/config.js`：

- `mode: 'local'`：`wx.request` 直连 `baseUrl`（默认 `http://127.0.0.1:8080`），用于本地联调。
- `mode: 'cloud'`：`wx.cloud.callContainer` 调用云托管服务，需填写 `cloudEnv` 与 `cloudService`。

令牌失效（`5001/5002`）时请求层会自动重新登录并重试一次。

## 目录

```
app.js / app.json / app.wxss   全局入口、tabBar、样式变量
utils/config.js                运行环境配置（本地 / 云托管）
utils/request.js               请求封装：自动登录、令牌、云托管切换、重试
utils/api.js                   四个子系统的接口清单
utils/format.js                日期、天气图标、品类样式等格式化
utils/cities.js                与后端种子数据一致的 16 个预置城市
pages/user/                    R4：首页、我的（昵称、头像、常用城市/场合、温度单位、退出登录）
pages/clothing/                R1：衣橱、衣物详情、衣物录入/编辑（上传、识别建议、标签选择、删除撤销）
pages/recommend/               R3：今日推荐（天气、场合、换一套、替换单件、采用、拒绝/排除与撤销）、推荐统计
pages/tryon/                   R2：模拟试穿、人体档案、我的搭配、试穿历史、搭配编辑
components/                    公共组件
```

## 页面与接口

| 页面 | 说明 |
|---|---|
| `pages/user/home/home` | 首页：问候、天气、今日搭配（换一套/模拟试穿/采用）、无常用城市时引导到推荐页定位或手动选择城市 |
| `pages/user/profile/profile` | 我的：头像上传（人体照片用途）、昵称、常用城市搜索、常用场合、温度单位、恢复默认、退出登录 |
| `pages/clothing/index/index` | 衣橱：统计、品类/颜色/季节筛选、分页列表、多选批量删除与撤销 |
| `pages/clothing/detail/detail` | 衣物详情、推荐引用提示、编辑、删除与撤销 |
| `pages/clothing/edit/edit` | 衣物新增为批量录入：一次最多选 10 张照片，逐张上传并调用单张识别接口，逐条确认品类/子类/主色/季节后单独保存，可把一条已填属性套用到其余未完成条目；上传失败可重试，未识别可手工填写；编辑时仍为单张表单（照片不可更换、版本冲突刷新） |
| `pages/recommend/index/index` | 今日推荐：无常用城市时自动尝试定位解析并保存城市（拒绝/失败/超时提示手动搜索或从常用城市选择），天气快照/手动天气、场合切换、换一套、替换单件、采用、整套拒绝、单件排除、反馈管理撤销 |
| `pages/recommend/stats/stats` | 推荐统计：近 7 天/近 30 天/自定义日期、场合与天气筛选、采用率、每日趋势、场合分布、明细 |
| `pages/tryon/index/index` | 模拟试穿：人体档案入口、当前搭配、更换单品、确认同意后提交并轮询结果 |
| `pages/tryon/profile/profile` | 人体档案：正面全身照上传、尺寸校验、新建/更新/删除（版本冲突处理） |
| `pages/tryon/outfits/outfits` | 我的搭配：列表、新建、从今日推荐保存、编辑、去试穿、删除 |
| `pages/tryon/history/history` | 试穿历史：分页、结果图放大、再次试穿、删除 |
| `pages/tryon/edit/edit` | 搭配编辑：选单品（连体装/套装与专用服装任一件，或上装/外套 + 裤装/裙装；其余品类可选）、命名、保存 |

## 品类与搭配口径

- 品类共 10 个：外套、上装、裤装、裙装、连体装、套装与专用服装、家居服、鞋履、配饰、其他；子类共 91 个，由后端 `tag_option` 字典下发，前端动态读取，不再硬编码旧品类。
- 推荐基本搭配为「上装 + 裤装/裙装 + 鞋履」或「连体装 + 鞋履」，低温按规则叠加外套；搭配编辑与试穿校验与此一致。
- 定位仅在推荐页无常用城市时触发：`wx.getLocation` 坐标只用于当次 `/user/city/resolve` 解析，确认城市后才保存常用城市；不保存坐标、不写日志。

## 约定

- 底栏是 `app.json` 的原生 `tabBar`，**不要**在页面里自己画底栏。
- 样式变量统一在 `app.wxss`，不逐页另起一套配色。
- 加页面要改 `app.json` 的 `pages`。
- 试穿页与搭配编辑页之间通过 `getApp().globalData.tryonChoice` 传递当前选择。
