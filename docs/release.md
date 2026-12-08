# Windows 构建与发布 · Windows builds and releases

元数据来自根目录 `product.json`。安装器使用 Inno Setup 7.1.1、SHA-256 锁定的微软 WebView2 引导程序以及随包的自包含 x64 .NET 桌面应用。安装和卸载使用 Inno 自带中英资源。安装辅助程序使用随 Windows 10 22H2 及 Windows 11 提供的 .NET Framework 4.8 系列运行时。安装器设置的最低 Windows build 为 19045，用户可查看测试报告中的实测系统范围。

On a Windows x64 build machine, install the .NET SDK from `global.json`, use PowerShell 7, and run the following from the repository root. The packaging tools are downloaded from their publishers with SHA-256 and Authenticode verification. End users launch the built Setup executable.

```powershell
./tests/distribution/run-unit.ps1
./scripts/build.ps1
./tests/distribution/installer.ps1 -PublishDirectory artifacts/publish
Get-Content artifacts/dist/SHA256SUMS.txt
./scripts/verify-release.ps1
```

The build restores the locked dependencies, publishes self-contained `win-x64`, then packages the new publish directory. A prebuilt payload can be packaged with `scripts/prepare-packager.ps1` and `scripts/package.ps1`. The ZIP contains the identical Setup.exe, instructions, license materials and its digest. The separate checksum file covers both release assets. Each asset is unsigned unless an actual signing step is added and verified.

| 发布前检查 / Pre-release checks | 判定 / Evidence |
| --- | --- |
| 权威版本 / Version | `product.json`、程序集文件版本、安装器、标签、发行文件名一致 |
| 构建 / Build | Windows CI 通过，完整的真实产品安装器可下载并运行 |
| 安装与升级 / Setup | Fresh install, migration, changed path, application launch and categorized uninstall verified |
| 桌面功能 / Desktop | 关键窗口、媒体、阅读、编辑检查通过，真实截图和已知限制已核对 |
| 发布物 / Assets | EXE、ZIP、SHA256SUMS，ZIP 内 EXE 哈希与独立资产一致，署名与许可完整 |

通过发布门槛后，维护者在核实账户下创建 `v0.1.0` Release，附中英更新说明与三个资产。下载公开的 EXE 和 ZIP 再次核对 SHA-256，并手动运行每日统计。验证完成后检查两版 README 的下载与统计入口。

The read-only Windows workflow builds and tests pull requests and uploads release candidates. A passing CI build provides separate evidence from interactive Windows acceptance. Publish from the verified account after the acceptance report and asset review. After publishing, run `./scripts/verify-release.ps1 -Public` to fetch the stable release, verify its downloaded checksums and compare the independent and zipped EXEs. Trigger the statistics workflow and check the resulting history and README links.

## 安装器验收记录

2026-12-08，在 Windows 10 x64 build 19045 和 WebView2 158.0.4370.61 上，先用测试载荷验证安装机制，再用实际自包含桌面应用载荷重跑。QA 安装器采用每次独立的 AppId、注册表、快捷方式、程序路径和合成网页数据。真实产品载荷通过了全新安装、V0.2 和 1.0.0 迁移、活动单实例与文件锁阻止安装并在解除后重试、中文空格路径重装与迁移、快捷方式与自启更新，以及三类数据分类卸载。标准发行候选安装器的中英文欢迎页另行实拍。

The isolated installer test checks fresh install, HKCU registration and shortcuts, V0.2 migration, preserved original data, same-directory reinstall, relocation with a Chinese/space-containing path, default retention and separate deletion of each of the three data groups. The distribution unit tests additionally exercise legacy 1.0.0 settings, corrupt fields, locked-profile rollback and retry, corrupt payload detection, prior-file restoration, and refusal to overwrite unrelated files. The missing-runtime download path requires a machine without WebView2 to exercise it end to end. [Microsoft WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) · [Inno Setup downloads](https://jrsoftware.org/inno-setup/downloads)

2026-12-08，GitHub 托管的 Windows Server 2025（build 26100）在全新用户环境中安装正式 AppId 的发行候选，启动已安装的 `cyberloafing.exe` 和 WebView2，正常关闭，再使用系统登记的卸载器卸载。第二次安装后，测试从注册的安装目录运行产品入口，依次点击“设置 → 关于 → 卸载应用”并接受原生确认。应用退出后，测试确认已登记的 Inno 卸载向导展示三个默认未勾选的数据类别，随后取消并检查程序仍在。[Windows 验收日志](https://github.com/WeiGaoyu/cyberloafing/actions/runs/48018287518/job/147312672348)

On December 8, 2026, a clean Windows Server 2025 runner installed the production AppId, launched the installed executable and WebView2, closed it normally and used the registered system uninstaller. After a second installation, the test ran the product's original entry point from the registered directory, clicked **Settings → About → Uninstall app**, and accepted the native confirmation. It observed the app exit and the registered Inno wizard open with all three data categories unchecked. Cancelling the wizard preserved the installation. [Windows acceptance log](https://github.com/WeiGaoyu/cyberloafing/actions/runs/48018287518/job/147312672348)
