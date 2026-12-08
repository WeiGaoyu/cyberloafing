# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()] param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$folder=[IO.Directory]::CreateDirectory((Join-Path $root ('artifacts/distribution-tests/'+[guid]::NewGuid().ToString('N')))).FullName
$env:CYBERLOAFING_QA_ROOT=$folder
[IO.File]::WriteAllText((Join-Path $folder '.cyberloafing-qa'),'isolated unit tests')
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$testExe=Join-Path $folder 'migration-tests.exe'
$sources=@((Join-Path $root 'packaging/Migration.cs'),(Join-Path $root 'packaging/Maintenance.cs'),(Join-Path $root 'packaging/Shortcut.cs'),(Join-Path $PSScriptRoot 'MigrationTests.cs'))
& $csc /nologo /platform:x64 /langversion:5 /define:QA /reference:System.Web.Extensions.dll /main:MigrationTests ("/out:"+$testExe) @sources
if ($LASTEXITCODE -ne 0) { throw 'Installer test build failed.' }
& $testExe $folder
if ($LASTEXITCODE -ne 0) { throw 'Installer unit tests failed.' }
node --test (Join-Path $PSScriptRoot 'stats.test.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Repository statistics tests failed.' }
