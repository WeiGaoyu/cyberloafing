# 安装、迁移与卸载 · Installation and migration

双击 Windows x64 的 Setup.exe，选择简体中文或 English。安装器按当前用户运行，默认程序目录为 `%LOCALAPPDATA%\Programs\cyberloafing`。首次安装和重新安装都可更改为当前用户能写入的目录。目标文件与其他程序冲突时会提示换目录。开始菜单及桌面入口可分别选择。

Run the x64 Setup executable and select a language. Setup runs under the signed-in Windows account. Both first install and upgrade expose the destination page. Local data remains under `%LOCALAPPDATA%\cyberloafing` when the program moves. Select the desktop and Start menu shortcuts individually.

## 从 HoverVideo 升级

1. 从旧版本托盘菜单退出。保持安装期间程序关闭。安装器会检查旧版和新版的单实例互斥量，提供重试或取消。
2. 安装器识别当前用户的旧卸载注册表键和 `%LOCALAPPDATA%\HoverVideo\data`。它将旧产品名和版本单独展示。旧版显示的 `1.0.0` 和 `V0.2` 都可以迁移到新版本线。
3. 安装器在临时目录展开发行文件并按 SHA-256 清单逐项校验。它备份即将改写的已有程序文件，导入旧设置并校验 WebView2 用户数据副本。旧配置和原始网页数据留在旧数据目录。
4. 安装成功后，匹配旧产品标识和注册位置的已知程序文件将归档到 `%LOCALAPPDATA%\HoverVideo\cyberloafing-migration-backup\program`。安装器仅移除匹配该程序的旧入口。改过的旧脚本及其他无关文件保留。

Exit HoverVideo from its tray menu. Setup checks the legacy identity independently of the new semantic version. It copies this application's legacy WebView2 directory for the same Windows user and verifies the copied files. A locked file or insufficient space stops migration with the old profile intact. Some websites may require another sign-in. Setup keeps a migration marker and skips an existing destination profile or settings file on later runs. A same-product downgrade requires uninstalling the newer installation first.

| 旧数据 / Legacy value | 新数据 / Destination |
| --- | --- |
| `settings.txt` 的矩形、URL | `region`、`window`、`url` |
| `settings-v02.txt` 的有效字段 | 逐字段覆盖旧文本的有效值 / Valid V0.2 fields take precedence |
| `follow`、`pinned`、`top` | `follow`、`alwaysVisible`、`topmost` |
| `region`、`window` | 带坐标和尺寸的对象 / Rectangle objects |
| `hiddenMode` 0 / 1 / 2–5 | 完全隐藏 / 透明度 / 对应本地工作台 |
| `placement`、`delay`、`hiddenOpacity`、`pageWidth`、`zoom` | 校验范围后保留 / Range-checked values |
| `data\WebView` | `%LOCALAPPDATA%\cyberloafing\WebView` |
| 原始设置备份 / Settings backup | `%LOCALAPPDATA%\cyberloafing\settings\legacy-backup` |

## 卸载与恢复 · Removal and recovery

从应用的「关于」或 Windows 已安装的应用启动卸载器。退出应用后，勾选需要删除的数据类别。所有复选框默认关闭。原始阅读文件和系统的 WebView2 运行时保留。

| 可删除的类别 / Removal option | 应用数据目录内的范围 / Owned locations |
| --- | --- |
| 设置、书签、进度 / Preferences, favorites, reading positions | `settings`，包括旧设置副本 |
| 草稿、应用导入副本、本地缓存 / Drafts, managed imports, local UI cache | `workspace`、`LocalUI` |
| 网站登录与缓存 / Website sessions and cache | `WebView` |

Use About or Windows Installed apps to run the registered uninstaller. Unchecked groups remain on disk. Setup preserves original books, exported work and the shared WebView2 Runtime. The small migration marker prevents old data from reappearing after you deliberately clear a group. To recover the old version, exit the new app, run the original HoverVideo installer, and use the retained `HoverVideo\data` directory. To recover a previous cyberloafing version, uninstall with data retained, then install that version's official setup. Check schema compatibility before opening data from a newer release.
