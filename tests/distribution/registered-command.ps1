# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
function Get-RegisteredUninstaller([string]$Command,[string]$ExpectedMaintenance) {
    # Inno Setup 7 RegisterUninstallInfo appends exactly /LOG when UninstallLogging is enabled.
    # Extract the executable and pass only known switches directly to Start-Process.
    $match=[regex]::Match($Command,'\A"(?<file>[^"\r\n]+)"(?: /LOG)?\z',[Text.RegularExpressions.RegexOptions]::IgnoreCase)
    $path=''
    if($match.Success -and [IO.Path]::IsPathFullyQualified($match.Groups['file'].Value)){
        $path=[IO.Path]::GetFullPath($match.Groups['file'].Value)
    }
    $expected=[IO.Path]::GetFullPath($ExpectedMaintenance).TrimEnd('\')
    $observed=if ($path){[IO.Path]::GetDirectoryName($path)}else{''}
    Write-Host ('Registered uninstall command: '+$Command)
    Write-Host ('Resolved executable: '+$path+'; expected directory: '+$expected)
    if(!$path -or $observed -ne $expected -or [IO.Path]::GetFileName($path) -notmatch '^unins[0-9]{3}\.exe$' -or !(Test-Path -LiteralPath $path -PathType Leaf)) {
        throw 'Uninstall command does not identify this installation.'
    }
    return $path
}
