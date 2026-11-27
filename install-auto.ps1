param(
    [string]$AppDir = (Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'),
    [string]$Python = ''
)
$ErrorActionPreference = 'Stop'
$taskRoot = $PSScriptRoot
$executable = Join-Path $taskRoot 'AntigravityKoreanAuto.exe'
if (-not (Test-Path -LiteralPath $executable -PathType Leaf)) {
    throw 'AntigravityKoreanAuto.exe is missing. Build auto-patch with cargo build --release --locked, then copy the executable beside this script.'
}
if (-not $Python) { $Python = (Get-Command python.exe -ErrorAction Stop).Source }
$appPath = [IO.Path]::GetFullPath($AppDir)
$pythonPath = [IO.Path]::GetFullPath($Python)
$previousEncoding = $OutputEncoding
try {
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $setup = @{app_dir=$appPath; python=$pythonPath} | ConvertTo-Json -Compress
    $result = (& (Join-Path $taskRoot 'auto.ps1') setup $setup) | ConvertFrom-Json
    if (-not $result.ok) { throw ($result.value.error | ConvertTo-Json -Compress) }
    $status = (& (Join-Path $taskRoot 'auto.ps1') status) | ConvertFrom-Json
    if (-not $status.ok) { throw ($status.value.error | ConvertTo-Json -Compress) }
    $request = @{enabled=$true;expected_revision=$status.value.revision;dry_run=$false} | ConvertTo-Json -Compress
    $enabled = (& (Join-Path $taskRoot 'auto.ps1') configure $request) | ConvertFrom-Json
    if (-not $enabled.ok) { throw ($enabled.value.error | ConvertTo-Json -Compress) }
    Write-Output '자동 재적용을 켰습니다. 앱 업데이트 후 종료하면 호환되는 패치가 다시 적용됩니다.'
} finally { $OutputEncoding = $previousEncoding }
