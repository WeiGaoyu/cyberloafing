# 摸鱼指南 · Pocket guide

## 第一次打开

双击 Windows 安装器，选择语言和目录。点首页旁的 **摸鱼菜单** 就能换频道。标题栏右侧的图钉和 **设置 → 窗口与触发 → 置顶** 控制同一个开关。若想一直看着内容，另选 **保持显示**。

| 想做的事 | 从哪里开始 |
| --- | --- |
| 看视频、逛网站 | 网页与视频里可输网址、选站点、加收藏。更多工具里能查找、缩放和调整页面宽度。 |
| 读小说 | 打开示例或拖入 TXT、EPUB。乱码时可预览并选择编码。目录跳章，Aa 调整字体、行距和书签。阅读进度保存在本机。 |
| 翻漫画 | 导入 CBZ 或含 JPG、PNG、WebP 的文件夹。可以单页、长条、从右到左阅读，支持缩放和平移。 |
| 在工作台动手 | 文档可排版、查找、开关标尺。表格支持 A1 引用和 `=SUM(D2:D4)`，底部可以改表名。演示支持拖动对象和演讲者备注。深色代码编辑器有文件树、标签、查找替换和撤销。四种编辑器都会保存本机草稿。 |
| 整理首页 | 最近记录旁的叉号移除单条，清空移除整份列表，旁边的箭头收起。收起状态会记住，读物、收藏和草稿继续保留。 |

## 在小窗里点视频

点视频卡片或新标签链接，页面会在当前小窗里打开。按地址栏左边的后退箭头回到列表。如果想换到系统浏览器，点 **更多 → 在默认浏览器打开**。网站登录、地区限制和验证码依旧由网站处理。

工作台上方有保存、撤销和重做。手动打开工作台时，左上角的四格按钮可以展开应用导航。点右侧折叠箭头给正文腾地方，点「开始」展开工具。窄窗中点击工具组图标即可展开。右下角可拖动缩放条。工作表标签旁的 ⊕ 新建一张工作表，点击当前表名可直接改名。幻灯片「视图」里能切换缩略图、标尺和参考线。

## 用键盘和滚轮读

打开任意小说，点右上角 **Aa · 字号** 进入「阅读选项」。在 **翻页按键** 中选左右键、上下键或不绑定。**普通滚轮** 可以连续滚动，也可以一次翻一屏。两项可自由搭配。默认左右键翻页、滚轮连续滚动。章内每次保留一小段重叠文字，章末再翻进入下一章，章首往回翻落在上一章末尾。Page Up / Page Down 也可翻页。

在正文按住 **Ctrl** 并向上或向下滚轮，字号每次增减 1，范围为 12–40 像素。打开漫画，用同一手势放大或缩小指针下的画面，范围为 25%–400%。单页、长条均可用。右上角随时显示当前字号或比例，重新打开会沿用。 [小说阅读选项](screenshots/novel-controls.png) · [漫画界面](screenshots/comic.png)

## 鼠标移开以后

在 **设置 → 窗口与触发** 选择触发区域、移出延时和动作。选隐藏或透明预览时，移回触发区即可返回。选工作台时，可直接移回继续编辑，也可在文档、表格、演示和代码之间切换。**只有点击工作台右上角「恢复原内容」才会回到原页面。** 原网页会话保留，离开时静音，回来后只续播应用暂停的媒体。

默认快捷键为 **Ctrl+Alt+Space** 显示或隐藏、**Ctrl+Alt+W** 切换手动工作台、**Ctrl+Alt+H** 立即隐藏。可在 **托盘与快捷键** 中重新分配，勾选右键菜单项目。蓝色提示出现在右上方，两秒后收起。

## 安装、升级与卸载

升级前从托盘退出，双击新安装器。同一 Windows 用户可以沿用或更换程序目录。设置、读物、草稿和网站会话存于 `%LOCALAPPDATA%\cyberloafing`。**设置 → 关于 → 卸载应用** 和 Windows 已安装应用都能启动向导。默认保留数据，想清理时可以分别勾选三类。安装包自带 .NET。若电脑缺少 WebView2，向导会从微软下载。

## English

Follow a video card or a new-tab link in the same window. Use Back to return to the list. To switch to your system browser, choose **More → Open in default browser**. Sign-in and verification prompts are controlled by each site.

In the manual workspace, use the four-square button to reveal app navigation. The ribbon folds into groups as you narrow the window. Click a group for its tools, or collapse the ribbon for more space. Use ⊕ to add a worksheet and click the active sheet name to rename it. In slides, **View** toggles rulers, guides and thumbnails.

Install the Windows x64 EXE, then use the dropdown beside **Home**. Pin the little window from the native title bar or **Settings → Window & trigger**. **Keep visible** controls what happens when the pointer leaves.

- **Web & video** accepts web addresses, saved sites and favorites. Open the tools for in-page find, zoom and site-specific widths.
- **Books** opens TXT and EPUB, including a text-encoding preview. Adjust type, jump between chapters, save bookmarks and continue at the saved position.
- **Comics** opens CBZ and image folders. Flip single pages or scroll long strips, read in either direction, zoom and pan.
- **Workspace** includes a formatted document with a ruler, a formula sheet with an editable name, slides with speaker notes, and a dark code editor with file tabs and search. Drafts save on this computer.
- **Recents** supports removing one item, clearing the list and remembering a collapsed list. Your files and drafts stay on disk.

In **Window & trigger**, choose the leave action and delay. Hidden windows and translucent previews can return on pointer reentry. An automatic workspace stays open when you move back, switch editors or temporarily hide the window. **Click Return to content** to return to the original session. Media you paused yourself stays paused.

Inside a book, open **Aa → Reading tools**. Choose left/right arrows, up/down arrows, or no arrow shortcut. Set the plain wheel to continuous scrolling or one page at a time. Page Up and Page Down also work. At a chapter boundary, another turn continues into the adjacent chapter. **Ctrl + wheel** changes text size by one pixel between 12 and 40. In comics the same gesture zooms around the pointer between 25% and 400%, in both single-page and strip mode. Your preferences persist when you reopen the reader.

The default shortcuts are **Ctrl+Alt+Space** to show or hide, **Ctrl+Alt+W** for the manual workspace, and **Ctrl+Alt+H** to hide immediately. Customize them and the notification-area menu in **Tray & shortcuts**. Notices appear at the top right for two seconds.

To upgrade, quit from the tray and run the installer. To remove the app, use **About → Uninstall app** or Windows Installed apps. Setup keeps per-user data by default. The removal wizard has separate choices for settings and reading progress, drafts and imported copies, and website sessions.
