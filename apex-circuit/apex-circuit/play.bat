@echo off
setlocal
pushd "%~dp0"

powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', 8765); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  start "APEX CIRCUIT Server" /min powershell -NoProfile -ExecutionPolicy Bypass -File ".\serve.ps1" -Port 8765
  powershell -NoProfile -Command "for ($i = 0; $i -lt 30; $i++) { try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', 8765); $c.Close(); exit 0 } catch { Start-Sleep -Milliseconds 150 } }" >nul 2>&1
)

start "" "http://127.0.0.1:8765/"
popd
endlocal
