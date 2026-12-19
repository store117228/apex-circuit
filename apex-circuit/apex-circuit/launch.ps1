$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
$serveScript = Join-Path $dir 'serve.ps1'
$port = 8765
$url = "http://127.0.0.1:$port/"

Clear-Host
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "          APEX CIRCUIT 실행기" -ForegroundColor White
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  1. Microsoft Edge (엣지)로 열기"
Write-Host "  2. Google Chrome (크롬)으로 열기"
Write-Host "-----------------------------------------" -ForegroundColor DarkGray
Write-Host "  ※ 선택한 브라우저와 무관하게 기록·세팅은" -ForegroundColor Gray
Write-Host "    save\apex_save.json 에 자동 공유됩니다." -ForegroundColor Gray
Write-Host ""

$choice = ''
while ($choice -ne '1' -and $choice -ne '2') {
  $choice = (Read-Host '번호를 입력하세요 (1 또는 2)').Trim()
}

function Test-ServerUp {
  try {
    $req = [System.Net.WebRequest]::Create($url + 'api/ping')
    $req.Proxy = $null
    $req.Timeout = 500
    $resp = $req.GetResponse()
    $resp.Close()
    return $true
  } catch {
    return $false
  }
}

if (-not (Test-ServerUp)) {
  Write-Host "로컬 세이브 서버를 백그라운드로 시작하는 중..." -ForegroundColor Yellow
  $argStr = "-NoProfile -ExecutionPolicy Bypass -File `"$serveScript`" -Port $port -IdleShutdownSeconds 90"
  Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -WorkingDirectory $dir -ArgumentList $argStr | Out-Null

  $ready = $false
  for ($i = 0; $i -lt 50; $i++) {
    Start-Sleep -Milliseconds 100
    if (Test-ServerUp) {
      $ready = $true
      break
    }
  }
  if (-not $ready) {
    Write-Host "로컬 서버를 시작하지 못했습니다. ($serveScript)" -ForegroundColor Red
    Read-Host 'Enter 키를 누르면 창이 닫힙니다'
    exit 1
  }
}

function Find-BrowserExe {
  param([string[]]$Candidates)
  foreach ($p in $Candidates) {
    if ($p -and (Test-Path -LiteralPath $p -PathType Leaf)) {
      return $p
    }
  }
  return $null
}

if ($choice -eq '1') {
  $edgeCandidates = @(
    "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
  )
  $exe = Find-BrowserExe $edgeCandidates
  if ($exe) {
    Start-Process -FilePath $exe -ArgumentList @($url) | Out-Null
  } else {
    Start-Process "microsoft-edge:$url" | Out-Null
  }
} else {
  $chromeCandidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
  )
  $exe = Find-BrowserExe $chromeCandidates
  if ($exe) {
    Start-Process -FilePath $exe -ArgumentList @($url) | Out-Null
  } else {
    Start-Process 'chrome.exe' -ArgumentList @($url) | Out-Null
  }
}

Start-Sleep -Milliseconds 200
exit 0
