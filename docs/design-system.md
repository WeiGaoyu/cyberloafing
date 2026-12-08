# 界面与素材 · Design notes

首页从一个下拉菜单进入四个频道。关于页让抱鱼人物、作者和 GitHub 图标在同一块浅色卡片中出现。版本、更新、许可和本机操作各有位置。静态网页使用 GitHub 支持的居中 HTML。小窗使用系统字体 Segoe UI 和 Microsoft YaHei UI。

| 参考与取舍 | 在产品里的用法 |
| --- | --- |
| Microsoft Fluent 2 的通知层级 | 右上角采用淡蓝表面、深蓝正文、状态图标和底部两秒倒计时。新提示重启计时，开启“减少动态”时分段提示剩余时间。 [Fluent Toast](https://fluent2.microsoft.design/components/web/react/core/toast/usage/) |
| shadcn/ui 的 Item 与 Google 的设计提示指南 | 以「身份、版本操作、资料」组织关于页。身份行仅保留 GitHub 图标，带可访问名称。设计描述指定用户要做的事、层级、颜色和窄窗行为。 [Item](https://ui.shadcn.com/docs/components/item) · [Stitch prompt guide](https://discuss.ai.google.dev/t/stitch-prompt-guide/83844) |
| LibreOffice Notebookbar、VS Code 官方布局 | 本地文档、表格、演示使用可操作的功能区，代码使用深色活动栏、资源管理器、文件标签和面包屑。图标和示例内容为本项目绘制。 [Notebookbar](https://help.libreoffice.org/latest/en-US/text/shared/01/notebook_bar.html) · [VS Code UI](https://code.visualstudio.com/docs/getstarted/userinterface) |
| Foliate、calibre 和 OpenComic | 把排版和翻页偏好放进读物自己的设置中。小说支持逐屏阅读与连续滚动，漫画让 Ctrl＋滚轮围绕指针缩放。 [Foliate](https://github.com/johnfactotum/foliate) · [calibre viewer](https://manual.calibre-ebook.com/viewer.html) · [OpenComic controls](https://github.com/ollm/OpenComic/blob/master/languages/en.json) |
| GitHub Primer 数据可视化 | 统计卡用 GitHub 浅色和深色令牌、左对齐计数、独立颜色和迷你趋势线。单日数据画一个点。 [Primer](https://primer.style/product/ui-patterns/data-visualization/) |

设置分类在宽窗自适应最长文本。窄窗切成可横向滚动的单行标签，内容区有自己的滚动条。托盘菜单优先取 Explorer 提供的图标矩形，再按显示器工作区选择弹出位置。原生图钉贴在最小化按钮左边。

The blue-haired mascot keeps its original artwork. The mint fish uses ImageGen, transparent masters and locally rendered icon sizes. [Artwork and exact prompts](../brand/README.md) · [Asset licenses](../ASSET_LICENSES.md)


## 实现参考 · Other references

核查日期为 2026-12-08。下列仓库按本次读取的提交记录。功能参考与本产品分发的第三方代码分别登记，组件及许可见根目录 THIRD_PARTY_NOTICES.md。

| 项目与核查版本 | 原仓库许可 | 查看内容 | 在 cyberloafing 的采用方式 |
| --- | --- | --- | --- |
| [boniu · f3e7ac5](https://github.com/LawmanMuhei/boniu/tree/f3e7ac5331be423ee651912ad8234c70cdea87ba) | MIT | README、LICENSE、MainForm.Settings.cs | 单独处理拖动/菜单、会话断开和浏览器原生静音 |
| [loafishing · f54243f](https://github.com/tabris17/loafishing/tree/f54243f6b6c13240a6b38e3f0455bc9bd16607a7) | MIT | README、LICENSE、loafishing/settings.js | 记忆站点显示参数。Windows 宿主负责透明预览与指针触发 |
| [hoverglass · 4c654b4](https://github.com/LOLCODED/hoverglass/tree/4c654b4f84b6a1faa324e943cfefd046a6c8c73d) | MIT | README、LICENSE、src/settings.ts、上游预览入口 | 分开保持显示与位置锁定。按工作区约束窗口，漫画可拖动平移 |
| [Flow Launcher · 895fc8a](https://github.com/Flow-Launcher/Flow.Launcher/tree/895fc8aa360ec2f68cf76cb796b4d5d6ff7b4c61) | MIT | README、LICENSE、设置结构与下载入口 | 设置按用户操作分组，热键冲突提供反馈，中英资源采用稳定键 |
| [Koodo Reader · e800025](https://github.com/koodo-reader/koodo-reader/tree/e8000255b7c939e5764aeeadc9b943d4ee8d2cf2) | AGPL-3.0 | README、LICENSE、bookCardItem 组件 | 借鉴书架、进度、继续阅读的交互。独立实现阅读界面，使用 MIT 许可的 Foliate.js 解析组件 |
| [Komikku · a4e8a62](https://github.com/komikku-app/komikku/tree/a4e8a628319109ef13fae524662fd63f4010df72) | Apache-2.0 | README、LICENSE、Android 阅读项目及预览资源组织 | 漫画单页/长条、阅读方向与页码分开保存。Windows 发布包使用本站阅读实现 |

平台选型参考 [WebView2 安全](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security)、[用户数据文件夹](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/user-data-folder)、[Runtime 分发](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)、[Inno AppId](https://jrsoftware.org/ishelp/topic_setup_appid.htm) 和 [GitHub Release assets](https://docs.github.com/en/rest/releases/assets)。界面语义色和布局参考 [Fluent 2](https://fluent2.microsoft.design/design-tokens)。品牌人物与托盘鱼另行生成，产品截图取自本项目。
