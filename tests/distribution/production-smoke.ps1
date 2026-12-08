# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([switch]$DisposableProfile)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'registered-command.ps1')
if(!$DisposableProfile -and !($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted')) {
    throw 'Use a disposable Windows profile for the production-identity smoke test.'
}
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$meta=Get-Content -Raw -LiteralPath (Join-Path $root 'product.json') | ConvertFrom-Json
$appId='{B3CCD1B4-6A73-4251-AB95-51686D47EB15}_is1'
$registry='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\'+$appId
$data=Join-Path $env:LOCALAPPDATA 'cyberloafing'
$maintenance=Join-Path $env:LOCALAPPDATA 'Programs/cyberloafing-maintenance'
$guard=@($registry,$data,$maintenance,(Join-Path $env:LOCALAPPDATA 'HoverVideo'),'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\HoverVideo',(Join-Path $env:LOCALAPPDATA 'Programs/cyberloafing'))
foreach ($entry in $guard) {
    if(Test-Path -LiteralPath $entry){throw 'Disposable profile required. Found pre-existing product data or registration.'}
}
$qa=[IO.Directory]::CreateDirectory((Join-Path $root ('artifacts/production-smoke/'+[guid]::NewGuid().ToString('N')))).FullName
$target=Join-Path $qa 'Windows 验收'
$file=Join-Path $root ('artifacts/dist/cyberloafing-'+$meta.version+'-windows-x64-setup.exe')
function Run-Wizard([string]$binary,[string[]]$flags) {
    $process=Start-Process -WindowStyle Hidden -FilePath $binary -ArgumentList $flags -Wait -PassThru
    if($process.ExitCode -ne 0){throw ('Wizard exited with '+$process.ExitCode)}
}
# Upgrade the checksum-pinned public installer on the disposable runner.
$previousFile=Join-Path $qa 'published-setup.exe'
$previousUrl='https://github.com/WeiGaoyu/cyberloafing/releases/download/v0.1.0/cyberloafing-0.1.0-windows-x64-setup.exe'
Invoke-WebRequest -Uri $previousUrl -OutFile $previousFile -MaximumRetryCount 3
if((Get-FileHash -LiteralPath $previousFile -Algorithm SHA256).Hash -ne '71CB72D7898F20BBF123D34F558801E954FA75500305E554B8E211CCCC3A4231'){throw 'Published upgrade fixture digest mismatch.'}
$oldTarget=Join-Path $qa 'First install'
Run-Wizard $previousFile @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/TASKS="!desktopicon,!startmenu"',('/DIR="'+$oldTarget+'"'),('/LOG="'+(Join-Path $qa 'prior.log')+'"'))
if((Get-ItemProperty -LiteralPath $registry).DisplayVersion -notmatch '0\.1'){throw 'Prior installation registration was not created.'}
$workspace=[IO.Directory]::CreateDirectory((Join-Path $data 'workspace')).FullName
$fixtureDraft=Join-Path $workspace 'drafts.json'
$draftText='{"workbench.v1.document":"{\"version\":1,\"data\":{\"doc\":{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Meet the desk fish\"}]}]}}}"}'
[IO.File]::WriteAllText($fixtureDraft,$draftText)
Run-Wizard $file @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/TASKS="!desktopicon,!startmenu"',('/DIR="'+$target+'"'),('/LOG="'+(Join-Path $qa 'setup.log')+'"'))
$entry=Get-ItemProperty -LiteralPath $registry
if([IO.Path]::GetFullPath($entry.InstallLocation).TrimEnd('\') -ne $target){throw 'Wrong production registry location.'}
if($entry.DisplayVersion -notmatch [regex]::Escape($meta.displayVersion.TrimStart('v')) -or
    [IO.File]::ReadAllText($fixtureDraft) -ne $draftText -or (Test-Path -LiteralPath (Join-Path $oldTarget 'cyberloafing.exe'))){throw 'Upgrade lost the draft, retained an obsolete executable, or registered the wrong version.'}
Write-Output 'Published installer upgraded in place under one AppId, relocated the executable and retained the saved draft.'
$uninstaller=Get-RegisteredUninstaller $entry.UninstallString $maintenance
$dotnet=Join-Path $root '.tools/dotnet/dotnet.exe'
if(!(Test-Path -LiteralPath $dotnet)){$dotnet=(Get-Command dotnet.exe -ErrorAction Stop).Source}
& $dotnet run --project (Join-Path $root 'tests/security/Desktop.Security.csproj') -c Release --no-build -- --installed-uninstaller $uninstaller
if($LASTEXITCODE -ne 0){throw "The app's About command rejected the registered production uninstaller."}
$prefsDir=[IO.Directory]::CreateDirectory((Join-Path $data 'settings')).FullName
$settings=Join-Path $prefsDir 'settings.json'
[IO.File]::WriteAllText($settings,'{"schemaVersion":1,"alwaysVisible":true,"closeToTray":false,"lastMode":"home"}')
$app=Start-Process -WindowStyle Hidden -FilePath (Join-Path $target 'cyberloafing.exe') -WorkingDirectory $target -PassThru
$clock=[Diagnostics.Stopwatch]::StartNew()
$browser=$false
do {
    Start-Sleep -Milliseconds 350
    $app.Refresh()
    if($app.HasExited){throw ('Installed desktop exited during startup with '+$app.ExitCode)}
    $children=Get-CimInstance Win32_Process -Filter ('ParentProcessId='+$app.Id) -Property Name
    $browser=@($children | Where-Object Name -EQ 'msedgewebview2.exe').Count -gt 0
} while(!$browser -and $clock.Elapsed.TotalSeconds -lt 45)
if(!$browser -or !(Test-Path -LiteralPath (Join-Path $data 'LocalUI'))){throw 'Installed executable did not initialize its local WebView2 session.'}
if(!$app.CloseMainWindow()){
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class InstalledWindow {
    delegate bool Callback(IntPtr h,IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback,IntPtr p);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    public static void Close(uint process) {
        EnumWindows(delegate(IntPtr h,IntPtr p){uint id; GetWindowThreadProcessId(h,out id);
            if(id==process && IsWindowVisible(h)) PostMessage(h,0x0010,IntPtr.Zero,IntPtr.Zero);
            return true;},IntPtr.Zero);
    }
}
'@
    [InstalledWindow]::Close([uint32]$app.Id)
}
if(!$app.WaitForExit(15000)){throw 'Normal close did not release the installed desktop.'}
Run-Wizard $uninstaller @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+(Join-Path $qa 'uninstall.log')+'"'))
if((Test-Path -LiteralPath $registry) -or (Test-Path -LiteralPath (Join-Path $target 'cyberloafing.exe')) -or !(Test-Path -LiteralPath $settings)){
    throw 'Production uninstall did not remove its program and preserve settings.'
}
Write-Output ('Production AppId installed, launched WebView2, closed normally and uninstalled. Windows '+[Environment]::OSVersion.Version)
Run-Wizard $file @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/LANG=en','/TASKS="!desktopicon,!startmenu"',('/DIR="'+$target+'"'),('/LOG="'+(Join-Path $qa 'reinstall.log')+'"'))
[IO.File]::WriteAllText($settings,'{"schemaVersion":1,"language":"en-US","alwaysVisible":true,"closeToTray":false,"lastMode":"home"}')
& (Join-Path $PSScriptRoot 'installed-about.ps1') -Target $target -Uninstaller $uninstaller -TestRoot $qa
Run-Wizard $uninstaller @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+(Join-Path $qa 'cleanup.log')+'"'))
if((Test-Path -LiteralPath $registry) -or !(Test-Path -LiteralPath $settings)){throw 'Second installation cleanup failed.'}
