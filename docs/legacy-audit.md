# HoverVideo 基线审计 · 2026-12-08

根目录及两份解包目录均无 Git 元数据或 AGENTS.md。原始 V0.2 ZIP、V0.2 解包树、1.0.0 解包树和任务书保留在原位置。逐文件 SHA-256 见 [legacy-sha256.txt](legacy-sha256.txt)。本地 `artifacts/baseline` 存有审计时两份源码树的独立压缩备份。发布源排除原包和任务书。

V0.2 的实际源在 `HoverVideo-V0.2-Windows/HoverVideo-V0.2`。`Install.ps1` 检查 .NET Framework 4.8 和 WebView2 Runtime，下载 WebView2 SDK 1.0.2903.40，再用系统 `csc.exe` 编译 WinForms 程序。脚本先暂存程序再替换，写入当前用户快捷方式和 `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\HoverVideo`。V0.2 的卸载版本号为 `0.2`，更早安装器使用 `1.0.0`。两者走更名迁移。

`%LOCALAPPDATA%\HoverVideo\app` 是程序目录，`%LOCALAPPDATA%\HoverVideo\data` 存旧数据，`data\WebView` 为本应用浏览器用户数据。旧进程持有 `Local\HoverVideo_2026`。`settings.txt` 前两行分别是矩形和 URL；`settings-v02.txt` 按键保存 `region`, `window`, `url`, `follow`, `pinned`, `top`, `placement`, `hiddenMode`, `hiddenOpacity`, `delay`, `pageWidth`, `zoom`。矩形采用屏幕坐标 `x,y,width,height`。`pinned` 表示保持显示。模式 0/1 分别为隐藏和透明，2–5 分别为文档、表格、演示和代码预览。

`Player` 已支持鼠标区域、拖拽缩放、全局托盘、导航、网页宽度及缩放。离开时先设置宿主静音并发异步暂停指令，脚本记住由程序暂停的媒体，返回时尽量恢复。旧脚本会在隐藏状态定时遍历 DOM，旧程序对所有权限请求均拒绝。`Settings.cs` 中的四种工作画面由 `Disguise.OnPaint` 绘制，没有可编辑模型。远程页面、浏览导航、窗口、托盘、持久化、生命周期集中在一个源文件。

本机运行原包 `node --test HoverVideo-V0.2-Windows/HoverVideo-V0.2/tests/media.test.js` 通过，覆盖模拟媒体暂停/续播、手动暂停、重复状态、延迟播放和移除元素。旧 `tests/acceptance.md` 是未勾选清单。旧包的安装、直播、真实浏览器及多屏没有随包实测证据。
