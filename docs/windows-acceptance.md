# Windows 实机验收 · Windows acceptance

2026 年 12 月 8 日在 Windows 10 家庭中文版 22H2 x64（19045.6466）运行了 cyberloafing v0.1 的桌面外壳。原生测试进程使用与产品相同的 Shell、WebView2 会话和数据存储，加载真实产品 UI 和媒体脚本。系统 WebView2 为 158.0.4370.61，.NET 为 10.0.15。所有测试数据均写入独立临时目录。

The desktop suite ran the product shell on the Windows machine above. Browser input events went to its two real WebView2 surfaces. Hover checks moved the Windows cursor, and the trigger timer, native visibility, mute and saved files were observed in the application. The installer and reader security tests have separate records. [Installation and migration](migration.md) · [Reader checks](readers.md) · [Workbench checks](workbench.md)

| 已验证场景 / Scenario | 实测结果 / Observation |
| --- | --- |
| 首页与语言 / Home and language | 通过主导航进入设置，用键盘切换英语与中文，界面和菜单随之更新。 |
| 托盘 / Tray | 通过设置控件关闭全部可选项，向应用自己的 NotifyIcon 发送 Windows 右键通知，确认首次弹出的原生菜单完整显示 Settings、About、Quit。关闭菜单后悬停继续生效。 |
| 工作区与 DPI / Monitors | 在两块物理显示器之间移动窗口。主屏为 120 DPI，工作区 1920×1030。副屏为 144 DPI，工作区 3840×2100，左上坐标为 (−346, −2160)。两个窗口矩形均位于对应工作区。 |
| 尺寸 / Window sizes | 125% 显示器上实际设置 360×240、480×360、760×520 物理像素的窗口。页面宽度与视口一致，全部工具可用。最小窗口采用折叠工具条，适合短编辑。 |
| 本地阅读 / Reading | 打开自制 EPUB 并切换章节，打开 CBZ、解码绘图并翻到第二页。 |
| 四个工作台 / Editors | 在实际外壳输入文档、修改表格数量并观察合计重算、新建幻灯片、向代码插入文字。鼠标移出后编辑仍锁定，退出并重新启动进程可以读回保存的文档。 |
| 悬停与紧急隐藏 / Hover and manual hide | 对原创本地 VP8 点播实际移出、移入。隐藏时原生窗口不可见、媒体暂停、宿主静音。返回后同一网页恢复。手动隐藏后，指针留在召回区不会误唤回。 |
| 媒体自主暂停 / Media ownership | 两条真实 PCM 音轨分别处于播放和暂停。恢复时只有应用暂停的那条重新播放。用户预先设置的原生静音得以保留。测量采用无声 PCM，以播放时钟、暂停状态和宿主静音为证据。 |
| 遮罩与透明 / Cover and opacity | 自动工作台离开触发后出现，回到区域可恢复。直接编辑模式中，输入区不会恢复视频，独立小热点可以恢复。40% 透明模式使用原生透明、点击穿透的独立窗口。 |
| 热键 / Global shortcuts | 用第二个 Windows 原生窗口占用测试组合键，应用显示冲突并保留现有设置。释放后可正常注册，另一窗口重复注册被操作系统拒绝。原生热键消息能够隐藏和恢复应用。 |
| 会话状态 / Session notifications | 向测试实例注入锁屏、解锁、远程断开和连接通知。应用隐藏、静音、暂停，解锁保持隐藏，明确恢复后才继续播放。 |
| 新窗口与系统浏览器 / External browser | 点击原创回环网页中的新窗口链接。原生弹窗显示目标主机，选“否”后目标收到 0 次请求，选“是”后系统默认浏览器渲染目标并回传 1 次。再通过网页工具打开当前地址，收到独立的第 2 次回传。应用内原网页仍在。 |
| 下载 / Downloads | 在真实“另存为”对话框取消，WebView2 报告 UserCanceled，隔离下载目录为空。随后输入新文件名保存，唯一产物为 53 字节的原创文本，SHA-256 与源内容相同。 |

原始断言、机器信息和各工况的运行报告使用独立 JSON 文件。完整长时唤醒结果见性能报告。 [Native checks](../tests/acceptance/evidence/windows.json) · [Restart](../tests/acceptance/evidence/restart.json) · [Hotkeys and session notifications](../tests/acceptance/evidence/system.json) · [External browser and downloads](../tests/acceptance/evidence/webflow.json) · [Performance](performance.md)

