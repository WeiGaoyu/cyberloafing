# Windows 性能实测 · Windows performance

2026 年 12 月 8 日，AMD Ryzen 5 5600H（12 个逻辑处理器）、系统可见内存 15.86 GiB，Windows 10 家庭中文版 22H2 x64（19045.6466）、WebView2 158.0.4370.61、.NET 10.0.15。主屏 125%。从外部启动验收宿主，它装载实际产品外壳和控件。每次运行都新建本应用的数据目录。首次启动指空应用 Profile 的启动，Windows 文件缓存按主机当时状态保留。

The probe enumerates descendants of the desktop host through the Windows process snapshot API. CPU is the sum of per-process CPU time deltas divided by elapsed wall time and the machine's twelve logical processors. Working set is summed across the sampled process tree and expressed in MiB. Shared pages can be counted in several processes. Each row uses five approximately one-second intervals. Processes are matched by PID and start time. Short-lived child work between samples can be missed. [Measurement implementation](../tests/acceptance/Measures.cs)

## v0.1 最终工况 · Final build

最终 GUI 验收从进程启动到首页就绪，空 Profile 实测 **880 ms**，复用同一 Profile 再次启动为 **864 ms**。这是该机器上一次成对观测。 [Fresh profile](../tests/acceptance/evidence/windows.json) · [Reopened profile](../tests/acceptance/evidence/restart.json)

验收时测量本地 `artifacts/dist` 的 Windows x64 自包含构建。图形安装器 EXE 为 48,850,045 字节（46.59 MiB），含此安装器的 ZIP 为 48,994,745 字节（46.73 MiB）。这里测量磁盘上的分发文件长度，1 MiB 等于 1,048,576 字节。发行版重建后的字节数与 SHA-256 以该次发行资产为准。 [Packaging and installation](migration.md)

| 最终工况 / Mode | 进程数峰值 | 平均工作集 MiB | 峰值工作集 MiB | CPU %（整机） |
| --- | ---: | ---: | ---: | ---: |
| 首页空闲 | 7 | 352.0 | 353.6 | 0.64 |
| 本地 VP8 播放 | 13 | 706.1 | 708.7 | 1.39 |
| EPUB | 14 | 779.7 | 783.6 | 0.69 |
| CBZ | 14 | 798.9 | 801.0 | 0.64 |
| 文档 | 14 | 766.6 | 798.5 | 0.55 |
| 表格 | 13 | 758.8 | 761.8 | 0.55 |
| 演示 | 13 | 762.5 | 765.5 | 0.67 |
| 代码 | 13 | 775.4 | 778.8 | 0.55 |
| 完全隐藏五分钟后 | 13 | **137.5** | 137.7 | 0.62 |

完全隐藏后等待 300.04 秒，两个 CoreWebView2 均报告 IsSuspended=true。恢复后原网页内存标记仍在、视频时钟继续推进，之前的代码草稿仍可读取。相同设备、相同测量顺序下，隐藏平均工作集从 814.7 MiB 降至 137.5 MiB。本次 CPU 为 0.62%，基线为 0.57%；单轮数据不足以归因 CPU 变化。 [Final process-tree measurements](../tests/acceptance/evidence/performance.json)

## 修复前的对照 · Before the fix

下表是加入挂起前的可复核基线。视图按表中顺序打开，会保留之前的网页会话。原创点播为本地回环服务器提供的 720×264 VP8 视频；小说与漫画使用安装资源中的 EPUB 和 CBZ；四个编辑器均先正常初始化。隐藏后实等 300.05 秒再采样。

| 基线工况 / Before suspension | 进程数峰值 | 平均工作集 MiB | 峰值工作集 MiB | CPU %（整机） |
| --- | ---: | ---: | ---: | ---: |
| 首页空闲 | 7 | 352.8 | 354.4 | 1.50 |
| 本地 VP8 播放 | 13 | 729.0 | 732.2 | 2.06 |
| EPUB | 14 | 804.9 | 809.8 | 0.75 |
| CBZ | 14 | 823.4 | 825.9 | 0.92 |
| 文档 | 14 | 784.9 | 824.4 | 0.63 |
| 表格 | 13 | 790.1 | 794.7 | 1.37 |
| 演示 | 13 | 802.9 | 809.2 | 1.79 |
| 代码 | 13 | 818.4 | 821.8 | 1.01 |
| 完全隐藏五分钟后 | 13 | 814.7 | 814.7 | 0.57 |

第一次尝试仅隐藏顶级窗口，五分钟后两个 WebView2 的挂起标志均为 false，工作集为 818.7 MiB。显式隐藏两个控件后，66 秒探针同时读到两个原生控制器 IsVisible=false、IsSuspended=true，原点播页面恢复播放。这一行为区别来自原生控制器的实际状态。 [Original measurements](../tests/acceptance/evidence/performance-before.json) · [First suspend attempt](../tests/acceptance/evidence/performance-first-attempt.json) · [Controller probe](../tests/acceptance/evidence/suspend-probe.json)

旧 HoverVideo V0.2 由隔离目录编译，在相同系统 WebView2 和本地视频条件下单独测量。新产品保留独立的可信面板与远程网页数据域，启动页、所用进程和编辑器与旧版不同。两次旧版媒体播放的平均工作集约为 397–398 MiB。 [Legacy comparison](legacy-performance.md)
