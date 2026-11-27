param(
    [string]$AppDir = (Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'),
    [string]$Python = '',
    [string[]]$ShortcutFolders = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))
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
    $shortcutPaths = @()
    $shell = New-Object -ComObject WScript.Shell
    foreach ($folder in $ShortcutFolders) {
        if (-not [IO.Path]::IsPathRooted($folder) -or -not (Test-Path -LiteralPath $folder -PathType Container)) {
            throw '바로 가기 폴더는 존재하는 절대 경로여야 합니다.'
        }
        $shortcutPath = Join-Path $folder 'Antigravity 한국어.lnk'
        if (Test-Path -LiteralPath $shortcutPath) {
            $previous = $shell.CreateShortcut($shortcutPath)
            if ([IO.Path]::GetFullPath($previous.TargetPath) -ine [IO.Path]::GetFullPath($executable)) {
                throw ('다른 프로그램의 바로 가기를 보존했습니다: ' + $shortcutPath)
            }
        }
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = $executable
        $shortcut.Arguments = 'launch'
        $shortcut.WorkingDirectory = $taskRoot
        $shortcut.IconLocation = (Join-Path $appPath 'Antigravity.exe') + ',0'
        $shortcut.Description = '업데이트 후 첫 실행 때 호환되는 한국어 패치를 확인하고 실행합니다. 상시 감시 없음.'
        $shortcut.Save()
        $shortcutPaths += $shortcutPath
    }
    $shortcutPaths | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $taskRoot '.auto-state\shortcuts.json') -Encoding UTF8
    Write-Output '앱 실행 시 한 번 확인하는 방식으로 설정했습니다. 상시 감시와 로그인 자동 실행은 꺼져 있습니다.'
    Write-Output '바탕 화면과 시작 메뉴의 Antigravity 한국어 바로 가기로 실행합니다.'
} finally { $OutputEncoding = $previousEncoding }
