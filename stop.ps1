$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (Test-Path .local\processes.json) {
    foreach ($entry in (Get-Content .local\processes.json -Raw | ConvertFrom-Json)) {
        $process = Get-Process -Id $entry.Id -ErrorAction SilentlyContinue
        if ($process -and ($process.StartTime.ToFileTimeUtc() -eq $entry.Started) -and $process.ProcessName -in 'node','python') {
            # The Windows venv launcher may have a child interpreter.
            Get-CimInstance Win32_Process -Filter "ParentProcessId=$($process.Id)" | Where-Object {
                $_.Name -eq 'python.exe' -and $_.CommandLine -like '*uvicorn app.main:app*'
            } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
            Stop-Process -InputObject $process -ErrorAction SilentlyContinue
        }
    }
    Remove-Item -LiteralPath .local\processes.json
}
Write-Host 'UniCare processes stopped. Ollama is managed separately.'
