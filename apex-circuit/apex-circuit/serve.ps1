param(
  [int]$Port = 8765,
  [int]$IdleShutdownSeconds = 0
)

$root = $PSScriptRoot
$saveDir = Join-Path $root 'save'
$saveFile = Join-Path $saveDir 'apex_save.json'
$saveTmp = Join-Path $saveDir 'apex_save.json.tmp'
$saveBak = Join-Path $saveDir 'apex_save.bak.json'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8NoBom {
  param([string]$Path, [string]$Text)
  [System.IO.File]::WriteAllText($Path, $Text, $utf8NoBom)
}

function Send-JsonResponse {
  param($Context, [int]$StatusCode, [string]$JsonText)
  $Context.Response.StatusCode = $StatusCode
  $Context.Response.ContentType = 'application/json; charset=utf-8'
  $Context.Response.Headers['Cache-Control'] = 'no-store'
  $bytes = $utf8NoBom.GetBytes($JsonText)
  $Context.Response.ContentLength64 = $bytes.Length
  $Context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
}

$prefix = "http://127.0.0.1:$Port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()
Write-Host "APEX CIRCUIT HTTP server listening on $prefix"
Write-Host "Root: $root"
Write-Host "Save: $saveFile"
Write-Host "Press Ctrl+C to stop."

$mimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.svg'  = 'image/svg+xml'
  '.mp3'  = 'audio/mpeg'
  '.wav'  = 'audio/wav'
}

$lastActivity = [DateTime]::UtcNow

