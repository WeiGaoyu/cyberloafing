# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Target,[Parameter(Mandatory)][string]$Uninstaller,[Parameter(Mandatory)][string]$TestRoot)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$testParent=[IO.Path]::GetFullPath((Join-Path $root 'artifacts/production-smoke'))
$TestRoot=[IO.Path]::GetFullPath($TestRoot)
$Target=[IO.Path]::GetFullPath($Target)
if([IO.Path]::GetDirectoryName($TestRoot) -ne $testParent -or [IO.Path]::GetFileName($TestRoot) -notmatch '^[a-f0-9]{32}$' -or
    [IO.Path]::GetDirectoryName($Target) -ne $TestRoot -or !(Test-Path -LiteralPath (Join-Path $Target 'cyberloafing.exe'))){
    throw 'The About interaction can run only inside a disposable production-smoke installation.'
}
$output=Join-Path $root 'tests/security/bin/Release/net10.0-windows/win-x64'
$probeFiles=@('Desktop.Security.dll','Desktop.Security.deps.json','Desktop.Security.runtimeconfig.json')
foreach($name in $probeFiles){[IO.File]::Copy((Join-Path $output $name),(Join-Path $Target $name),$false)}
$marker=Join-Path $Target '.disposable-about-test'
$env:CYBERLOAFING_DISPOSABLE_UI=[guid]::NewGuid().ToString('N')
[IO.File]::WriteAllText($marker,$env:CYBERLOAFING_DISPOSABLE_UI)
$stdout=Join-Path $TestRoot 'about-ui.log'; $stderr=Join-Path $TestRoot 'about-ui-errors.log'
try {
    $dotnet=Join-Path $root '.tools/dotnet/dotnet.exe'
    if(!(Test-Path -LiteralPath $dotnet)){$dotnet=(Get-Command dotnet.exe -ErrorAction Stop).Source}
    $assembly=Join-Path $Target 'Desktop.Security.dll'
    & $dotnet exec $assembly --verify-host-location $Target
    if($LASTEXITCODE -ne 0){throw 'Installed harness did not resolve the SDK runtime and installed product assembly.'}
    $probe=Start-Process -WindowStyle Hidden -FilePath $dotnet -WorkingDirectory $Target -ArgumentList @('exec',('"'+$assembly+'"'),'--installed-about-ui') -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    if(!$probe.WaitForExit(75000)){throw 'Installed About interaction timed out.'}
    Get-Content -LiteralPath $stdout
    if((Get-Item -LiteralPath $stderr).Length -gt 0){Get-Content -LiteralPath $stderr}
    if($probe.ExitCode -ne 0){throw ('Installed About interaction exited '+$probe.ExitCode)}

    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class RemovalWizard {
    delegate bool Visit(IntPtr w,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit f,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p,Visit f,IntPtr arg);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint id);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w,StringBuilder text,int length);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder text,int length);
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr w,uint message,IntPtr wp,IntPtr lp);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w,uint msg,IntPtr wp,IntPtr lp);
    public static IntPtr Find(uint process) {
        IntPtr result=IntPtr.Zero;
        EnumWindows(delegate(IntPtr hwnd,IntPtr _) {
            uint owner;GetWindowThreadProcessId(hwnd,out owner);
            if(owner!=process || !IsWindowVisible(hwnd))return true;
            var title=new StringBuilder(200);GetWindowText(hwnd,title,200);
            if(title.ToString()!="Data to remove")return true;
            int empty=0;
            EnumChildWindows(hwnd,delegate(IntPtr child,IntPtr unused) {
                var cls=new StringBuilder(100);GetClassName(child,cls,100);
                if(cls.ToString().Contains("CheckBox") && IsWindowVisible(child) &&
                    SendMessage(child,0x00F0,IntPtr.Zero,IntPtr.Zero)==IntPtr.Zero)empty++;
                return true;
            },IntPtr.Zero);
            if(empty==3)result=hwnd;return result==IntPtr.Zero;
        },IntPtr.Zero);
        return result;
    }
}
'@
    $deadline=[Diagnostics.Stopwatch]::StartNew()
    $form=[IntPtr]::Zero
    do {
        # Inno starts a temporary second phase with its recorded original path.
        $processes=Get-CimInstance Win32_Process -Filter "Name='unins000.exe' OR Name LIKE '%.tmp'" -Property ProcessId,ExecutablePath,CommandLine
        foreach($p in $processes) {
            $second='/SECONDPHASE="'+$Uninstaller+'"'
            $ours=($p.ExecutablePath -eq $Uninstaller) -or ($p.CommandLine -and $p.CommandLine.IndexOf($second,[StringComparison]::OrdinalIgnoreCase) -ge 0)
            if(!$ours){continue}
            $form=[RemovalWizard]::Find([uint32]$p.ProcessId)
            if($form -ne [IntPtr]::Zero){break}
        }
        if($form -eq [IntPtr]::Zero){Start-Sleep -Milliseconds 180}
    }while($form -eq [IntPtr]::Zero -and $deadline.Elapsed.TotalSeconds -lt 22)
    if($form -eq [IntPtr]::Zero){throw 'Could not associate a visible data-retention wizard with the registered executable.'}
    Write-Output 'PASS registered Inno wizard opened from About with three unchecked data categories'
    [void][RemovalWizard]::PostMessage($form,0x0010,[IntPtr]::Zero,[IntPtr]::Zero)
    if(!(Test-Path -LiteralPath (Join-Path $Target 'cyberloafing.exe'))){throw 'Cancelling the retention page removed the product.'}
    Start-Sleep -Milliseconds 1000
} finally {
    foreach($name in $probeFiles){[IO.File]::Delete((Join-Path $Target $name))}
    [IO.File]::Delete($marker)
}
