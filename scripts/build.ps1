# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()] param([switch]$PublishOnly)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dotnet=Join-Path $root '.tools/dotnet/dotnet.exe'
if (!(Test-Path -LiteralPath $dotnet)) { $dotnet=(Get-Command dotnet.exe -ErrorAction Stop).Source }
if (!$env:NUGET_PACKAGES -and (Test-Path -LiteralPath (Join-Path $root '.tools/packages'))) { $env:NUGET_PACKAGES=Join-Path $root '.tools/packages' }
$project=Join-Path $root 'src/desktop/Cyberloafing.csproj'
$outParent=[IO.Directory]::CreateDirectory((Join-Path $root 'artifacts')).FullName
# A fresh publish dir prevents retired assemblies from leaking into subsequent installers.
$new=Join-Path $outParent ('publish-'+[guid]::NewGuid().ToString('N'))
Push-Location -LiteralPath $root
try {
    & $dotnet restore $project --locked-mode --runtime win-x64 -p:SelfContained=true
    if ($LASTEXITCODE -ne 0) { throw 'Locked restore failed.' }
    & $dotnet publish $project --no-restore -c Release -r win-x64 --self-contained true -o $new
    if ($LASTEXITCODE -ne 0) { throw 'Windows publish failed.' }
    $publish=Join-Path $outParent 'publish'
    if (Test-Path -LiteralPath $publish) {
        if ([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($publish)) -ne $outParent -or
            (Get-Item -LiteralPath $publish -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected publish path.' }
        # Keep the prior build while the new installer is produced.
        $oldTarget=[IO.Path]::GetFullPath((Join-Path $outParent ('publish-prior-'+[guid]::NewGuid().ToString('N'))))
        if ([IO.Path]::GetDirectoryName($oldTarget) -ne $outParent) { throw 'Unexpected backup path.' }
        [IO.Directory]::Move($publish,$oldTarget)
    }
    if ([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($new)) -ne $outParent -or
        [IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($publish)) -ne $outParent) { throw 'Unexpected output path.' }
    [IO.Directory]::Move($new,$publish)
    if(!$PublishOnly) { & (Join-Path $PSScriptRoot 'prepare-packager.ps1'); & (Join-Path $PSScriptRoot 'package.ps1') }
} finally { Pop-Location }
