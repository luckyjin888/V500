# V500 Web Preview 0.1.0

V500 数字资源发现与管理界面的独立网页预览，使用 AdminLTE 4.10.5（MIT）作为 UI 基础。它不改变现有 Obsidian 插件的原生界面，也不取代 Python 桌面管理器。

## 产品范围

V500 的产品范围保持为数字资源发现、评估、推荐、比较和管理，一级类别只有：
- 插件；
- 知识库；
- 其他数字资源（开源项目、AI 模型与服务、软件工具、工作流与智能体、数据集、模板与资源包等）。

此预览提供资源首页、类别导航、搜索/行业/类型筛选、官方来源链接、浏览器本地收藏，以及最多四项的比较清单。资源数据来自仓库的 `shared/resource-catalog.json`，网页副本由 CI 校验一致性。

## 明确不包含

本项目不提供量化交易平台功能：不包含机器人控制、交易策略执行、交易记录、交易所接入或服务器交易监控。也不包含注册登录、云端用户数据库或用户管理后台；这些不属于本次 V500 更新范围。

## 预览与数据边界

- 当前网页为静态预览，所有收藏/比较状态仅保存在当前浏览器的 localStorage。
- 插件目录与安全安装流程仍由现有 V500 Obsidian/桌面适配器维护；本预览不会安装、启用、更新或卸载插件。
- 资源许可、价格、维护状态和评估信息以目录中的来源及证据状态为准；未知信息不会猜测。
- 编辑精选顺序只是目录导航，不是质量评分、实时排行榜或独立安全审计。
- 不读取 Obsidian Vault，不上传私人笔记，不收集密码、API Key 或资金信息。

## 本地预览

从仓库根目录启动静态服务器：

```bash
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000/web/`。不要直接双击 HTML 文件，因为浏览器可能阻止读取资源目录 JSON。

## Cloudflare Pages

- Root directory：仓库根目录（留空）。
- Build command：`mkdir -p web/data && cp shared/resource-catalog.json web/data/resources.json`
- Build output directory：`web`
- 这是静态预览，不需要数据库或常驻服务器。

## 版本说明

此 Web 预览版本为 `0.1.0`。现有 Obsidian 插件版本独立管理；本 PR 不修改根目录 `manifest.json`、插件发布工作流或正式 Release。