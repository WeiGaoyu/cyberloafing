[English](README.en.md) · 简体中文

<img src="brand/logo-128.png" width="78" alt="cyberloafing 抱鱼吉祥物">

# cyberloafing

工作间隙用的 Windows 悬浮浏览器、阅读器和离线工作台。移开鼠标可以静音并隐藏视频，打开锁定工作台可以接着写文档，返回时保留同一个网页会话。

[Windows 构建与安装包](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml) · [发行页](https://github.com/WeiGaoyu/cyberloafing/releases) · [使用指南](docs/guide.md) · [反馈](https://github.com/WeiGaoyu/cyberloafing/issues)

[![Windows 构建](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml/badge.svg)](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml) [![Apache 2.0](https://img.shields.io/badge/license-Apache--2.0-2563eb)](LICENSE)

[![Stars](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.stars&label=stars)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics) [![Forks](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.forks&label=forks)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics) [![安装包下载](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.downloads&label=downloads)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics)

**cyberloafing v0.1（0.1.0）· Windows x64 · 免费开源。** 下载 EXE 后双击即可安装。安装器未使用 Authenticode 代码签名。

[下载安装器 EXE](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/cyberloafing-0.1.0-windows-x64-setup.exe) · [同一安装器的 ZIP 包](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/cyberloafing-0.1.0-windows-x64-setup.zip) · [SHA-256 校验值](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/SHA256SUMS.txt) · [v0.1.0 更新说明](docs/release-notes-v0.1.0.md)

## 使用

| 入口 | 能做什么 |
| --- | --- |
| 网页与视频 | 在真实 WebView2 打开 HTTP/HTTPS 网址，管理站点、前进后退、查找、收藏和每站点宽度/缩放。隐藏前宿主静音，恢复时只续播应用暂停的媒体。 |
| 小说 | 导入 UTF-8 或常见中文编码 TXT、EPUB，按目录阅读，搜索当前章节，保存书签和语义位置。 |
| 漫画 | 图片文件夹或 CBZ，JPG/PNG/WebP，自然排序、左右阅读、单页/长条、缩放与平移。 |
| 本地工作台 | 可编辑的文档、带公式的表格、可移动对象的幻灯片、多文件代码编辑器。四种工作台离线运行并独立保存草稿。 |

双击安装器，选择语言和当前用户可写的路径。软件自带 .NET 桌面运行时，缺少 WebView2 时会使用微软签名的安装引导联网下载。首次使用从首页进入内容。默认移出延迟为 100 毫秒。

| 默认快捷键 | 用途 |
| --- | --- |
| Ctrl+Alt+Space | 显示或隐藏 |
| Ctrl+Alt+W | 锁定可编辑工作台 / 返回原内容 |
| Ctrl+Alt+H | 立即完全隐藏 |

在**设置 → 常规**切换语言。在**托盘与快捷键**勾选项目、预览菜单或更换冲突热键。设置、关于和退出始终可用。在**窗口与触发**可框选区域、调整延迟、选择透明静止预览或自动工作台。锁定工作台内鼠标移动不会切回视频。

## 升级、卸载与隐私

升级前从托盘退出旧 HoverVideo，运行新安装器，按向导确认原数据迁移和新路径。旧登录状态取决于站点。软件内“关于 → 卸载应用”或 Windows 已安装应用都可打开卸载向导。默认保留设置、草稿、读物副本和网站会话。清理选项按三类独立选择。在本机访问网页与检查更新会使用网络，软件没有内置遥测。详情见[迁移说明](docs/migration.md)。

本机运行平台为 Windows 10 22H2 x64。第三方登录、直播、DRM 和网页许可由相应站点决定。桌面工作台使用自有文件模型。实际覆盖的站点、DPI、浏览历史清理和资源占用见[Windows 验收报告](docs/windows-acceptance.md)、[网页导航与隐私验收](docs/navigation-checks.md)和[性能报告](docs/performance.md)。

## 实际界面

![真实 Windows 构建的中文首页](docs/screenshots/home-zh.png)

![显示、隐藏、工作台编辑与恢复](docs/demo/interaction.gif)

[网页与视频](docs/screenshots/web-video.png) · [小说](docs/screenshots/novel.png) · [漫画](docs/screenshots/comic.png) · [文档](docs/screenshots/workbench-document.png) · [表格](docs/screenshots/workbench-sheet.png) · [演示](docs/screenshots/workbench-slides.png) · [代码](docs/screenshots/workbench-code.png) · [托盘定制](docs/screenshots/tray-settings.png) · [实际托盘菜单](docs/screenshots/tray-menu.png) · [安装](docs/screenshots/installer-zh.png) · [卸载](docs/screenshots/installer-uninstall-zh.png)

## 架构与开发

![桌面宿主、独立网页视图、隔离阅读区、本地存储和安装器](docs/architecture.svg)

.NET 10 LTS + WinForms + WebView2。使用 global.json 指定的 SDK 和 PowerShell 7 运行 `./scripts/build.ps1`，Windows CI 同样执行构建与打包。开发和发布细节见[架构决策](docs/adr/0001-desktop-stack.md)、[设计规范](docs/design-system.md)、[构建与发布](docs/release.md)及[贡献指南](CONTRIBUTING.md)。增强项包括小说分页、漫画双页及更广泛的 Windows 设备验证。

## 仓库统计

![自首次成功采样起的 Stars、Forks 与正式安装包累计下载数](https://raw.githubusercontent.com/WeiGaoyu/cyberloafing/metrics/trends.svg)

计划每天北京时间 11:17 采集一次。下载数合计正式发行的 Setup EXE 与 ZIP，每个资产按 GitHub 提供的下载次数计入。[统计口径与原始数据说明](docs/metrics.md)

**Wei Gaoyu** · [原始仓库](https://github.com/WeiGaoyu/cyberloafing) · [Apache-2.0](LICENSE) · [NOTICE](NOTICE) · [第三方声明](THIRD_PARTY_NOTICES.md) · [素材来源](ASSET_LICENSES.md)
