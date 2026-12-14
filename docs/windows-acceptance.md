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
| 网页 | 同一视频的隐藏与续播、手动暂停、多音轨、新窗口在当前页接管、另存为取消和确认、工具栏主动调用系统浏览器。 |

## 视频卡片与置顶 · 2026-12-14

在隔离的 WebView2 会话中触发公开列表上的真实链接。B 站首页请求打开新窗口，宿主在原窗口进入视频页。YouTube 的 NASA 频道直接进入同一视图的 watch 页。抖音搜索页出现验证码，站内卡片点击待验证。另从本地列表点开指向抖音公开视频的新窗口链接，原 WebView2 收到了视频地址。以上检查记录导航结果，未测试账号登录或会员播放。[站点记录](../tests/acceptance/evidence/links.json)

另用两个本地页面检查新标签链接和脚本打开页面。每次跳转后，在相同位置打开一个普通窗口，使用 Windows 命中测试确认顶层仍是播放器，再后退回原页。关闭置顶的用例单独检查了偏好。[重叠窗口](../tests/acceptance/evidence/webflow.json) · [后退与关闭置顶](../tests/navigation/evidence.json)

## 鼠标移出延迟

本机用真实系统指针从播放中的小窗移到窗外，计时从设置指针位置开始，到 Windows 窗体发出不可见事件为止，每档七次。每次均在隐藏时检查 WebView2 静音。表内包含输入采样和窗口调度时间，显示器刷新时间另计。[49 次原始计时](../tests/acceptance/evidence/latency.json)

| 设置 | 中位数 | 实测范围 |
| --- | --- | --- |
| 0 ms | 3.0 ms | 1.9–4.1 ms |
| 10 ms | 14.0 ms | 12.0–15.8 ms |
| 30 ms | 33.2 ms | 32.1–35.5 ms |
| 50 ms | 55.1 ms | 52.2–55.6 ms |
| 80 ms | 83.7 ms | 81.5–85.5 ms |
| 95 ms | 99.3 ms | 97.0–100.8 ms |
| 100 ms | 107.2 ms | 101.4–108.2 ms |

## 工作台宽度

在 125% 缩放下分别用 360、700、900、1440 像素窗宽以及 1920 像素屏幕的最大化窗口查看三个工作台。下列图片由实际窗口的 WebView2 生成。[尺寸记录](../tests/acceptance/evidence/office.json)

| 工作台 | 浮窗 | 最大化 |
| --- | --- | --- |
| 文档 | [紧凑样式](screenshots/workbench-document.png) | [样式预览与纸张](screenshots/workbench-document-wide.png) |
| 表格 | [公式栏与工作表](screenshots/workbench-sheet.png) | [宽屏网格](screenshots/workbench-sheet-wide.png) |
| 幻灯片 | [折叠工具组](screenshots/workbench-slides.png) | [画布、标尺与参考线](screenshots/workbench-slides-wide.png) |

[原生图钉实拍](screenshots/caption-pin.png) · [快捷键提示](screenshots/toast-zh.png) · [鼠标移出后的工作台](screenshots/auto-workspace.png) · [小说阅读选项](screenshots/novel-controls.png)

[窗口与编辑器结果](../tests/acceptance/evidence/windows.json) · [重启](../tests/acceptance/evidence/restart.json) · [系统事件](../tests/acceptance/evidence/system.json) · [网页交互](../tests/acceptance/evidence/webflow.json) · [性能](performance.md) · [导航](navigation-checks.md) · [数据边界](security-review.md)

The tests use the production Shell and real WebView2 controls. Session-lock and disconnect notifications are delivered to their registered handler. Local interactive coverage is Windows 10 on two monitors. The release workflow covers a clean Windows Server runner, system registration, retained data, a changed program path, launching WebView2 and the graphical uninstall entry point. Physical Windows 11, DRM playback and third-party sign-in have separate environment requirements. [Windows build and installer](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml)

```powershell
$qa = Join-Path ([IO.Path]::GetTempPath()) ('cyberloafing-acceptance-' + [guid]::NewGuid())
./scripts/capture-windows.ps1 -Mode suite -Profile $qa
./scripts/capture-windows.ps1 -Mode warm -Profile $qa
./scripts/capture-windows.ps1 -Mode system
./scripts/capture-windows.ps1 -Mode webflow
./scripts/capture-windows.ps1 -Mode links
./scripts/capture-windows.ps1 -Mode latency
./scripts/capture-windows.ps1 -Mode office
./scripts/capture-windows.ps1 -Mode perf
```
