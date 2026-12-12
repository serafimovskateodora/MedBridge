Set-Location "$PSScriptRoot/backend"
if (!$env:VEZILKA_KEY) {
  $key=Read-Host 'LiteLLM key (Enter for local demo)' -AsSecureString
  $env:VEZILKA_KEY=[Net.NetworkCredential]::new('', $key).Password
}
$env:OPENBLAS_NUM_THREADS='1'
python -m uvicorn app.main:app --host 127.0.0.1 --port 8051
