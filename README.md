# digital-wardrobe

旅途印济小程序。帮用户管理衣橱、按天气与场合推荐搭配、模拟试穿。

设计文档在平级目录：`../design/`（概要设计规约、2.4 截图）、`../requirement specification/`（需求与分析）。

## 运行

1. 微信开发者工具 → 导入项目，目录选本文件夹
2. AppID 用 `wx520e42bf30166997`（无 AppID 时用 `touristappid`）
3. 编译后进入首页

## 目录

```
app.js / app.json / app.wxss   全局入口与样式变量
pages/user/                    R4：登录、首页、个人信息
pages/clothing/                R1：衣橱、衣物详情、衣物录入
pages/recommend/               R3：今日推荐、推荐统计
pages/tryon/                   R2：模拟试穿、人体档案、我的搭配、试穿历史
components/                    公共组件
mock/                          原型阶段假数据，实现阶段替换为接口请求
```

当前只有首页 `pages/user/home/home`。

## 约定

- 新页面放在 `pages/<自己的域>/` 下，数据放 `mock/`。
- 样式变量统一在 `app.wxss`，不逐页另起一套配色。
- 实现阶段只替换 `mock/` 的数据来源，页面结构不动。
- 2.4 的截图从 `main` 的代码截，截图和代码同源。

## 提交方式

这一阶段不做分支，所有人直接向 `main` 提交：

1. 提交前先 `git pull --rebase`
2. 开发者工具里编译通过再提交
3. 只改自己域下的目录，跨域改动先在群里说一声
4. 提交信息写清楚，例如 `R1: 衣橱页列表与筛选`
5. 加页面要同时改 `app.json`，改完立刻提交，不要攒着
