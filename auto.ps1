param(
    [ValidateSet('status','apply','restore','configure','batch','launch','describe','setup')]
    [string]$Action = 'status',
    [string]$InputJson = '{}'
)
$ErrorActionPreference = 'Stop'
$executable = Join-Path $PSScriptRoot 'AntigravityKoreanAuto.exe'
$start = [Diagnostics.ProcessStartInfo]::new()
$start.FileName = $executable
$start.WorkingDirectory = $PSScriptRoot
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$encoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $encoding
$start.StandardOutputEncoding = $encoding
$start.StandardErrorEncoding = $encoding
$start.Arguments = $(if ($Action -in @('setup','describe')) { $Action } else { 'invoke' })
$process = [Diagnostics.Process]::new()
$process.StartInfo = $start
try {
    $null = $process.Start()
    $stdout = $process.StandardOutput.ReadToEndAsync()
    $stderr = $process.StandardError.ReadToEndAsync()
    # Windows PowerShell 5.1/.NET Framework has no StandardInputEncoding property.
    $inputWriter = [IO.StreamWriter]::new($process.StandardInput.BaseStream, $encoding)
    if ($Action -eq 'setup') {
        $inputWriter.Write($InputJson)
    } elseif ($Action -ne 'describe') {
        $value = $InputJson | ConvertFrom-Json
        $request = @{command=$Action;input=$value} | ConvertTo-Json -Depth 30 -Compress
        $inputWriter.Write($request)
    }
    $inputWriter.Flush()
    $process.StandardInput.Close()
    if (-not $process.WaitForExit(90000)) {
        $process.Kill()
        throw '응답 시간을 초과했습니다. 같은 변경을 다시 보내기 전에 status로 결과를 조회합니다.'
    }
    $errorText = $stderr.GetAwaiter().GetResult()
    $text = $stdout.GetAwaiter().GetResult()
    if ($process.ExitCode -ne 0) { throw ('자동 패치 실행 실패: ' + $errorText) }
    if (-not $text.Trim()) { throw ('자동 패치 응답이 없습니다. ' + $errorText) }
    Write-Output $text.Trim()
} finally { $process.Dispose() }