The browser handoff used unique loopback URLs. The test server counted page-execution receipts from the system browser. Native dialog automation was confined to windows owned by the test process. The download check verified the selected name and exact bytes in an isolated directory. [Web workflow probe](../tests/acceptance/WebFlows.cs)

## 公网点播与直播 · Public playback

每站从干净的本应用 WebView2 Profile 正常访问。点播使用公开作品 URL，直播使用平台直播入口。按实际导航 ID 记录 HTTP 结果；选择可见的视频控件，正常发起播放，观察 `currentTime` 推进，再执行应用隐藏和恢复。直播列附加检查了流时长、页面直播标识或平台直播间路径。网站状态会随内容、区域、网络和登录策略变化。直播恢复位置由站点决定。

| 平台 / Platform | 点播 / VOD | 直播 / Live |
| --- | --- | --- |
| 哔哩哔哩 | HTTP 200，时钟推进 4.41 秒，隐藏后暂停静音、恢复播放 | HTTP 200，直播标识成立，时钟推进 4.41 秒，暂停和恢复成功 |
| 抖音 | HTTP 200，时钟推进 5.26 秒，隐藏后暂停静音、恢复播放 | HTTP 200，直播标识成立，时钟推进 4.41 秒，暂停和恢复成功 |
| YouTube | HTTP 200，时钟推进 4.40 秒，隐藏后暂停静音、恢复播放 | HTTP 200，直播标识成立，时钟推进 4.45 秒，暂停和恢复成功 |

Each result belongs to the selected public page and this anonymous Windows session. Live playback resumes according to the service's available live window. Site images and accounts are absent from the published demo. [Bilibili VOD](https://www.bilibili.com/video/BV1Zs411o7Ee/) · [Douyin VOD](https://www.douyin.com/video/7713912293218436800) · [YouTube VOD](https://www.youtube.com/watch?v=aqz-KE-bpKQ) · [Bilibili Live](https://live.bilibili.com/) · [Douyin Live](https://live.douyin.com/) · [NASA Live](https://www.youtube.com/@NASA/live) · [Raw observations](../tests/acceptance/evidence/sites.json)

## 截图及复验 · Reproduction

程序内展示图取自真实 Windows 外壳。采集器读取当前 WebView2 的渲染画面；网页模式按控件实际坐标合成顶部导航和外部网页视图，仅输出客户区。托盘菜单直接从真实 WinForms 菜单捕获。六帧 GIF 使用同一应用窗口和测试 Profile；完全隐藏时，底层为自建的空白验收窗口。交互和视频内容均为本项目原创。 [Interaction recording](demo/interaction.gif) · [Screenshots](screenshots/) · [Capture driver](../tests/acceptance/Driver.cs)

以下为开发者复验命令。每次全新运行使用新测试目录，warm 与 suite 共用同一目录，以验证重启续用。脚本在有 Windows GUI、.NET 10 SDK 和 WebView2 Runtime 的机器运行。

```powershell
$qaProfile = Join-Path ([IO.Path]::GetTempPath()) ('cyberloafing-acceptance-' + [Guid]::NewGuid())
./scripts/capture-windows.ps1 -Mode suite -Profile $qaProfile
./scripts/capture-windows.ps1 -Mode warm -Profile $qaProfile
./scripts/capture-windows.ps1 -Mode sites
./scripts/capture-windows.ps1 -Mode system
./scripts/capture-windows.ps1 -Mode suspend
./scripts/capture-windows.ps1 -Mode perf

$webProfile = Join-Path ([IO.Path]::GetTempPath()) ('cyberloafing-acceptance-' + [Guid]::NewGuid())
dotnet tests/acceptance/bin/Release/net10.0-windows/win-x64/Desktop.Acceptance.dll webflow $webProfile (Join-Path $webProfile 'report') ([DateTime]::UtcNow.Ticks)
```

尚未进行物理拔屏、真实系统锁屏/远程断线、100% 和 200% 的物理显示器实测。当前证据来自这台 Windows 10 x64 机器，Windows 11 独立 GUI 验收、DRM、第三方账号登录及音频设备回采仍未验证。桌面自动化不改变用户显示器配置或锁定当前会话。 [Build and release scope](release.md)
