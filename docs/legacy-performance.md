# HoverVideo V0.2 性能基线 / Legacy performance baseline

2026-12-08 在同一台 Windows x64 设备上实测。HoverVideo V0.2 播放本地 720×264 VP8 短片时，首次和再次启动的进程树平均工作集分别为 **398.2 MiB** 和 **396.7 MiB**。cyberloafing v0.1 播放同一短片，早期基线为 **729.0 MiB**，最终构建复测为 **706.1 MiB**。最终构建完全隐藏五分钟后为 **137.5 MiB**。各次测量分时进行。 [旧版原始数据](../tests/legacy-compare/evidence.json) · [新版早期基线](../tests/acceptance/evidence/performance-before.json) · [新版最终复测](../tests/acceptance/evidence/performance.json)

| 版本与场景 | 进程数 | 平均工作集 MiB | 峰值 MiB | 全机 CPU | 采样秒数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| HoverVideo，新测试 Profile，静态本地网页 | 7 | 320.2 | 323.2 | 0.997% | 5.75 |
| HoverVideo，复用测试 Profile，静态本地网页 | 7 | 321.8 | 326.6 | 1.415% | 5.98 |
| HoverVideo，新测试 Profile，同一 VP8 播放 | 7 | 398.2 | 398.6 | 1.464% | 5.78 |
| HoverVideo，复用测试 Profile，同一 VP8 播放 | 7 | 396.7 | 397.5 | 1.831% | 6.05 |
| cyberloafing，早期基线，本地首页 | 7 | 352.8 | 354.4 | 1.498% | 5.39 |
| cyberloafing，早期基线，同一 VP8 播放 | 13 | 729.0 | 732.2 | 2.062% | 5.56 |
| cyberloafing，最终复测，本地首页 | 7 | 352.0 | 353.6 | 0.639% | 5.30 |
| cyberloafing，最终复测，同一 VP8 播放 | 13 | 706.1 | 708.7 | 1.391% | 5.52 |

**机器与运行环境。** AMD Ryzen 5 5600H、12 个逻辑处理器、15.9 GiB 可见物理内存。Windows 10 build 19045，主屏 1920×1080，120 DPI，WebView2 Evergreen 158.0.4370.61。V0.2 采用其安装脚本指定的 WebView2 SDK 1.0.2903.40 和 x64 C# 5 编译器。此机 .NET Framework 注册表 Release 为 533325，对应 4.8.1。新版使用 .NET 10.0.15。 [微软版本表](https://learn.microsoft.com/en-us/dotnet/framework/install/how-to-determine-which-versions-are-installed)

**测量方法。** 两个版本均使用 900×660 可见窗口。旧版设置为持续显示、关闭置顶、网页宽度自适应、100% 页面缩放，网页控件实际为 890×538。影片来自项目自制的 loopback 页面，按 12 fps 生成约 4.1 秒 VP8 素材。探针等待媒体可解码和播放，然后开始采样，结束时复查播放状态及 720 px 源宽。每隔约一秒采集一次，共五次。按 Windows 父进程关系遍历宿主及 WebView2 子进程，按 PID 和创建时间对齐相邻样本。CPU 百分比为进程树 CPU 时间增量除以实际墙钟时间及逻辑处理器数。工作集为各进程 Windows WorkingSet64 之和，其中可包含重复计入的共享页。 [原始影片页面](../tests/acceptance/river.html) · [旧版测量代码](../tests/legacy-compare/LegacyBench.cs)

**恢复与隔离。** 旧版启动探针写入新的 artifacts/legacy-compare/run-* 子目录。它复制原始文件，将复制件的数据目录改为该次运行的 data，将互斥体改为本次运行独有的名称，再与原始 Player、Settings 和媒体脚本一起编译。访问仅限测试 loopback 内容。前后对照确认原 HoverVideo.cs、Settings.cs 和 media.js 的 SHA-256 未变。首次与再次启动从 Player 构造前到静态页 DOM 就绪分别为 927 和 634 毫秒。新版的启动计时从进程启动记录到首页就绪，表中保留各自的计时定义。

**可比范围。** 播放样例、机器、运行时、窗口尺寸和采样算法相同。新版在播放时保留本地 UI 和外部网页两个独立的 WebView2 数据域，旧版保留一个。短时间采样会受缓存、调度和合成状态影响。上下两条空闲记录分别渲染静态网页与首页，展示各自的使用场景。旧版缺少本地书架和四类可编辑工作台，对这些模式以及新版的长期隐藏策略应使用新版专项报告。 [新版性能报告](performance.md)

**复现。** 在拥有原始 V0.2 源文件的 Windows 测试机上运行以下开发命令。脚本检查源文件与 SDK 摘要，并为每次测试创建独立目录。编译器沿用旧版 .NET Framework 工具链。 [测试驱动](../tests/legacy-compare/run.ps1)

~~~powershell
.\tests\legacy-compare\run.ps1 -LegacySource 'path\to\HoverVideo-V0.2\src'
~~~

## English

Two isolated launches of the original V0.2 player averaged 398.2 and 396.7 MiB during local VP8 playback. The v0.1 baseline averaged 729.0 MiB. The final build averaged 706.1 MiB at 1.391% machine CPU during playback, and 137.5 MiB after five minutes fully hidden. Playback used thirteen processes with separate trusted-panel and external-web WebView2 data domains. The old player used seven processes. All readings include the host and its child processes, use the same machine and runtime, and normalize CPU time by twelve logical processors. Idle surfaces and startup timing boundaries differ. The old source and real user profiles were preserved. The links above provide raw evidence, measurement code and the original media fixture.
