$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting Django backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process -FilePath "$root\backend\venv\Scripts\python.exe" -ArgumentList "manage.py", "runserver", "127.0.0.1:8000" -WorkingDirectory "$root\backend"
Write-Host "Starting React frontend on http://localhost:5173 ..." -ForegroundColor Green
Set-Location "$root\frontend"
npm run dev