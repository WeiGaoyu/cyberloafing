# Windows 性能实测 · Resource measurements

验收程序记录产品宿主及后代 WebView2 进程。每个场景约五秒，一次会话按顺序开启网页、阅读器和工作台。平均工作集和峰值以 MiB 计，总 CPU 按整机 12 个逻辑处理器归一化。五分钟隐藏阶段计时结束后再次采样。默认浏览器、站点、显示缩放与已打开的编辑器都会影响结果。

The measurement covers the process tree, including native WebView2 renderers. Startup in the fresh profile was 953 ms and reopening with the saved draft took 973 ms in the recorded suite. These timings include launching the acceptance host and its real shell. Each scene uses local sample content. [Measured values](../tests/acceptance/evidence/performance.json) · [Method](../tests/acceptance/Measures.cs)
