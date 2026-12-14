# PowerShell 7.4+, Windows Desktop distribution. Run in a fresh pwsh process.
#Requires -Version 7.4
param([string]$InstallRoot = "$env:LOCALAPPDATA\Programs\DeepSeek Harness", [string]$BundlePath)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$rt = Join-Path $InstallRoot 'resources/runtime'
$dsh = Join-Path $rt 'cli/bin/dsh.cmd'
$cli = Join-Path $InstallRoot 'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js'
$homePath = Join-Path ([IO.Path]::GetTempPath()) ("omni-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $homePath | Out-Null
Write-Output "Temporary profile $homePath"
$env:DSH_HOME = $homePath
$env:DSH_PROFILE_DIR = $null
$env:DSH_PROFILE = $null
$env:OMNI_TEST = '1'
& $dsh --version
& $dsh --profile web --dump-config | Out-Null
if ($LASTEXITCODE) { throw 'Profile initialization failed' }
if (!$BundlePath) { $BundlePath = $root }
foreach ($pkg in @($BundlePath,"$root/test/probe")) {
    & $dsh plugin --profile web add $pkg --offline
    if ($LASTEXITCODE) { throw 'Local install failed' }
}
foreach ($phase in @('write','read')) {
$env:OMNI_MEMORY_PHASE = $phase
$out = "$homePath/out-$phase.txt"
$err = "$homePath/err-$phase.txt"
$proc = Start-Process -FilePath "$InstallRoot/DeepSeek Harness.exe" -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err -Environment @{ELECTRON_RUN_AS_NODE="1"} -ArgumentList @('--expose-internals', ('"'+$cli+'"'),'--profile','web','--no-open','--port','0')
try {
    for ($i=0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 500
        if ($proc.HasExited -or (Select-String 'OMNI_SMOKE_' $out,$err -Quiet)) { break }
    }
} finally {
    if (!$proc.HasExited) { $proc.Kill($true); $proc.WaitForExit() }
}
if (!(Select-String 'OMNI_SMOKE_PASS' $out -Quiet)) { throw "Probe failed. Inspect $err locally." }
Write-Output "OMNI_SMOKE_PASS $phase"
}
& $dsh plugin --profile web remove '@omnireason/probe' '@omnireason/dsh'
if ($LASTEXITCODE) { throw 'Removal failed' }
$tree = & $dsh --profile web --dump-config
if ($LASTEXITCODE -or ($tree -match 'omnireason')) { throw 'Removal verification failed' }
Write-Output 'OMNI_REMOVE_PASS'
