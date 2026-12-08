# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([Parameter(Mandatory)][string]$SetupPath,[Parameter(Mandatory)][string]$OutputPath,[ValidateSet('zh','en')][string]$Language='zh',[switch]$Removal)
$ErrorActionPreference='Stop'
$setup=[IO.Path]::GetFullPath($SetupPath)
$output=[IO.Path]::GetFullPath($OutputPath)
if (!(Test-Path -LiteralPath $setup -PathType Leaf)) { throw 'Installer missing.' }
if ($Removal) {
    $qa=$env:CYBERLOAFING_QA_ROOT
    if (!$qa -or !(Test-Path -LiteralPath (Join-Path $qa '.cyberloafing-qa')) -or
        ![string]::Equals($setup,[IO.Path]::GetFullPath((Join-Path $qa 'Programs/cyberloafing-maintenance/unins000.exe')),[StringComparison]::OrdinalIgnoreCase)) { throw 'Uninstall preview requires an isolated QA identity.' }
}
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class SetupWindowCapture {
    public delegate bool EnumProc(IntPtr hwnd,IntPtr param);
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int left,top,right,bottom; }
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent,EnumProc proc,IntPtr arg);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint id);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder value,int count);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder value,int count);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd,out Rect r);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd,IntPtr dc,uint flags);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr wparam,IntPtr lparam);
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd,uint msg,IntPtr wparam,IntPtr lparam);
    [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr hwnd,int id);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
    public static IntPtr Find(uint[] ids,string cls) {
        var active=new HashSet<uint>(ids); IntPtr result=IntPtr.Zero;
        EnumWindows(delegate(IntPtr hwnd,IntPtr _) {
            uint proc; GetWindowThreadProcessId(hwnd,out proc);
            if(!active.Contains(proc) || !IsWindowVisible(hwnd))return true;
            var name=new StringBuilder(160);GetClassName(hwnd,name,160);
            if(!String.Equals(name.ToString(),cls,StringComparison.OrdinalIgnoreCase))return true;
            result=hwnd;return false;
        },IntPtr.Zero);
        return result;
    }
    public static IntPtr WithCaption(uint[] ids,string title) {
        var active=new HashSet<uint>(ids); IntPtr result=IntPtr.Zero;
        EnumWindows(delegate(IntPtr h,IntPtr _) {
            uint p;GetWindowThreadProcessId(h,out p); if(!active.Contains(p) || !IsWindowVisible(h))return true;
            var text=new StringBuilder(256);GetWindowText(h,text,256);
            if(text.ToString()!=title)return true;
            result=h;return false;
        },IntPtr.Zero);return result;
    }
    public static int CheckBoxes(IntPtr parent) {
        int n=0;
        EnumChildWindows(parent,delegate(IntPtr child,IntPtr _) {var cls=new StringBuilder(80);GetClassName(child,cls,80);
            if(cls.ToString().Contains("CheckBox") && IsWindowVisible(child))n++;return true;},IntPtr.Zero);
        return n;
    }
    public static int CheckedCount(IntPtr parent) {
        int n=0;
        EnumChildWindows(parent,delegate(IntPtr child,IntPtr _) {var cls=new StringBuilder(80);GetClassName(child,cls,80);
            if(cls.ToString().Contains("CheckBox") && IsWindowVisible(child) && SendMessage(child,0xf0,IntPtr.Zero,IntPtr.Zero)!=IntPtr.Zero)n++;
            return true;},IntPtr.Zero);
        return n;
    }
}
'@
$start=Start-Process -FilePath $setup -ArgumentList @('/SP-',('/LANG='+$Language)) -WindowStyle Hidden -PassThru
$clock=[Diagnostics.Stopwatch]::StartNew()
$hwnd=[IntPtr]::Zero
$ids=[Collections.Generic.HashSet[uint32]]::new()
[void]$ids.Add([uint32]$start.Id)
function Update-Children {
    $processes=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId
    foreach ($proc in $processes) {
        if ($ids.Contains([uint32]$proc.ParentProcessId)) {[void]$ids.Add([uint32]$proc.ProcessId)}
    }
}
while ($clock.Elapsed.TotalSeconds -lt 22 -and $hwnd -eq [IntPtr]::Zero) {
    Update-Children
    if($Removal) {
        $title=if($Language -eq 'zh'){'选择要删除的数据'}else{'Data to remove'}
        $hwnd=[SetupWindowCapture]::WithCaption([uint32[]]@($ids),$title)
        if($hwnd -eq [IntPtr]::Zero) {
            $dialog=[SetupWindowCapture]::Find([uint32[]]@($ids),'#32770')
            if($dialog -ne [IntPtr]::Zero) {
                $yes=[SetupWindowCapture]::GetDlgItem($dialog,6)
                if($yes -ne [IntPtr]::Zero){[void][SetupWindowCapture]::PostMessage($yes,0x00f5,[IntPtr]::Zero,[IntPtr]::Zero)}
            }
        }
    } else { $hwnd=[SetupWindowCapture]::Find([uint32[]]@($ids),'TWizardForm') }
    if($hwnd -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 180 }
}
if($hwnd -eq [IntPtr]::Zero) { throw 'No interactive wizard window for the launched installer.' }
try {
    if($Removal -and [SetupWindowCapture]::CheckBoxes($hwnd) -ne 3){throw 'Expected three visible independent removal choices.'}
    if($Removal -and [SetupWindowCapture]::CheckedCount($hwnd) -ne 0){throw 'A removal category was selected by default.'}
    $null=[SetupWindowCapture]::SetThreadDpiAwarenessContext([IntPtr](-4))
    Start-Sleep -Milliseconds 500
    $rect=New-Object SetupWindowCapture+Rect
    if(![SetupWindowCapture]::GetWindowRect($hwnd,[ref]$rect)){throw 'Could not measure wizard.'}
    $bmp=[Drawing.Bitmap]::new($rect.right-$rect.left,$rect.bottom-$rect.top)
    $gfx=[Drawing.Graphics]::FromImage($bmp)
    try {
        $dc=$gfx.GetHdc()
        try {if(![SetupWindowCapture]::PrintWindow($hwnd,$dc,2)){throw 'PrintWindow failed.'}} finally {$gfx.ReleaseHdc($dc)}
        [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($output))
        $bmp.Save($output,[Drawing.Imaging.ImageFormat]::Png)
        Get-Item -LiteralPath $output | Select-Object Name,Length
    } finally { $gfx.Dispose();$bmp.Dispose() }
} finally {
    # Only address windows belonging to the launched process tree.
    [void][SetupWindowCapture]::PostMessage($hwnd,0x0010,[IntPtr]::Zero,[IntPtr]::Zero)
    $close=[Diagnostics.Stopwatch]::StartNew()
    while(!$start.HasExited -and $close.Elapsed.TotalSeconds -lt 6) {
        $dialog=[SetupWindowCapture]::Find([uint32[]]@($ids),'#32770')
        if($dialog -ne [IntPtr]::Zero) {
            $yes=[SetupWindowCapture]::GetDlgItem($dialog,6)
            if($yes -ne [IntPtr]::Zero){[void][SetupWindowCapture]::PostMessage($yes,0x00f5,[IntPtr]::Zero,[IntPtr]::Zero)}
        }
        Start-Sleep -Milliseconds 150; $start.Refresh()
    }
    if(!$start.HasExited) { Write-Warning 'The launched welcome wizard needs closing.' }
}
