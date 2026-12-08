# Windows 性能实测 · Resource measurements

验收程序记录产品宿主及后代 WebView2 进程。每个场景约五秒，一次会话按顺序开启网页、阅读器和工作台。平均工作集和峰值以 MiB 计，总 CPU 按整机 12 个逻辑处理器归一化。五分钟隐藏阶段计时结束后再次采样。默认浏览器、站点、显示缩放与已打开的编辑器都会影响结果。

The measurement covers the process tree, including native WebView2 renderers. The timed scenes use local sample content. [Measurements](../tests/acceptance/evidence/performance.json) · [Method](../tests/acceptance/Measures.cs)

| 场景 / Scene | 平均工作集 MiB | 峰值 MiB | 整机 CPU % |
| --- | ---: | ---: | ---: |
| home idle | 367 | 370.8 | 1.641 |
| local 720×264 VP8 playback | 724.8 | 727.2 | 1.592 |
| EPUB reading | 743.1 | 746.4 | 0.663 |
| CBZ reading | 760.4 | 764.7 | 0.643 |
| document | 762.7 | 769.9 | 0.736 |
| sheet | 776.9 | 779.4 | 0.593 |
| slides | 784.9 | 786 | 0.686 |
| code | 795.8 | 799.2 | 0.573 |
| hidden after five minutes | 138.1 | 138.5 | 0.548 |

隐藏 300 秒后两个 WebView2 均进入挂起状态。唤回后验证同一视频继续播放，草稿可恢复。结果随设备和网页而变化。
