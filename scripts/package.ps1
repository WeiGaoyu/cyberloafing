# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()]
param(
    [string]$PublishDirectory,
    [string]$OutputDirectory,
    [string]$Compiler,
    [string]$Bootstrapper,
    [guid]$QaSession = [guid]::Empty,
    [switch]$Fixture
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$product = Get-Content -Raw -LiteralPath (Join-Path $root 'product.json') | ConvertFrom-Json
if ($product.name -cne 'cyberloafing' -or $product.version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid product metadata.' }
if ($Fixture -and $QaSession -eq [guid]::Empty) { throw 'Fixture packaging requires a QA identity.' }
if (!$PublishDirectory) { $PublishDirectory = Join-Path $root 'artifacts/publish' }
if (!$OutputDirectory) { $OutputDirectory = Join-Path $root 'artifacts/dist' }
if (!$Compiler) { $Compiler = Join-Path $root '.tools/inno-7.1.1/ISCC.exe' }
if (!$Bootstrapper) { $Bootstrapper = Join-Path $root '.tools/webview2-evergreen.exe' }
if (!(Test-Path -LiteralPath $Compiler)) { throw 'Run scripts/prepare-packager.ps1 first.' }
$bootstrapHash = '10FD2720374297D03886C70BB3EF26DCDF985D55B30EF885DA05233037FA0375'
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $Bootstrapper).Hash -ne $bootstrapHash) { throw 'Unexpected WebView2 bootstrapper digest.' }
$signature = Get-AuthenticodeSignature -LiteralPath $Bootstrapper
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(^|, )O=Microsoft Corporation(,|$)') {
    throw 'Microsoft WebView2 Authenticode signature verification failed.'
}
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
$PublishDirectory = [IO.Path]::GetFullPath($PublishDirectory)
$buildParent = [IO.Path]::GetFullPath((Join-Path $root 'artifacts/packaging'))
$bundle = Join-Path $buildParent ([guid]::NewGuid().ToString('N'))
$payload = Join-Path $bundle 'payload'
[void][IO.Directory]::CreateDirectory($payload)
[void][IO.Directory]::CreateDirectory($OutputDirectory)
$utf8 = New-Object Text.UTF8Encoding($false)
$utf8Bom = New-Object Text.UTF8Encoding($true)
function Write-Utf8([string]$Path, [string]$Value) { [IO.File]::WriteAllText($Path,$Value,$utf8) }
function Copy-LiteralTree([string]$From,[string]$To) {
    if ((Get-Item -LiteralPath $From -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected input reparse point.' }
    [void][IO.Directory]::CreateDirectory($To)
    foreach ($entry in Get-ChildItem -LiteralPath $From -Force) {
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected input reparse point.' }
        $dest = Join-Path $To $entry.Name
        if ($entry.PSIsContainer) { Copy-LiteralTree $entry.FullName $dest }
        else { [IO.File]::Copy($entry.FullName,$dest,$true) }
    }
}
$final = $false
try {
    Copy-LiteralTree $PublishDirectory $payload
    $app = Join-Path $payload 'cyberloafing.exe'
    if (!(Test-Path -LiteralPath $app -PathType Leaf)) { throw 'Missing published application.' }
    if (!$Fixture -and (Get-Item -LiteralPath $app).VersionInfo.FileVersion -ne ($product.version+'.0')) { throw 'Application file version conflicts with product.json.' }
    Copy-Item -LiteralPath (Join-Path $root 'product.json') -Destination (Join-Path $payload 'product.json') -Force
    $legal = @('LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','ASSET_LICENSES.md')
    foreach ($name in $legal) {
        $from = Join-Path $root $name
        if ((Test-Path -LiteralPath $from)) { Copy-Item -LiteralPath $from -Destination (Join-Path $payload $name) -Force }
        elseif (!$Fixture) { throw "Missing distribution file $name" }
    }
    if (Test-Path -LiteralPath (Join-Path $root 'licenses')) { Copy-LiteralTree (Join-Path $root 'licenses') (Join-Path $payload 'licenses') }
    $licenseDir = [IO.Directory]::CreateDirectory((Join-Path $payload 'licenses')).FullName
    Copy-LiteralTree (Join-Path $root 'packaging/third-party') $licenseDir
    if(!$Fixture) {
        $runtimes=(Get-Content -Raw -LiteralPath (Join-Path $payload 'cyberloafing.runtimeconfig.json') | ConvertFrom-Json).runtimeOptions.includedFrameworks
        foreach ($framework in $runtimes) {
            $licensePrefix=switch ($framework.name) {
                'Microsoft.NETCore.App' { 'NETCore' }
                'Microsoft.WindowsDesktop.App' { 'WindowsDesktop' }
                default { throw ('Review the redistribution terms for '+$framework.name) }
            }
            if (!(Test-Path -LiteralPath (Join-Path $licenseDir ($licensePrefix+'-'+$framework.version+'/LICENSE.txt')))) { throw 'Update redistribution notices for the selected runtime.' }
        }
    }
    foreach ($file in Get-ChildItem -LiteralPath $payload -Filter '*.pdb' -File -Recurse) { [IO.File]::Delete($file.FullName) }
    $installNotes = @{
        en = "cyberloafing $($product.displayVersion)  |  Wei Gaoyu

Bring a little desk fish home. Choose a folder for your Windows x64 installation. Setup includes .NET. If WebView2 is missing, Setup downloads it from Microsoft.

Reading progress and drafts stay under %LOCALAPPDATA%\cyberloafing. Upgrades keep them. When you uninstall, you can choose which data to remove. The destination page shows the disk space you need.

Web browsing and manual update checks use the network. This installer is unsigned.
"
        zh = "cyberloafing $($product.displayVersion)  |  Wei Gaoyu

给桌面领一条小鱼。选个文件夹，就可以在这台 Windows x64 电脑上追番、看书、翻漫画了。安装器自带 .NET，缺少 WebView2 时会从微软下载。

读到哪一页、刚写的草稿，都收在 %LOCALAPPDATA%\cyberloafing。升级会保留它们，卸载时可自行选择清理项目。选择目录时会显示所需空间。

逛网页和手动检查更新会联网。此安装器未签名。
"
    }
    foreach ($lang in $installNotes.Keys) {
        $info = $installNotes[$lang]+[Environment]::NewLine+$product.repository+[Environment]::NewLine
        foreach ($name in $legal) {
            $source = Join-Path $payload $name
            if (Test-Path -LiteralPath $source) { $info += [Environment]::NewLine+$name+[Environment]::NewLine+[IO.File]::ReadAllText($source)+[Environment]::NewLine }
        }
        [IO.File]::WriteAllText((Join-Path $bundle "install-$lang.txt"),$info,$utf8Bom)
    }
    $manifest = @('# cyberloafing distribution B3CCD1B4-6A73-4251-AB95-51686D47EB15')
    foreach ($file in (Get-ChildItem -LiteralPath $payload -File -Recurse | Sort-Object FullName)) {
        $manifest += (Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName).Hash.ToLowerInvariant()+'  '+$file.FullName.Substring($payload.Length+1).Replace('\','/')
    }
    Write-Utf8 (Join-Path $payload 'distribution.sha256') (($manifest -join "`r`n")+"`r`n")
    $stagedEntries=foreach ($file in Get-ChildItem -LiteralPath $payload -Recurse -File) {
        $name=$file.FullName.Substring($payload.Length+1)
        if ($name -match '[{}";]') { throw 'Unsupported characters in a published asset name.' }
        $parent=Split-Path -Parent $name
        $dest=if ($parent) { '{app}\'+$parent } else { '{app}' }
        'Source: "{tmp}\stage\'+$name+'"; DestDir: "'+$dest+'"; ExternalSize: '+$file.Length+'; Flags: external ignoreversion'
    }
    [IO.File]::WriteAllLines((Join-Path $bundle 'staged-files.iss'),[string[]]$stagedEntries,$utf8Bom)
    $helper = Join-Path $bundle 'maintenance.exe'
    $csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    $sources = @(Join-Path $root 'packaging/Maintenance.cs'; Join-Path $root 'packaging/Migration.cs'; Join-Path $root 'packaging/Shortcut.cs')
    $compileArgs = @('/nologo','/target:exe','/platform:x64','/langversion:5','/optimize+','/reference:System.Web.Extensions.dll',"/out:$helper")
    if ($QaSession -ne [guid]::Empty) { $compileArgs += '/define:QA' }
    & $csc @compileArgs @sources
    if ($LASTEXITCODE -ne 0) { throw 'Failed to compile installer helper.' }
    Copy-Item -LiteralPath $Bootstrapper -Destination (Join-Path $bundle 'MicrosoftEdgeWebview2Setup.exe')
    $defines = [ordered]@{ProductVersion=$product.version;DisplayVersion=$product.displayVersion;PublisherName=$product.author;RepoUrl=[string]$product.repository;OutDir=$OutputDirectory;BundleDir=$bundle}
    $icon = Join-Path $root 'brand/app.ico'
    if (Test-Path -LiteralPath $icon) { $defines.ProductIcon=$icon }
    $mascot=Join-Path $root 'brand/mascot.png'
    if(Test-Path -LiteralPath $mascot) {
        Add-Type -AssemblyName System.Drawing
        $image=[Drawing.Image]::FromFile($mascot)
        $art=[Drawing.Bitmap]::new(492,942)
        $graphics=[Drawing.Graphics]::FromImage($art)
        $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#172B3A'))
        $font=[Drawing.Font]::new('Segoe UI Semibold',38,[Drawing.GraphicsUnit]::Pixel)
        $format=[Drawing.StringFormat]::new()
        try {
            $graphics.Clear([Drawing.ColorTranslator]::FromHtml('#E4F6EF'))
            $graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.TextRenderingHint=[Drawing.Text.TextRenderingHint]::AntiAliasGridFit
            $scale=[Math]::Min(446.0/$image.Width,510.0/$image.Height)
            $w=[int]($image.Width*$scale); $h=[int]($image.Height*$scale)
            $graphics.DrawImage($image,[Drawing.Rectangle]::new([int]((492-$w)/2),[int](411-$h/2),$w,$h))
            $format.Alignment=[Drawing.StringAlignment]::Center
            $graphics.DrawString('cyberloafing',$font,$brush,[Drawing.RectangleF]::new(0,678,492,76),$format)
            $defines.WizardArt=Join-Path $bundle 'wizard.png'
            $defines.WizardSmall=Join-Path $root 'brand/logo-128.png'
            $art.Save($defines.WizardArt,[Drawing.Imaging.ImageFormat]::Png)
        } finally { $format.Dispose(); $font.Dispose(); $brush.Dispose(); $graphics.Dispose(); $art.Dispose(); $image.Dispose() }
    }
    if ($QaSession -ne [guid]::Empty) { $defines.QaSession=$QaSession.ToString('N') }
    $lines=foreach ($name in $defines.Keys) {
        $value=[string]$defines[$name]
        if ($value -match '["\r\n]') { throw 'Unsafe installer metadata.' }
        '#define '+$name+' "'+$value+'"'
    }
    [IO.File]::WriteAllLines((Join-Path $bundle 'generated.iss'),[string[]]$lines,$utf8Bom)
    $iss=Join-Path $bundle 'setup.iss'
    [IO.File]::WriteAllText($iss,[IO.File]::ReadAllText((Join-Path $root 'packaging/setup.iss')),$utf8Bom)
    & $Compiler '/Qp' $iss
    if ($LASTEXITCODE -ne 0) { throw 'Inno Setup compiler failed.' }
    $stem="cyberloafing-$($product.version)-windows-x64-setup"
    $exe=Join-Path $OutputDirectory ($stem+'.exe')
    $zip=Join-Path $OutputDirectory ($stem+'.zip')
    $zipRoot=[IO.Directory]::CreateDirectory((Join-Path $bundle 'zip')).FullName
    Copy-Item -LiteralPath $exe -Destination $zipRoot
    foreach ($file in (Get-ChildItem -LiteralPath $payload -File -Recurse)) {
        $relative=$file.FullName.Substring($payload.Length+1)
        if ($relative -in $legal -or $relative -match '(?i)(^|\\)(licenses?|notices?)(\\|\.|$)|(^|\\)(third[-_]?party|copying|copyright)') {
            $to=Join-Path $zipRoot $relative
            [void][IO.Directory]::CreateDirectory((Split-Path -Parent $to))
            Copy-Item -LiteralPath $file.FullName -Destination $to -Force
        }
    }
    $instructions="运行 $stem.exe，选择语言和安装目录。卸载默认保留数据。可用 PowerShell 的 Get-FileHash -Algorithm SHA256 验证安装程序。"+[Environment]::NewLine+
        "Run $stem.exe and choose your language and install folder. Uninstall keeps your data by default. Check the installer with Get-FileHash -Algorithm SHA256."+[Environment]::NewLine+
        "cyberloafing $($product.displayVersion) / Wei Gaoyu / $($product.repository)"
    Write-Utf8 (Join-Path $zipRoot 'START-HERE.txt') $instructions
    $exeLine=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()+'  '+$stem+'.exe'
    Write-Utf8 (Join-Path $zipRoot 'SHA256-EXE.txt') ($exeLine+[Environment]::NewLine)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $builtZip=Join-Path $bundle ($stem+'.zip')
    [IO.Compression.ZipFile]::CreateFromDirectory($zipRoot,$builtZip,[IO.Compression.CompressionLevel]::NoCompression,$false)
    [IO.File]::Copy($builtZip,$zip,$true)
    $zipLine=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()+'  '+$stem+'.zip'
    Write-Utf8 (Join-Path $OutputDirectory 'SHA256SUMS.txt') (($exeLine,$zipLine -join [Environment]::NewLine)+[Environment]::NewLine)
    $final=$true
    Get-Item -LiteralPath $exe,$zip | Select-Object Name,Length
} finally {
    if ($final -and (Test-Path -LiteralPath $bundle) -and
        [IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($bundle)) -eq $buildParent -and
        [IO.Path]::GetFileName($bundle) -match '^[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $bundle -Recurse -Force
    }
}
