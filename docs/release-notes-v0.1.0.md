# cyberloafing v0.1.0

## 简体中文

这是 HoverVideo 更名后的首个 cyberloafing 版本。在同一个悬浮窗口可以看网页和视频，读 TXT、EPUB、图片文件夹和 CBZ，也可以在四个离线工作台编辑文档、表格、演示和代码。

- 鼠标移开后，应用默认等待 100 毫秒，静音并隐藏窗口。移回触发区域可恢复原会话。用户手动暂停的媒体会继续保持暂停。
- 按 Ctrl+Alt+W 锁定编辑工作台，鼠标移出也可继续编辑。再按一次返回原内容。在“设置 → 常规”切换语言，在“托盘与快捷键”调整菜单项目和按键。
- 在 Windows x64 上双击 Setup EXE 即可安装。ZIP 内含同一个安装器。SHA256SUMS.txt 列有两个文件的校验值。安装器未签名。程序自带 .NET 桌面运行时。若缺少 WebView2，安装器会向微软下载所需运行时。
- 从 HoverVideo 1.0.0 或 V0.2 升级前，请从托盘退出旧程序。运行安装器，确认检测到的数据并选择安装目录。网站可能要求重新登录。卸载可从“设置 → 关于 → 卸载应用”或 Windows 的“已安装的应用”进入。默认保留个人数据，可分别选择清理设置与进度、草稿与导入副本、网站会话。

在 Windows 10 22H2 x64 实机上验证了双屏 125% / 150% 缩放、三家站点的公开点播与直播、四个编辑器、托盘和窗口恢复。Windows 11 实体桌面、DRM 和第三方账号登录尚未实测。资源占用随打开的内容变化。[Windows 验收记录](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/windows-acceptance.md) · [性能测量](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/performance.md) · [迁移说明](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/migration.md)

## English

This is the first cyberloafing release following HoverVideo. The floating Windows app combines web and video browsing, TXT and EPUB books, comic folders and CBZ archives, and four offline editors for documents, spreadsheets, slides and code.

- Moving the pointer away mutes and hides the window after a configurable delay, initially 100 ms. Return to the trigger area to restore the session. Media you paused yourself stays paused.
- Press Ctrl+Alt+W to lock the editable workspace. It stays open while the pointer moves. Press the shortcut again to return to your content. Change languages under Settings → General, or customize the menu and keyboard shortcuts under Tray & shortcuts.
- On Windows x64, download and double-click Setup. The ZIP contains the same installer. SHA256SUMS.txt covers both assets. The installer is unsigned. The app includes the .NET Desktop Runtime and Setup downloads Microsoft's WebView2 Runtime if needed.
- Exit HoverVideo 1.0.0 or V0.2 from its tray before upgrading. Review the detected data and choose a writable installation folder in Setup. Websites may ask you to sign in again. About → Uninstall app and Windows Installed apps both open the removal wizard. It keeps user data by default, with separate choices for preferences and progress, drafts and imported copies, and website sessions.

Interactive checks ran on Windows 10 22H2 x64 at 125% and 150% on two displays. They covered public video and live streams on Bilibili, Douyin and YouTube, the four editors, the tray menu and window restoration. A physical Windows 11 desktop, protected DRM playback and third-party account login were outside the measured coverage. [Windows checks](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/windows-acceptance.md) · [Performance measurements](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/performance.md) · [Upgrade guide](https://github.com/WeiGaoyu/cyberloafing/blob/v0.1.0/docs/migration.md)
