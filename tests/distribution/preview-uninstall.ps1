# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([Parameter(Mandatory)][guid]$QaSession,[Parameter(Mandatory)][string]$OutputPath,[ValidateSet('zh','en')][string]$Language='zh')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$key=$QaSession.ToString('N')
$batch=[IO.Path]::GetFullPath((Join-Path $root ('artifacts/installer-qa/'+$key)))
if (!(Test-Path -LiteralPath (Join-Path $batch '.cyberloafing-qa')) -or
    (Test-Path -LiteralPath ('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\cyberloafing-QA-'+$key+'_is1'))) {
    throw 'Use a completed, inactive QA installer batch.'
}
$meta=Get-Content -LiteralPath (Join-Path $root 'product.json') -Raw | ConvertFrom-Json
$setup=Join-Path $batch ('output/cyberloafing-'+$meta.version+'-windows-x64-setup.exe')
$env:CYBERLOAFING_QA_ROOT=[IO.Directory]::CreateDirectory((Join-Path $batch ('preview-'+[guid]::NewGuid().ToString('N')))).FullName
[IO.File]::WriteAllText((Join-Path $env:CYBERLOAFING_QA_ROOT '.cyberloafing-qa'),'uninstall preview')
$target=Join-Path $env:CYBERLOAFING_QA_ROOT 'installed'
$uninstaller=Join-Path $env:CYBERLOAFING_QA_ROOT 'Programs/cyberloafing-maintenance/unins000.exe'
$flags=@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LANG='+$Language),('/DIR="'+$target+'"'))
$p=Start-Process -WindowStyle Hidden -FilePath $setup -ArgumentList $flags -Wait -PassThru
if ($p.ExitCode -ne 0){throw ('Setup exited with '+$p.ExitCode)}
try { & (Join-Path $PSScriptRoot 'capture-wizard.ps1') -SetupPath $uninstaller -OutputPath $OutputPath -Language $Language -Removal }
finally {
    if(Test-Path -LiteralPath $uninstaller){
        $env:CYBERLOAFING_QA_MASK='000'
        $p=Start-Process -WindowStyle Hidden -FilePath $uninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -Wait -PassThru
        if($p.ExitCode -ne 0){throw ('QA cleanup exited with '+$p.ExitCode)}
    }
}
