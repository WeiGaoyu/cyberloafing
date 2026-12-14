<p align="center"><img src="brand/logo-256.png" width="116" height="116" alt="抱着薄荷鱼的蓝发看板娘"></p>
<h1 align="center">cyberloafing</h1>
<p align="center"><strong>忙里偷闲，养一条桌面摸鱼搭子。</strong><br>追一集番，翻两页漫画，工位上的小窗替你记住看到哪了。</p>
<p align="center"><a href="https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml"><img alt="Windows build" src="https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml/badge.svg"></a> <a href="https://github.com/WeiGaoyu/cyberloafing/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/WeiGaoyu/cyberloafing?label=release&amp;color=417d73"></a> <a href="LICENSE"><img alt="Apache 2.0" src="https://img.shields.io/badge/license-Apache--2.0-536778"></a></p>
<p align="center"><a href="https://github.com/WeiGaoyu/cyberloafing/tree/metrics"><img alt="Stars" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&amp;query=%24.samples%5B-1%3A%5D.stars&amp;label=stars&amp;color=526b86"></a> <a href="https://github.com/WeiGaoyu/cyberloafing/tree/metrics"><img alt="Forks" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&amp;query=%24.samples%5B-1%3A%5D.forks&amp;label=forks&amp;color=477565"></a> <a href="https://github.com/WeiGaoyu/cyberloafing/tree/metrics"><img alt="Installer downloads" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&amp;query=%24.samples%5B-1%3A%5D.downloads&amp;label=downloads&amp;color=73618c"></a></p>
<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a></p>
<p align="center"><strong><a href="https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.3.0/cyberloafing-0.3.0-windows-x64-setup.exe">下载 Windows 安装器</a></strong> · <a href="https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.3.0/cyberloafing-0.3.0-windows-x64-setup.zip">ZIP</a> · <a href="https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.3.0/SHA256SUMS.txt">SHA-256</a></p>
<p align="center"><a href="docs/guide.md">摸鱼指南</a> · <a href="https://github.com/WeiGaoyu/cyberloafing/releases/latest">更新日记</a> · <a href="https://github.com/WeiGaoyu/cyberloafing/issues">反馈</a></p>

## 把小窗带到工位

双击 EXE，选好语言和安装位置就能开逛。适用于 Windows x64，安装器未做代码签名。下载 ZIP 的话，解压后双击里面的同一个安装器。

![摸鱼搭子的 Windows 首页实拍](docs/screenshots/home-zh.png)

| 今天摸什么鱼 | 小窗里可以做的事 |
| --- | --- |
| 网页与视频 | 点视频卡片，直接在原来的小窗里打开，后退就能回到列表。鼠标移开，小窗能隐藏并静音。回来时，你自己暂停的视频依然停着。 |
| 小说 | 拖进 TXT 或 EPUB，换个舒服的字号，给喜欢的句子夹个书签。左右键、上下键和滚轮都可翻页，Ctrl＋滚轮调字号。 |
| 漫画 | 拖进 CBZ 或图片文件夹，单页翻或长条刷，按住 Ctrl 滚动就能放大指针下的画面。 |
| 工作台 | 切到文档、表格、幻灯片或代码。大窗展开工具，小窗收成菜单。多张工作表、文档排版和幻灯片备注都随草稿保存。 |

首页旁的下拉菜单可以换频道，标题栏的图钉可以随手置顶。最近记录支持逐条移除、一键清空和收起。在**设置 → 窗口与触发**把移出动作改为工作台后，鼠标移回仍可继续编辑。点右上角的**恢复原内容**，视频才会回来。

![Windows 小窗内隐藏、编辑与恢复的实际操作](docs/demo/interaction.gif)

[网页](docs/screenshots/web-video.png) · [小说](docs/screenshots/novel.png) · [漫画](docs/screenshots/comic.png) · [文档](docs/screenshots/workbench-document.png) · [表格](docs/screenshots/workbench-sheet.png) · [演示](docs/screenshots/workbench-slides.png) · [代码](docs/screenshots/workbench-code.png) · [关于](docs/screenshots/about-zh.png)

## 鱼塘动静

![GitHub Stars、Forks 和正式安装包下载趋势](https://raw.githubusercontent.com/WeiGaoyu/cyberloafing/metrics/trends.svg)

每天北京时间 11:17 排队采样。点一次 EXE 或 ZIP 下载，各计一次。逐资产明细在采样记录里。[采样记录](https://github.com/WeiGaoyu/cyberloafing/tree/metrics) · [统计口径](docs/metrics.md)

## 拆开看看

![Windows 外壳、网页小窗、阅读器、工作台与本地存储](docs/architecture.svg)

[使用指南](docs/guide.md) · [Windows 实测](docs/windows-acceptance.md) · [界面与素材](docs/design-system.md) · [参与开发](CONTRIBUTING.md) · [许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)

Wei Gaoyu · [GitHub](https://github.com/WeiGaoyu/cyberloafing)