try {
  while ($listener.IsListening) {
    $async = $listener.BeginGetContext($null, $null)
    while (-not $async.AsyncWaitHandle.WaitOne(1000)) {
      if ($IdleShutdownSeconds -gt 0 -and (([DateTime]::UtcNow - $lastActivity).TotalSeconds -ge $IdleShutdownSeconds)) {
        break
      }
      if (-not $listener.IsListening) { break }
    }
    if ($IdleShutdownSeconds -gt 0 -and (([DateTime]::UtcNow - $lastActivity).TotalSeconds -ge $IdleShutdownSeconds) -and -not $async.IsCompleted) {
      Write-Host "Idle timeout ($IdleShutdownSeconds s) reached. Shutting down server."
      break
    }
    if (-not $listener.IsListening) { break }

    $ctx = $listener.EndGetContext($async)
    $lastActivity = [DateTime]::UtcNow
    try {
      $method = $ctx.Request.HttpMethod.ToUpperInvariant()
      $reqPath = $ctx.Request.Url.LocalPath

      if ($reqPath -eq '/api/ping') {
        Send-JsonResponse $ctx 200 '{"ok":true,"saveSync":true}'
        continue
      }

      if ($reqPath -eq '/api/save') {
        if ($method -eq 'GET') {
          if (Test-Path -LiteralPath $saveFile -PathType Leaf) {
            $raw = [System.IO.File]::ReadAllText($saveFile, $utf8NoBom)
            if ([string]::IsNullOrWhiteSpace($raw)) {
              Send-JsonResponse $ctx 200 '{"version":1,"keys":{}}'
            } else {
              Send-JsonResponse $ctx 200 $raw
            }
          } else {
            Send-JsonResponse $ctx 200 '{"version":1,"keys":{}}'
          }
          continue
        }

        if ($method -eq 'POST') {
          if ($ctx.Request.ContentLength64 -gt 8388608) {
            Send-JsonResponse $ctx 413 '{"ok":false,"error":"Payload too large"}'
            continue
          }
          $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, $utf8NoBom)
          $bodyText = $reader.ReadToEnd()
          $reader.Close()

          if ($bodyText.Length -gt 8388608) {
            Send-JsonResponse $ctx 413 '{"ok":false,"error":"Payload too large"}'
            continue
          }

          $payload = $null
          try {
            $payload = $bodyText | ConvertFrom-Json
          } catch {
            Send-JsonResponse $ctx 400 '{"ok":false,"error":"Invalid JSON"}'
            continue
          }

          $mergedKeys = [ordered]@{}
          $op = if ($payload -and $payload.op) { [string]$payload.op } else { 'patch' }

          if ($op -ne 'replace' -and (Test-Path -LiteralPath $saveFile -PathType Leaf)) {
            try {
              $existingRaw = [System.IO.File]::ReadAllText($saveFile, $utf8NoBom)
              if (-not [string]::IsNullOrWhiteSpace($existingRaw)) {
                $existingObj = $existingRaw | ConvertFrom-Json
                if ($existingObj -and $existingObj.keys) {
                  foreach ($prop in $existingObj.keys.PSObject.Properties) {
                    $k = [string]$prop.Name
                    if ($k.StartsWith('apex_circuit_')) {
                      $mergedKeys[$k] = [string]$prop.Value
                    }
                  }
                }
              }
            } catch {
              # If primary save is unreadable, attempt backup fallback
              if (Test-Path -LiteralPath $saveBak -PathType Leaf) {
                try {
                  $bakRaw = [System.IO.File]::ReadAllText($saveBak, $utf8NoBom)
                  $bakObj = $bakRaw | ConvertFrom-Json
                  if ($bakObj -and $bakObj.keys) {
                    foreach ($prop in $bakObj.keys.PSObject.Properties) {
                      $k = [string]$prop.Name
                      if ($k.StartsWith('apex_circuit_')) {
                        $mergedKeys[$k] = [string]$prop.Value
                      }
                    }
                  }
                } catch {}
              }
            }
          }

          if ($op -eq 'replace' -and $payload.keys) {
            foreach ($prop in $payload.keys.PSObject.Properties) {
              $k = [string]$prop.Name
              if ($k.StartsWith('apex_circuit_') -and $null -ne $prop.Value) {
                $mergedKeys[$k] = [string]$prop.Value
              }
            }
          }

          if ($payload.set) {
            foreach ($prop in $payload.set.PSObject.Properties) {
              $k = [string]$prop.Name
              if ($k.StartsWith('apex_circuit_') -and $null -ne $prop.Value) {
                $mergedKeys[$k] = [string]$prop.Value
              }
            }
          }

          if ($payload.remove) {
            foreach ($rk in $payload.remove) {
              $k = [string]$rk
              if ($mergedKeys.Contains($k)) {
                $mergedKeys.Remove($k)
              }
            }
          }

          [System.IO.Directory]::CreateDirectory($saveDir) | Out-Null
          $outObj = [ordered]@{
            version   = 1
            updatedAt = [DateTime]::UtcNow.ToString('o')
            keys      = $mergedKeys
          }
          $outJson = $outObj | ConvertTo-Json -Depth 5
          Write-Utf8NoBom -Path $saveTmp -Text $outJson
          if (Test-Path -LiteralPath $saveFile -PathType Leaf) {
            [System.IO.File]::Copy($saveFile, $saveBak, $true)
          }
          [System.IO.File]::Copy($saveTmp, $saveFile, $true)
          Remove-Item -LiteralPath $saveTmp -Force -ErrorAction SilentlyContinue

          $cnt = $mergedKeys.Count
          Send-JsonResponse $ctx 200 "{`"ok`":true,`"keyCount`":$cnt}"
          continue
        }

        Send-JsonResponse $ctx 405 '{"ok":false,"error":"Method not allowed"}'
        continue
      }

      if ($reqPath -eq '/') { $reqPath = '/index.html' }
      $rel = $reqPath.TrimStart('/').Replace('/', '\')
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
      if ($fullPath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $ctx.Response.Headers['Cache-Control'] = 'no-cache'
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $ctx.Response.StatusCode = 404
      }
    } catch {
      # Ignore aborted client connections so the server stays up
    } finally {
      try { $ctx.Response.OutputStream.Close() } catch {}
    }
  }
} finally {
  try { $listener.Stop() } catch {}
  try { $listener.Close() } catch {}
}
