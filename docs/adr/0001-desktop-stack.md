# ADR 0001 · 独立 HWND 与本地面板

2026-12-08。在 Windows 10 22H2 x64、120 DPI、WebView2 158.0.4370.61 上运行了 tests/render-probe。生成的 canvas 视频在 WebView2 中播放、暂停、恢复。原窗口移位、改尺寸、注册快捷键、显示原生菜单、隐藏浏览器控件、切换本地 Unicode 文本框及窗口完全隐藏均通过。小样验证了顶层静态表面的不透明度属性；产品把非零隐藏不透明度用于最近内容的静止快照，捕获超时采用中性背景。硬件视频及 DRM 的透明合成仍取决于具体设备和网站。小样的文本赋值没有覆盖物理 IME 候选窗口操作。

选择 .NET 10 LTS、自包含 Windows x64 WinForms 外壳与 Evergreen WebView2。窗口、负坐标、系统会话与托盘可以使用现有 Windows 接口，统一 HTML 面板承载设置、书架与离线编辑器。WPF 普通 WebView2 同样有 HWND airspace；CompositionControl 带来额外视频合成约束。当前设计显式隐藏外网子窗口，免去 WPF 叠层和第二套 Rust 宿主。原型测试命令及产品进程树测量见验收文档。使用系统浏览器引擎不构成内存上限。

本地面板的虚拟 HTTPS 根目录只映射随包静态资源。外网页面在独立 WebView2 和 UDF 内运行，宿主仅接受固定的 media-ready 消息。受控的本地键值存储按设置和草稿分目录，外部内容、图书和工作台权限各异。小说使用无同源特权的 iframe。实体尺寸以每显示器 DPI 处理，布局采用 CSS 像素，网页缩放独立持久化。

.NET 10 的 LTS 周期与 Windows 版本的系统服务周期分开。[.NET 生命周期](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core) · [微软 WPF airspace 说明](https://learn.microsoft.com/en-us/microsoft-edge/webview2/platforms/wpf) · [WebView2 安全指南](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security) · [组合控件限制](https://github.com/MicrosoftEdge/WebView2Feedback/blob/main/specs/WPF_WebView2CompositionControl.md)

## Windows 兼容口径

| 系统 | 本项目证据与厂商服务范围 |
| --- | --- |
| Windows 10 22H2 x64，build 19045 | 本机真实窗口、导入编辑、安装生命周期和截图的环境。Home/Pro 的常规服务于 2025-10-14 结束。微软的 .NET 10 支持矩阵没有列出普通 22H2 桌面版。WebView2 对 22H2 的更新期限至少到 2028 年 10 月。 |
| Windows Server 2025 x64 | 使用 GitHub 托管 runner 从干净检出构建与运行安装测试，结果按具体 Actions run 记录。 |
| Windows 11 x64 | .NET 10 对指定在服 Windows 11 版本有厂商支持。本版尚无 Windows 11 实体桌面实测记录。 |
| x86 / 原生 ARM64 | 本次发行资产仅提供 win-x64。 |

资料核查于 2026-12-08。[微软 Windows 10 生命周期](https://learn.microsoft.com/en-us/lifecycle/products/windows-10-home-and-pro) · [.NET 10 受支持系统表](https://github.com/dotnet/core/blob/main/release-notes/10.0/supported-os.md) · [Edge 与 WebView2 支持系统](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-supported-operating-systems)
