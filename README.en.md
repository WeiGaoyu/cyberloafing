English · [简体中文](README.md)

<img src="brand/logo-128.png" width="78" alt="The cyberloafing mascot holding a mint fish">

# cyberloafing

A floating Windows browser, reader and offline workspace for short breaks. Move the pointer away to mute and hide a video. Lock the workspace to edit a document, then return to the same browser session.

[Windows builds and installer artifacts](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml) · [Releases](https://github.com/WeiGaoyu/cyberloafing/releases) · [User guide](docs/guide.md) · [Issues](https://github.com/WeiGaoyu/cyberloafing/issues)

[![Windows build](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml/badge.svg)](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml) [![Apache 2.0](https://img.shields.io/badge/license-Apache--2.0-2563eb)](LICENSE)

[![Stars](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.stars&label=stars)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics) [![Forks](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.forks&label=forks)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics) [![Installer downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FWeiGaoyu%2Fcyberloafing%2Fmetrics%2Fhistory.json&query=%24.samples%5B-1%3A%5D.downloads&label=downloads)](https://github.com/WeiGaoyu/cyberloafing/tree/metrics)

**cyberloafing v0.1 (0.1.0) · Windows x64 · free and open source.** Double-click the downloaded EXE to install. The installer is unsigned.

[Download Setup EXE](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/cyberloafing-0.1.0-windows-x64-setup.exe) · [Setup ZIP](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/cyberloafing-0.1.0-windows-x64-setup.zip) · [SHA-256 checksums](https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/SHA256SUMS.txt) · [v0.1.0 release notes](docs/release-notes-v0.1.0.md)

## Using the app

| Entry | Features |
| --- | --- |
| Web & video | Visit HTTP/HTTPS sites in WebView2, manage site shortcuts, navigate, find, bookmark and save layout per site. Hiding mutes the host and requests pause. The app resumes only media it paused. |
| Books | Import TXT in UTF-8 or common Chinese encodings and EPUB. Use chapter navigation, chapter search, bookmarks and reading-position recovery. |
| Comics | Open JPG, PNG and WebP folders or CBZ. Natural sorting, left/right reading direction, single-page and long-strip modes, zoom and pan. |
| Workspace | Edit documents, calculate in spreadsheets, arrange slide objects and edit multiple code drafts. All four tools work offline with separate drafts. |

Double-click Setup and choose English or Simplified Chinese and a writable installation folder. The app includes its .NET Desktop Runtime. If WebView2 is missing, Setup uses a Microsoft-signed bootstrapper to download it. Open content from Home. The default pointer-leave delay is 100 ms.

| Default shortcut | Action |
| --- | --- |
| Ctrl+Alt+Space | Show or hide |
| Ctrl+Alt+W | Lock an editable workspace or return to content |
| Ctrl+Alt+H | Hide immediately |

Choose **Settings → General** for language. **Tray & shortcuts** lets you check optional commands, preview the menu and change conflicted shortcuts. Settings, About and Quit are always available. **Window & trigger** lets you select a screen rectangle, set a delay and choose a translucent still preview or automatic workspace cover. A locked editor stays active as you move the pointer.

## Upgrades, removal and privacy

Exit HoverVideo through its tray before upgrading. Run the new installer to review migration and select an installation path. Websites may require a new sign-in. Use **About → Uninstall app** or Windows Installed apps to open the uninstaller. It keeps data by default and offers separate removal of preferences/progress, drafts/imported copies, and website sessions. Web browsing and manual update checks use the network. There is no built-in telemetry. See the [migration guide](docs/migration.md).

Local verification used Windows 10 22H2 x64. Sites control login, live streams, DRM and permissions. The editors use their own draft formats. Tested DPI, playback, browser history removal, resource usage and open coverage are recorded in the [Windows report](docs/windows-acceptance.md), [browser and privacy checks](docs/navigation-checks.md) and [performance report](docs/performance.md).

## Actual product

![Home on the actual Windows build](docs/screenshots/home-zh.png)

![Showing, hiding, editing in a locked workspace and restoring content](docs/demo/interaction.gif)

[Web/video](docs/screenshots/web-video.png) · [Book reader](docs/screenshots/novel.png) · [Comic reader](docs/screenshots/comic.png) · [Document](docs/screenshots/workbench-document.png) · [Sheet](docs/screenshots/workbench-sheet.png) · [Slides](docs/screenshots/workbench-slides.png) · [Code](docs/screenshots/workbench-code.png) · [English settings](docs/screenshots/settings-en.png) · [Tray settings](docs/screenshots/tray-settings.png) · [Native tray menu](docs/screenshots/tray-menu.png) · [Setup](docs/screenshots/installer-en.png) · [Uninstall](docs/screenshots/installer-uninstall-zh.png)

## Architecture and development

![Windows host, separate website view, sandboxed reader, local storage and packaging](docs/architecture.svg)

.NET 10 LTS, WinForms and WebView2. Install the SDK specified in global.json and run `./scripts/build.ps1` with PowerShell 7 for the same build and packaging entry used by Windows CI. Read the [architecture decision](docs/adr/0001-desktop-stack.md), [design system](docs/design-system.md), [build and release procedure](docs/release.md) and [contribution guide](CONTRIBUTING.md). Future enhancements include paginated books, two-page comic spreads and testing more Windows environments.

## Repository activity

![Stars, forks and stable installer asset downloads since the first successful sample](https://raw.githubusercontent.com/WeiGaoyu/cyberloafing/metrics/trends.svg)

The workflow is scheduled daily at 03:17 UTC. It sums each stable setup EXE and ZIP asset's GitHub download counter. [Data definition and provenance](docs/metrics.md)

**Wei Gaoyu** · [Original repository](https://github.com/WeiGaoyu/cyberloafing) · [Apache-2.0](LICENSE) · [NOTICE](NOTICE) · [Third-party software](THIRD_PARTY_NOTICES.md) · [Asset provenance](ASSET_LICENSES.md)
