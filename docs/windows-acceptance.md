# Windows 实测 · Windows checks

在 Windows 10 x64（build 19045）、WebView2 158.0.4370.61、.NET 10.0.15 上运行产品窗口。验收程序使用隔离配置、原创 EPUB、CBZ 和回环站点的视频。中文和英文界面都通过真实 WebView2 渲染，输入送到相应控件。图形安装与升级由独立的 Windows 工作流检查。

| 场景 | 验证项 |
| --- | --- |
| 窗口与提示 | 点击原生图钉改变 TopMost，设置和持久化偏好与之同步。在右上角显示快捷键提示，底部动画为 2000 ms，计时结束后移除。 |
| 托盘与设置 | 第一次右键弹出菜单，必要项目可见，菜单和鱼图标之间有间隙。同时检查负坐标及四种边缘。两种语言在 360、480、700、900 像素的原生窗宽下验证分类单行及页面宽度。 |
| 阅读快捷操作 | 真实输入覆盖小说左右键、上下键、滚轮逐屏翻页、跨章正反向、Ctrl＋滚轮调字号与保存偏好。漫画单页和长条缩放后保留当前页。在 Windows 产品外壳检查 Ctrl＋滚轮不改变整窗比例。 |
| 保持工作台 | 正在播放的视频切入工作台后，移动至正文和标题栏右上角、切换编辑器、隐藏再唤回都保持遮挡和静音。点击恢复后保留同一浏览会话。普通隐藏及透明预览仍按所选行为恢复。 |
| 内容与草稿 | EPUB 切章，CBZ 翻页，文档输入，表格计算，幻灯片添加与代码编辑。清理最近列表保留草稿，列表收起设置和文档编辑都能落盘。重启后重新打开原草稿。 |
| 交互与快捷键 | 独立浏览器测试操作功能区、标尺、缩放、工作表名称、备注、文件树和查找。实际注册占用组合键，成功提示冲突，改用空闲键后触发命令。 |
| 网页 | 同一视频的隐藏与续播、手动暂停、多音轨、外部窗口确认、另存为取消和确认、系统浏览器交接。 |

[原生图钉实拍](screenshots/caption-pin.png) · [快捷键提示](screenshots/toast-zh.png) · [鼠标移出后的工作台](screenshots/auto-workspace.png) · [小说阅读选项](screenshots/novel-controls.png)

[窗口与编辑器结果](../tests/acceptance/evidence/windows.json) · [重启](../tests/acceptance/evidence/restart.json) · [系统事件](../tests/acceptance/evidence/system.json) · [网页交互](../tests/acceptance/evidence/webflow.json) · [性能](performance.md) · [导航](navigation-checks.md) · [数据边界](security-review.md)

The tests use the production Shell and real WebView2 controls. Session-lock and disconnect notifications are delivered to their registered handler. Local interactive coverage is Windows 10 on two monitors. The release workflow covers a clean Windows Server runner, system registration, retained data, a changed program path, launching WebView2 and the graphical uninstall entry point. Physical Windows 11, DRM playback and third-party sign-in have separate environment requirements. [Windows build and installer](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml)

```powershell
$qa = Join-Path ([IO.Path]::GetTempPath()) ('cyberloafing-acceptance-' + [guid]::NewGuid())
./scripts/capture-windows.ps1 -Mode suite -Profile $qa
./scripts/capture-windows.ps1 -Mode warm -Profile $qa
./scripts/capture-windows.ps1 -Mode system
./scripts/capture-windows.ps1 -Mode webflow
./scripts/capture-windows.ps1 -Mode perf
```
