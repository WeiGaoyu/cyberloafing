# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([string]$PublishDirectory)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'registered-command.ps1')
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$meta=Get-Content -LiteralPath (Join-Path $root 'product.json') -Raw | ConvertFrom-Json
$id=[guid]::NewGuid()
$caseRoot=[IO.Directory]::CreateDirectory((Join-Path $root ('artifacts/installer-qa/'+$id.ToString('N')))).FullName
$env:CYBERLOAFING_QA_ROOT=$caseRoot
[IO.File]::WriteAllText((Join-Path $caseRoot '.cyberloafing-qa'),$id.ToString())
$run=Join-Path $root 'scripts/package.ps1'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$fixture=[string]::IsNullOrEmpty($PublishDirectory)
if ($fixture) {
    $PublishDirectory=[IO.Directory]::CreateDirectory((Join-Path $caseRoot 'fixture')).FullName
    $cs=Join-Path $caseRoot 'fixture.cs'
    [IO.File]::WriteAllText($cs,'internal static class App { public static int Main() { return 0; } }')
    & $compiler /nologo /target:winexe /platform:x64 ('/out:'+(Join-Path $PublishDirectory 'cyberloafing.exe')) $cs
    if($LASTEXITCODE -ne 0){throw 'Could not compile test fixture.'}
}
$outDir=Join-Path $caseRoot 'output'
& $run -PublishDirectory $PublishDirectory -OutputDirectory $outDir -QaSession $id -Fixture:$fixture
$setup=Join-Path $outDir ('cyberloafing-'+$meta.version+'-windows-x64-setup.exe')
$setupHash=(Get-FileHash -LiteralPath $setup).Hash
$report=[Collections.Generic.List[string]]::new()
$logs=[IO.Directory]::CreateDirectory((Join-Path $caseRoot 'logs')).FullName
$result=0
function Check([bool]$Condition,[string]$Description) {
    if(!$Condition){throw "FAILED: $Description"}
    $report.Add($Description); Write-Output ("PASS "+$Description)
}
function Write-TestFile([string]$Path,[string]$Text) {
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($Path))
    [IO.File]::WriteAllText($Path,$Text,[Text.UTF8Encoding]::new($false))
}
function Run-Installer([string]$Bin,[string[]]$Flags,[string]$Label) {
    $log=Join-Path $logs ($Label+'.log')
    $params=@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+$log+'"'))+$Flags
    $process=Start-Process -FilePath $Bin -ArgumentList $params -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) {
        Get-Content -LiteralPath $log -Tail 20
        throw "Installer $Label exited $($process.ExitCode)"
    }
}
function Install([string]$Path,[string]$Label) {
    Run-Installer $setup @(('/DIR="'+$Path+'"'),'/TASKS=desktopicon,startmenu','/LANG=zh') $Label
}
$uninstaller=Join-Path $caseRoot 'Programs/cyberloafing-maintenance/unins000.exe'
$data=Join-Path $caseRoot 'cyberloafing'
$legacy=Join-Path $caseRoot 'HoverVideo'
$legacyKey='HKCU:\Software\cyberloafing-QA\'+$id.ToString('N')+'\Uninstall\HoverVideo'
$productKey='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\cyberloafing-QA-'+$id.ToString('N')+'_is1'
try {
    $fresh=Join-Path $caseRoot '首次 安装'
    Install $fresh '01-fresh'
    Check ((Test-Path -LiteralPath (Join-Path $fresh 'cyberloafing.exe')) -and (Test-Path -LiteralPath $uninstaller)) 'Fresh x64 install created program and registered Inno uninstaller'
    Check ((Test-Path -LiteralPath $productKey) -and (Test-Path -LiteralPath (Join-Path $caseRoot 'DesktopDirectory/cyberloafing.lnk'))) 'HKCU entry and chosen QA shortcut were created'
    $registered=Get-RegisteredUninstaller (Get-ItemPropertyValue -LiteralPath $productKey -Name UninstallString) (Split-Path -Parent $uninstaller)
    Check ($registered -eq $uninstaller) 'Exact Inno registration resolves to the owned uninstaller with logging enabled'
    $env:CYBERLOAFING_QA_MASK='000'
    Run-Installer $uninstaller @() '02-fresh-uninstall'
    Check (!(Test-Path -LiteralPath $productKey)) 'Fresh uninstall removed the app registration'
    Write-TestFile (Join-Path $legacy 'data/settings.txt') "10,20,700,420`r`nhttps://example.org/previous"
    Write-TestFile (Join-Path $legacy 'data/settings-v02.txt') "region=-100,22,90,70`r`nwindow=177,132,760,520`r`nurl=https://example.org/title?a=b`r`nfollow=0`r`npinned=1`r`ntop=0`r`nhiddenMode=4`r`nhiddenOpacity=25`r`nplacement=3`r`nzoom=125`r`ndelay=180`r`npageWidth=1350"
    Write-TestFile (Join-Path $legacy 'data/WebView/Default/mock-session') 'synthetic, no personal profile'
    Write-TestFile (Join-Path $legacy 'app/unrelated.txt') 'keep'
    $legacyMedia=Join-Path $root 'HoverVideo-V0.2-Windows/HoverVideo-V0.2/src/media.js'
    if(Test-Path -LiteralPath $legacyMedia) { Copy-Item -LiteralPath $legacyMedia -Destination (Join-Path $legacy 'app/media.js') }
    $null=New-Item -Path $legacyKey -Force
    $null=New-ItemProperty -LiteralPath $legacyKey -Name DisplayName -Value 'HoverVideo' -PropertyType String
    $null=New-ItemProperty -LiteralPath $legacyKey -Name DisplayVersion -Value '0.2' -PropertyType String
    $null=New-ItemProperty -LiteralPath $legacyKey -Name InstallLocation -Value (Join-Path $legacy 'app') -PropertyType String
    Install $fresh '03-legacy-upgrade'
    $settings=Join-Path $data 'settings/settings.json'
    $prefs=Get-Content -LiteralPath $settings -Raw | ConvertFrom-Json
    Check ($prefs.url -eq 'https://example.org/title?a=b' -and $prefs.region.x -eq -100 -and $prefs.alwaysVisible -and !$prefs.topmost -and $prefs.workbench -eq 'slides' -and $prefs.zoom -eq 125) 'V0.2 settings migrated field by field, including negative coordinates and URL query'
    Check ((Test-Path -LiteralPath (Join-Path $data 'settings/legacy-backup/settings-v02.txt')) -and (Test-Path -LiteralPath (Join-Path $data 'WebView/Default/mock-session'))) 'Original settings backed up and complete synthetic profile migrated'
    Check ((Test-Path -LiteralPath (Join-Path $legacy 'app/unrelated.txt')) -and !(Test-Path -LiteralPath $legacyKey) -and (Test-Path -LiteralPath (Join-Path $legacy 'data/settings.txt'))) 'Legacy cleanup preserved unrelated files and original data, and removed the matched registration'
    if(Test-Path -LiteralPath $legacyMedia) { Check ((Test-Path -LiteralPath (Join-Path $legacy 'cyberloafing-migration-backup/program/media.js')) -and !(Test-Path -LiteralPath (Join-Path $legacy 'app/media.js'))) 'Recognized legacy asset archived before removing original program entry' }
    Write-TestFile $settings '{"schemaVersion":1,"zoom":139}'
    Write-TestFile (Join-Path $fresh 'user-note.txt') 'preserve'
    Install $fresh '04-in-place'
    Check ((Get-Content -LiteralPath $settings -Raw | ConvertFrom-Json).zoom -eq 139) 'Same-path reinstall preserves newer user settings'
    $runKey='HKCU:\Software\cyberloafing-QA\'+$id.ToString('N')+'\Run'
    $null=New-Item -Path $runKey -Force
    $null=New-ItemProperty -LiteralPath $runKey -Name cyberloafing -Value ('"'+(Join-Path $fresh 'cyberloafing.exe')+'"') -PropertyType String
    $moved=Join-Path $caseRoot '另一个 路径'
    Install $moved '05-relocation'
    Add-Type -Path (Join-Path $root 'packaging/Shortcut.cs')
    $desktopLink=Join-Path $caseRoot 'DesktopDirectory/cyberloafing.lnk'
    $relocation=[ordered]@{
        newProgramPresent=(Test-Path -LiteralPath (Join-Path $moved 'cyberloafing.exe'))
        oldProgramPresent=(Test-Path -LiteralPath (Join-Path $fresh 'cyberloafing.exe'))
        unrelatedFileRetained=(Test-Path -LiteralPath (Join-Path $fresh 'user-note.txt'))
        shortcutPresent=(Test-Path -LiteralPath $desktopLink)
        expectedTarget=[IO.Path]::GetFullPath((Join-Path $moved 'cyberloafing.exe'))
        shortcutTarget=if(Test-Path -LiteralPath $desktopLink){[Cyberloafing.Setup.Shortcut]::Target($desktopLink)}else{''}
        helperStatus=@(Select-String -LiteralPath (Join-Path $logs '05-relocation.log') -Pattern 'Maintenance result:' | ForEach-Object Line)
    }
    $relocation | ConvertTo-Json | Tee-Object -FilePath (Join-Path $caseRoot 'relocation.json') | Write-Host
    Check ((Get-ItemPropertyValue -LiteralPath $runKey -Name cyberloafing).Trim('"') -eq (Join-Path $moved 'cyberloafing.exe')) 'Existing opt-in startup entry follows the application to the new path'
    Check $relocation.newProgramPresent 'Relocation installs the executable at the selected path'
    Check (!$relocation.oldProgramPresent) 'Relocation retires the previous managed executable'
    Check $relocation.unrelatedFileRetained 'Relocation retains an unrelated old-directory file'
    Check ($relocation.shortcutPresent -and $relocation.shortcutTarget -eq $relocation.expectedTarget) 'Unicode shell shortcut points to the relocated executable'
    Write-TestFile (Join-Path $fresh 'cyberloafing.exe') 'user-created file at a former program location'
    Write-TestFile (Join-Path $data 'workspace/drafts.json') 'test draft'
    Write-TestFile (Join-Path $data 'LocalUI/managed.bin') 'test copy'
    $env:CYBERLOAFING_QA_MASK='000'
    Run-Installer $uninstaller @() '06-keep-all'
    Check ($null -eq (Get-Item -LiteralPath $runKey).GetValue('cyberloafing',$null)) 'Uninstall removes the owned startup value'
    Check ((Get-Content -Raw -LiteralPath (Join-Path $fresh 'cyberloafing.exe')) -eq 'user-created file at a former program location') 'Uninstall leaves files subsequently created at former managed paths alone'
    Check ((Test-Path -LiteralPath $settings) -and (Test-Path -LiteralPath (Join-Path $data 'workspace/drafts.json')) -and (Test-Path -LiteralPath (Join-Path $data 'WebView/Default/mock-session'))) 'Default uninstall preserves all three data groups'
    foreach($mask in @('100','010','001')) {
        Install $moved ('07-install-'+$mask)
        Write-TestFile $settings '{}'
        Write-TestFile (Join-Path $data 'workspace/drafts.json') '{}'
        Write-TestFile (Join-Path $data 'LocalUI/managed.bin') 'fixture'
        Write-TestFile (Join-Path $data 'WebView/Default/mock-session') 'fixture'
        $env:CYBERLOAFING_QA_MASK=$mask
        Run-Installer $uninstaller @() ('08-wipe-'+$mask)
        Check (((Test-Path -LiteralPath $settings) -eq ($mask[0] -eq '0')) -and
            ((Test-Path -LiteralPath (Join-Path $data 'workspace/drafts.json')) -eq ($mask[1] -eq '0')) -and
            ((Test-Path -LiteralPath (Join-Path $data 'LocalUI/managed.bin')) -eq ($mask[1] -eq '0')) -and
            ((Test-Path -LiteralPath (Join-Path $data 'WebView/Default/mock-session')) -eq ($mask[2] -eq '0'))) ("Uninstall selection "+$mask+" affects only selected groups")
    }
    Check ((Test-Path -LiteralPath (Join-Path $fresh 'user-note.txt')) -and (Test-Path -LiteralPath (Join-Path $legacy 'data/settings.txt'))) 'User-owned sentinel and original source survived all uninstalls'
    $report | Set-Content -LiteralPath (Join-Path $caseRoot 'results.txt') -Encoding utf8
    & (Join-Path $PSScriptRoot 'legacy-one.ps1') -OutputDirectory $outDir -QaSession $id
    Write-Output "Test payload fixture=$fixture; isolated setup SHA-256=$setupHash; evidence=$caseRoot"
} finally {
    # Only clean the dedicated QA registry path allocated by this run.
    $qaKey='HKCU:\Software\cyberloafing-QA\'+$id.ToString('N')
    if ($qaKey -match '^HKCU:\\Software\\cyberloafing-QA\\[a-f0-9]{32}$' -and (Test-Path -LiteralPath $qaKey)) {
        Remove-Item -LiteralPath $qaKey -Recurse -Force
    }
}
