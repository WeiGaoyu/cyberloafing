# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([Parameter(Mandatory)][string]$OutputDirectory,[Parameter(Mandatory)][guid]$QaSession)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$output=[IO.Path]::GetFullPath($OutputDirectory)
$outer=Join-Path $root ('artifacts/installer-qa/'+$QaSession.ToString('N'))
if (![string]::Equals($output,(Join-Path ([IO.Path]::GetFullPath($outer)) 'output'),[StringComparison]::OrdinalIgnoreCase)) {throw 'Expected dedicated QA build output.'}
$meta=Get-Content -LiteralPath (Join-Path $root 'product.json') -Raw | ConvertFrom-Json
$setup=Join-Path $output ('cyberloafing-'+$meta.version+'-windows-x64-setup.exe')
$probeId=[guid]::NewGuid().ToString('N')
$probe=[IO.Directory]::CreateDirectory((Join-Path $outer $probeId)).FullName
$env:CYBERLOAFING_QA_ROOT=$probe
$env:CYBERLOAFING_QA_MASK='000'
[IO.File]::WriteAllText((Join-Path $probe '.cyberloafing-qa'),$probeId)
$key='HKCU:\Software\cyberloafing-QA\'+$probeId
$legacyKey=$key+'\Uninstall\HoverVideo'
$target=Join-Path $probe 'Windows 旧版'
$profile=[IO.Directory]::CreateDirectory((Join-Path $probe 'HoverVideo/data/WebView/Default')).FullName
$active=Join-Path $profile 'profile-marker'
[IO.File]::WriteAllText($active,'synthetic profile')
[IO.File]::WriteAllText((Join-Path $probe 'HoverVideo/data/settings.txt'),"0,15,780,480`r`nhttps://example.org/legacy")
$app=[IO.Directory]::CreateDirectory((Join-Path $probe 'HoverVideo/app')).FullName
$null=New-Item -Path $legacyKey -Force
foreach($p in @{DisplayName='HoverVideo';InstallLocation=$app;DisplayVersion='1.0.0'}.GetEnumerator()){
    $null=New-ItemProperty -LiteralPath $legacyKey -Name $p.Key -Value $p.Value -PropertyType String
}
$outcomes=[Collections.Generic.List[string]]::new()
function Execute([string]$bin,[string]$name,[bool]$shouldPass,[string[]]$extra) {
    $argsList=@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+(Join-Path $probe ($name+'.log'))+'"'))+$extra
    $p=Start-Process -FilePath $bin -ArgumentList $argsList -WindowStyle Hidden -Wait -PassThru
    if (($p.ExitCode -eq 0) -ne $shouldPass){throw "Unexpected result for $name ($($p.ExitCode))"}
    $outcomes.Add($name); Write-Output ("PASS "+$name)
}
$dirArg=@(('/DIR="'+$target+'"'),'/LANG=en')
try {
    $mutex=[Threading.Mutex]::new($true,('Local\cyberloafing-QA-'+$QaSession.ToString('N')))
    try { Execute $setup 'active-session-rejects-upgrade' $false $dirArg } finally { $mutex.ReleaseMutex();$mutex.Dispose() }
    $locked=[IO.File]::Open($active,[IO.FileMode]::Open,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
    try { Execute $setup 'locked-profile-rejects-migration' $false $dirArg } finally { $locked.Dispose() }
    if((Test-Path -LiteralPath (Join-Path $target 'cyberloafing.exe')) -or (Test-Path -LiteralPath (Join-Path $probe 'cyberloafing/migration-v1.complete'))){throw 'Locked-profile preflight wrote an installation or completion marker.'}
    Execute $setup 'legacy-1.0.0-upgrades-after-retry' $true $dirArg
    $state=Get-Content -Raw -LiteralPath (Join-Path $probe 'cyberloafing/settings/settings.json') | ConvertFrom-Json
    if ($state.url -ne 'https://example.org/legacy' -or $state.window.width -ne 780 -or $state.region.y -ne 15) {throw 'Legacy 1.0.0 values differed.'}
    Execute (Join-Path $probe 'Programs/cyberloafing-maintenance/unins000.exe') 'legacy-1.0.0-uninstall' $true @()
    $outcomes | Set-Content -LiteralPath (Join-Path $probe 'results.txt') -Encoding UTF8
} finally {
    if ($key -match '^HKCU:\\Software\\cyberloafing-QA\\[a-f0-9]{32}$' -and (Test-Path -LiteralPath $key)) { Remove-Item -LiteralPath $key -Recurse -Force }
}
