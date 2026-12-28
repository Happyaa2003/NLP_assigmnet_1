$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function Confirm-UniCareExit([string]$Step) {
    if ($LASTEXITCODE -ne 0) { throw "$Step failed. Check the preceding message and README troubleshooting." }
}
if (!(Get-Command node -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 22.12+ with npm from https://nodejs.org then reopen PowerShell.'
}
if (!(Get-Command ollama -ErrorAction SilentlyContinue)) {
    Write-Warning 'Install Ollama from https://ollama.com/download then launch Ollama.'
}
if (!(Test-Path .venv\Scripts\python.exe)) {
    if (Test-Path .runtime\python.exe) { & .\.runtime\python.exe -m venv .venv }
    elseif ((Get-Command py -ErrorAction SilentlyContinue) -and ((py -0p) -match '3\.12')) { py -3.12 -m venv .venv }
    elseif (Get-Command python -ErrorAction SilentlyContinue) {
        python -c "import sys; sys.exit(0 if (3,11)<=sys.version_info[:2]<=(3,13) else 1)"
        if ($LASTEXITCODE -ne 0) { throw 'Use Python 3.12. With Python Install Manager, run py install --target=.runtime 3.12' }
        python -m venv .venv
    } else { throw 'Install Python 3.12 from python.org with the Python launcher enabled.' }
    Confirm-UniCareExit 'Creating the virtual environment'
}
$python = '.\.venv\Scripts\python.exe'
& $python -m pip install --upgrade pip setuptools wheel
Confirm-UniCareExit 'Updating pip'
& $python -m pip install -r backend/requirements.txt
Confirm-UniCareExit 'Installing Python dependencies'
if (!(Test-Path .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
npm.cmd --prefix frontend ci --prefer-offline --no-audit --no-fund
Confirm-UniCareExit 'Installing frontend packages'
& $python scripts/check.py
Confirm-UniCareExit 'Checking the knowledge base'
Write-Host 'Start with powershell -NoProfile -ExecutionPolicy Bypass -File .\start.ps1'
