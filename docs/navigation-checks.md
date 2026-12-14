# Windows 网页导航验收 / Windows navigation checks

2026-12-14，Windows 10 x64 build 19045、WebView2 Evergreen 158.0.4370.61、测试窗体 144 DPI。测试在隔离 Profile 中启动生产 `Shell`，通过它的工具栏访问两个本机 HTTP 服务。A 和 B 分别绑定 127.0.0.1 和 127.0.0.2。每次访问的页面包含服务端序号，测试用它区分页面刷新与旧内容。 [机器输出](../tests/navigation/evidence.json) · [测试项目](../tests/navigation/Desktop.Navigation.csproj)

| 实际操作 | 观察 |
| --- | --- |
| 查看站点下拉框，在设置中新增 A、B，设 A 为默认 | 下拉列表包含哔哩哔哩、抖音、YouTube 和两个自定义站点。选择不同站点会加载对应的本地页面。 |
| 在 A 的地址栏输入 B，等待 450 毫秒，再按 Enter | 等待期间两个服务均无新增页面请求，网页仍为 A。按 Enter 后 B 收到请求。 |
| 点击新标签链接和触发 window.open 的按钮 | 两次都由同一个 WebView2 接管。地址栏包含原查询参数和片段，后退回到 A，关闭的置顶选项保持关闭。 |
| 从 B 后退、前进、刷新 | 网页依次显示 A、B。刷新后的 B 带有新的服务端序号。 |
| 向外部 WebView2 的页面发送双轴滚轮输入 | 页面实际向右滚动 280 CSS 像素，向下滚动 420 CSS 像素。 |
| 将 A 设为 125%、页面固定宽度 1400，切换至 B 再返回 | A 的 WebView2 宽 2100 设备像素，B 使用 100% 和自适应宽度 878 设备像素。返回 A 后恢复其设置。 |
| 在英文工具栏输入 `Harbor lantern` | 原生查找在 A 命中 3 处，下一处从 1 到 2，上一处回到 1。打开 B 后同一查询命中 2 处。更换成不存在的词显示零结果。关闭后焦点返回地址栏。 |
| 在设置中切换简体中文、查找“码头手记” | 工具栏和前后匹配按钮使用中文，查询命中 1 处。随后通过设置切回英文。 |
| 收藏 A，在 B 打开收藏并删除该项 | 原 WebView2 导航到 A，删除后本地收藏记录同步更新。 |
| 保留历史访问 A、B，退出后检查，再启动并清除历史 | 第一次关闭后，应用最近列表有两页，Chromium 的 `urls` 表有两条真实访问。点击清除并退出后，历史记录开关仍打开，该表中的测试访问为 0。 |
| 再次启动，关闭历史记录，访问 A、B 后退出 | 最后查看的页面为 B，磁盘恢复地址为默认 A。Chromium 中的测试行仍为 0。应用当前和恢复副本均已清除网页最近项，站点偏好仍可恢复。 |

输入通过各自 WebView2 控制器的 DevTools 输入接口及产品 DOM 控件完成。测试在屏外运行，无需移动系统指针、使用个人剪贴板或打开默认浏览器。SQLite 查询只读本次运行新建的 Profile，并在 Shell 关闭后执行。公开站点的网络连通性及会员登录另见整体验收记录。 [Windows 验收](windows-acceptance.md)

## 复现 / Reproduce

在有 .NET 10 SDK 与 WebView2 Runtime 的交互式 Windows 设备上，从仓库根目录运行。测试程序会创建临时 Profile，将设置与浏览器数据保存在其中，退出后删除本次临时目录。

~~~powershell
dotnet run --project tests/navigation/Desktop.Navigation.csproj -c Release
~~~

To save fresh measurements, append `-- --evidence <output.json>`. The test drives the production Windows host across three launches in one private profile. It verifies unsubmitted address editing, navigation and reloads, custom sites and bookmarks, two-axis scrolling, per-host layouts, English and Chinese queries in the native find engine, and on-disk history before clearing, after clearing, and after browsing with recording disabled. The two original HTTP fixtures restrict content traffic to the Windows loopback interface. [Fixture and assertions](../tests/navigation/NavigationChecks.cs)

关闭记录时，退出流程等待当前网页结束、清理浏览历史完成，再释放 WebView2。测试关闭进程后用只读 SQLite 查询本地测试网址条数。 [机器结果](../tests/navigation/evidence.json)
