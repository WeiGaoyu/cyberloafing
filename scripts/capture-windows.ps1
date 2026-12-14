# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
param(
  [ValidateSet('suite','warm','perf','sites','suspend','system','webflow','links','latency','office')][string]$Mode='suite',
  [string]$Profile,
  [string]$Output,
  [string]$BuildOutput,
  [switch]$SkipBuild
)
$ErrorActionPreference='Stop'
$rootPath=Split-Path -Parent $PSScriptRoot
if(!$Profile){$Profile=Join-Path ([IO.Path]::GetTempPath()) ('cyberloafing-acceptance-'+[guid]::NewGuid().ToString('N'))}
if(!$Output){$Output=Join-Path $Profile 'report'}
$dotnetPath=Join-Path $rootPath '.tools/dotnet/dotnet.exe'
if(!(Test-Path -LiteralPath $dotnetPath)){$dotnetPath=(Get-Command dotnet -ErrorAction Stop).Source}
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE='false'
if(Test-Path -LiteralPath (Join-Path $rootPath '.tools/packages')){$env:NUGET_PACKAGES=Join-Path $rootPath '.tools/packages'}
$project=Join-Path $rootPath 'tests/acceptance/Desktop.Acceptance.csproj'
if(!$SkipBuild){
  $buildOptions=@()
  if($BuildOutput){$buildOptions=@('-o',$BuildOutput)}
  & $dotnetPath build $project -c Release --nologo -p:SelfContained=false -v:q @buildOptions
  if($LASTEXITCODE){exit $LASTEXITCODE}
}
$dll=Join-Path $rootPath 'tests/acceptance/bin/Release/net10.0-windows/win-x64/Desktop.Acceptance.dll'
if($BuildOutput){$dll=Join-Path $BuildOutput 'Desktop.Acceptance.dll'}
Write-Host "Running $Mode with isolated acceptance data. Results: $Output"
& $dotnetPath $dll $Mode $Profile $Output ([DateTime]::UtcNow.Ticks)
exit $LASTEXITCODE
