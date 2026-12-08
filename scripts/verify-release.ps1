# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([string]$Directory,[switch]$Public)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$meta=Get-Content -LiteralPath (Join-Path $root 'product.json') -Raw | ConvertFrom-Json
$stem='cyberloafing-'+$meta.version+'-windows-x64-setup'
$wanted=@(($stem+'.exe'),($stem+'.zip'),'SHA256SUMS.txt')
if($Public) {
    if($meta.repository -notmatch '^https://github\.com/([A-Za-z0-9][A-Za-z0-9-]*)/(cyberloafing)/?$') {throw 'Verified public repository URL is missing.'}
    $slug=$Matches[1]+'/'+$Matches[2]
    $tag='v'+$meta.version
    $release=Invoke-RestMethod -Headers @{Accept='application/vnd.github+json';'User-Agent'='cyberloafing-release-verification'} -Uri ('https://api.github.com/repos/'+$slug+'/releases/tags/'+$tag)
    if($release.draft -or $release.prerelease -or $release.tag_name -cne $tag) {throw 'The tag does not refer to a stable public release.'}
    $Directory=[IO.Directory]::CreateDirectory((Join-Path $root ('artifacts/release-audit/'+[guid]::NewGuid().ToString('N')))).FullName
    foreach($name in $wanted) {
        $asset=@($release.assets | Where-Object { $_.name -ceq $name -and $_.state -eq 'uploaded' })
        $uri='https://github.com/'+$slug+'/releases/download/'+$tag+'/'+$name
        if($asset.Count -ne 1 -or $asset[0].browser_download_url -cne $uri) {throw ('Invalid or missing public release asset '+$name)}
        Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile (Join-Path $Directory $name)
    }
} elseif(!$Directory) { $Directory=Join-Path $root 'artifacts/dist' }
$hex=@{}
foreach($line in [IO.File]::ReadAllLines((Join-Path $Directory 'SHA256SUMS.txt'))) {
    if($line -notmatch '^([a-f0-9]{64})  (.+)$' -or $Matches[2] -cnotin $wanted[0..1] -or $hex.ContainsKey($Matches[2])) {throw 'Invalid digest list.'}
    $hex.Add($Matches[2],$Matches[1])
}
if($hex.Count -ne 2) {throw 'Missing checksum.'}
foreach($name in $hex.Keys) {
    if((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $Directory $name)).Hash -ne $hex[$name]){throw ('SHA-256 mismatch for '+$name)}
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead((Join-Path $Directory $wanted[1]))
try {
    foreach($name in @($wanted[0],'START-HERE.txt','LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','ASSET_LICENSES.md','SHA256-EXE.txt')) {
        if(@($zip.Entries | Where-Object FullName -CEQ $name).Count -ne 1){throw ('Wrong number of ZIP entries for '+$name)}
    }
    $exe=$zip.GetEntry($wanted[0]).Open()
    $sha=[Security.Cryptography.SHA256]::Create()
    try {$inside=[BitConverter]::ToString($sha.ComputeHash($exe)).Replace('-','')} finally {$sha.Dispose();$exe.Dispose()}
    if($inside -ne $hex[$wanted[0]]){throw 'ZIP contains different Setup executable.'}
} finally { $zip.Dispose() }
$setup=Get-Item -LiteralPath (Join-Path $Directory $wanted[0])
if($setup.VersionInfo.FileVersion.Trim() -ne ($meta.version+'.0')){throw 'Unexpected setup file version.'}
[PSCustomObject]@{Scope=if($Public){'public release'}else{'local files'};Directory=$Directory;Version=$meta.version;ExeSHA256=$hex[$wanted[0]];ZipSHA256=$hex[$wanted[1]];ZipContainsIdenticalExe=$true}
