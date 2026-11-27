$ErrorActionPreference = 'Stop'
$control = Join-Path $PSScriptRoot 'auto.ps1'
$status = (& $control status) | ConvertFrom-Json
if (-not $status.ok) { throw ($status.value.error | ConvertTo-Json -Compress) }
$inputValue = @{enabled=$false;expected_revision=$status.value.revision;dry_run=$false} | ConvertTo-Json -Compress
& $control configure $inputValue
