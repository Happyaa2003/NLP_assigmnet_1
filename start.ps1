$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path .venv\Scripts\python.exe) -or !(Test-Path frontend\node_modules\vite\bin\vite.js)) {
    throw 'Run setup.ps1 first.'
}
New-Item -ItemType Directory -Path .local -Force | Out-Null
if (Test-Path .local\processes.json) {
    try {
        $schema = Invoke-RestMethod http://127.0.0.1:8000/openapi.json -TimeoutSec 3
        if ($schema.info.title -eq 'UniCare AI' -and (Invoke-RestMethod http://127.0.0.1:5173/api/health -TimeoutSec 2).ok) {
            Write-Host 'UniCare AI is already running at http://127.0.0.1:5173'
            return
        }
    } catch {
        # Fall through to the port checks when the previous session has stopped.
    }
}
foreach ($port in 8000,5173) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Port $port already in use. If UniCare is running, open http://127.0.0.1:5173 or run stop.ps1 first."
    }
}
$api = Start-Process -FilePath "$PSScriptRoot\.venv\Scripts\python.exe" -ArgumentList '-m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers' -RedirectStandardOutput "$PSScriptRoot\.local\api-out.log" -RedirectStandardError "$PSScriptRoot\.local\api.log" -WindowStyle Hidden -PassThru
$ui = Start-Process -FilePath (Get-Command node).Source -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort' -WorkingDirectory "$PSScriptRoot\frontend" -RedirectStandardOutput "$PSScriptRoot\.local\ui-out.log" -RedirectStandardError "$PSScriptRoot\.local\ui.log" -WindowStyle Hidden -PassThru
@($api,$ui) | Select-Object Id,@{Name='Started';Expression={$_.StartTime.ToFileTimeUtc()}} | ConvertTo-Json | Set-Content -Path .local\processes.json
for ($attempt=0; $attempt -lt 45; $attempt++) {
    try {
        $null = Invoke-RestMethod http://127.0.0.1:8000/api/health -TimeoutSec 2
        $status = Invoke-RestMethod http://127.0.0.1:5173/api/health -TimeoutSec 2
        if ($status.ok) { Write-Host 'UniCare AI is running at http://127.0.0.1:5173'; exit 0 }
    } catch { Start-Sleep -Seconds 1 }
}
& "$PSScriptRoot\stop.ps1"
throw 'Startup failed. Inspect .local\api.log and .local\ui.log.'
