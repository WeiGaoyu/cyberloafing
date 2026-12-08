# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param([string]$LegacySource,[switch]$PrepareOnly,[string]$PreparedRun)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$base=[IO.Directory]::CreateDirectory((Join-Path $repo 'artifacts/legacy-compare')).FullName
if(!$LegacySource){$LegacySource=Join-Path $repo 'HoverVideo-V0.2-Windows/HoverVideo-V0.2/src'}
if(!$PreparedRun){
    $run=[IO.Directory]::CreateDirectory((Join-Path $base ('run-'+[guid]::NewGuid().ToString('N')))).FullName
    $source=[IO.Directory]::CreateDirectory((Join-Path $run 'source')).FullName
    $binary=[IO.Directory]::CreateDirectory((Join-Path $run 'binary')).FullName
    $cache=[IO.Directory]::CreateDirectory((Join-Path $base 'tools')).FullName
    $package=Join-Path $cache 'webview2.1.0.2903.40.nupkg'
    if(!(Test-Path -LiteralPath $package)){
        Invoke-WebRequest -ErrorAction Stop -UseBasicParsing -TimeoutSec 90 -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile $package
    }
    if((Get-FileHash -Algorithm SHA256 -LiteralPath $package).Hash -ne 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'){throw 'Legacy SDK digest mismatch'}
    $sdk=Join-Path $cache 'sdk-1.0.2903.40'
    if(!(Test-Path -LiteralPath (Join-Path $sdk 'lib/net462/Microsoft.Web.WebView2.Core.dll'))){
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::ExtractToDirectory($package,$sdk)
    }
    foreach($name in 'HoverVideo.cs','Settings.cs','media.js','hovervideo.ico','app.manifest','HoverVideo.exe.config'){
        Copy-Item -LiteralPath (Join-Path $LegacySource $name) -Destination $source
    }
    $oldFile=Join-Path $source 'HoverVideo.cs'
    if((Get-FileHash -Algorithm SHA256 -LiteralPath $oldFile).Hash -ne 'E835FA3413527CCEE0A55F1EDF046C795DF5D69484072FB37A4D22E0ADA5135E'){throw 'The source is not the audited V0.2 snapshot'}
    $inputText=[IO.File]::ReadAllText($oldFile)
    $dataPath='Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"HoverVideo","data")'
    $mutex='@"Local\HoverVideo_2026"'
    foreach($expected in @($dataPath,$mutex)){if($inputText.Split([string[]]@($expected),[StringSplitOptions]::None).Count -ne 2){throw 'Isolation replacement was ambiguous'}}
    [IO.File]::WriteAllText($oldFile,$inputText.Replace($dataPath,'LegacyBench.DataDir').Replace($mutex,'LegacyBench.MutexName'),[Text.UTF8Encoding]::new($true))
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'LegacyBench.cs') -Destination $source
    Copy-Item -LiteralPath (Join-Path $repo 'tests/acceptance/river.html') -Destination $run
    $lib=Join-Path $sdk 'lib/net462'
    $core=Join-Path $lib 'Microsoft.Web.WebView2.Core.dll'
    $forms=Join-Path $lib 'Microsoft.Web.WebView2.WinForms.dll'
    $loader=Join-Path $sdk 'runtimes/win-x64/native/WebView2Loader.dll'
    $native=[IO.Directory]::CreateDirectory((Join-Path $binary 'runtimes/win-x64/native')).FullName
    Copy-Item -LiteralPath $loader -Destination $native
    foreach($asset in @($loader,$core,$forms,(Join-Path $source 'media.js'),(Join-Path $source 'hovervideo.ico'))){Copy-Item -LiteralPath $asset -Destination $binary}
    Copy-Item -LiteralPath (Join-Path $source 'HoverVideo.exe.config') -Destination (Join-Path $binary 'LegacyBench.exe.config')
    $compiler=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    & $compiler /nologo /target:winexe /langversion:5 /platform:x64 /optimize+ /codepage:65001 /main:HoverVideo.LegacyBench ("/out:"+(Join-Path $binary 'LegacyBench.exe')) ("/win32manifest:"+(Join-Path $source 'app.manifest')) /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll ("/reference:"+$core) ("/reference:"+$forms) $oldFile (Join-Path $source 'Settings.cs') (Join-Path $source 'LegacyBench.cs')
    if($LASTEXITCODE){throw 'Legacy benchmark compilation failed'}
    [IO.File]::WriteAllText((Join-Path $run '.legacy-comparison'),'Original source copy; isolated data and unique mutex.')
}else{
    $run=[IO.Path]::GetFullPath($PreparedRun)
    if([IO.Path]::GetDirectoryName($run) -ne $base -or [IO.Path]::GetFileName($run) -notmatch '^run-[0-9a-f]{32}$' -or !(Test-Path -LiteralPath (Join-Path $run '.legacy-comparison'))){throw 'Expected an isolated prepared run from this workspace'}
}
Write-Output $run
if($PrepareOnly){return}
foreach($mode in 'fresh','warm'){
    $report=Join-Path $run ($mode+'.json')
    if(Test-Path -LiteralPath $report){throw 'Use a new run to keep prior evidence'}
    $process=Start-Process -WindowStyle Hidden -FilePath (Join-Path $run 'binary/LegacyBench.exe') -ArgumentList @('"'+$run+'"',$mode) -PassThru -Wait
    if(Test-Path -LiteralPath $report){Get-Content -Raw -LiteralPath $report}
    if($process.ExitCode -ne 0){throw "Legacy benchmark failed ($($process.ExitCode))"}
}
