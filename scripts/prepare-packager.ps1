# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
[CmdletBinding()] param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$toolsDir=[IO.Directory]::CreateDirectory((Join-Path $root '.tools')).FullName
function Get-VerifiedFile([string]$Url,[string]$Name,[string]$Hash,[string]$Publisher) {
    $dest=Join-Path $toolsDir $Name
    if (!(Test-Path -LiteralPath $dest)) {
        $tmp=$dest+'.'+[guid]::NewGuid().ToString('N')+'.download'
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $tmp
        if ((Get-FileHash -LiteralPath $tmp).Hash -ne $Hash) { throw "Unexpected digest for $Name." }
        [IO.File]::Move($tmp,$dest)
    }
    if ((Get-FileHash -LiteralPath $dest).Hash -ne $Hash) { throw "Digest mismatch: $Name" }
    $signature=Get-AuthenticodeSignature -LiteralPath $dest
    if ($signature.Status -ne 'Valid' -or !$signature.SignerCertificate.Subject.Contains($Publisher)) { throw "Invalid publisher signature: $Name" }
    return $dest
}
$compilerSetup=Get-VerifiedFile 'https://github.com/jrsoftware/issrc/releases/download/is-7_1_1/innosetup-7.1.1-x64.exe' 'inno-7.1.1-x64.exe' '8a5a6711c3766a6e5fb74f280ba0e3551e719ce94538d901fdbd1f8f9920b3f0' 'Pyrsys B.V.'
$inno=Join-Path $toolsDir 'inno-7.1.1'
if (!(Test-Path -LiteralPath (Join-Path $inno 'ISCC.exe'))) {
    $proc=Start-Process -WindowStyle Hidden -FilePath $compilerSetup -ArgumentList @('/PORTABLE=1','/CURRENTUSER','/VERYSILENT','/NOICONS','/NORESTART',('/DIR="'+$inno+'"')) -PassThru -Wait
    if ($proc.ExitCode -ne 0) { throw "Inno Setup bootstrap failed ($($proc.ExitCode))" }
}
$null=Get-VerifiedFile 'https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/7f8d8b9e-ec50-49d5-8c71-dd24b007cb3e/MicrosoftEdgeWebview2Setup.exe' 'webview2-evergreen.exe' '10fd2720374297d03886c70bb3ef26dcdf985d55b30ef885da05233037fa0375' 'O=Microsoft Corporation'
Write-Output "Inno Setup 7.1.1 and the signed WebView2 bootstrapper are ready."
