# 设计与实现参考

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
