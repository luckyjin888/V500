# V500 Web Preview 0.1.0

V500 的独立 Web 管理界面预览，使用 AdminLTE 4.10.5（MIT）作为 UI 基础。此目录与现有 Obsidian 插件运行包分开。

## 当前范围

- AdminLTE 4 响应式后台布局，V500 品牌化侧边栏。
- 仪表盘、机器人、策略、交易记录、用户管理、服务器监控、平台设置页面。
- 页面切换和交易记录前端筛选。
- 使用明确标注的虚构演示数据。
- 未引入数据库、登录凭证收集或真实交易控制。

## 重要限制

**这是前端预览，不是可供真实用户注册和交易的生产平台。** 注册/登录、Supabase Auth、数据库、行级安全（RLS）、服务器 API、Hummingbot V2 连接、交易所凭证管理和 uc8640 监控均未接入。不要输入真实密码、API Key 或资金信息。所有演示数字均为虚构数据。

## 本地预览

可以直接用浏览器打开 `index.html`。如果浏览器限制本地资源，可在此目录启动静态服务器：

```bash
python3 -m http.server 8000
```

然后访问 `http://localhost:8000`。

## Cloudflare Pages

- Root directory：`web`
- Build command：留空（静态 HTML）
- Build output directory：`/`
- 不需要数据库或服务器来展示当前静态预览。

正式上线用户账号、个人数据和量化控制前，必须先完成后端 API、身份认证、数据隔离、安全审计和端到端测试。

## 版本说明

此 Web 预览版本为 `0.1.0`。现有 V500 Obsidian 插件版本仍为 `0.3.3`，两者独立版本管理；本次不会把 Web 预览误标成 Obsidian 插件新版本。