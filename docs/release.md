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

在 Windows 工作流通过后，从该次运行取回 EXE、ZIP、SHA256SUMS.txt，用 `scripts/verify-release.ps1 -Directory` 验证。以同一提交创建稳定标签，上传三个资产，再用 `scripts/verify-release.ps1 -Public` 从公开下载地址重新核对。手动触发每日统计可更新下载记录。

The disposable Windows runner installs a checksum-pinned published installer, upgrades it with the candidate under the same AppId and checks the saved draft after changing folders. It then launches the installed executable, checks the registered removal command, exercises the graphical uninstall entry point and verifies default data retention. [Windows workflow](https://github.com/WeiGaoyu/cyberloafing/actions/workflows/windows.yml)
