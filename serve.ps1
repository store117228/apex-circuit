param(
  [int]$Port = 8765
)

$root = $PSScriptRoot
$prefix = "http://127.0.0.1:$Port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()
Write-Host "APEX CIRCUIT HTTP server listening on $prefix"
Write-Host "Root: $root"
Write-Host "Press Ctrl+C to stop."

$mimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.svg'  = 'image/svg+xml'
  '.mp3'  = 'audio/mpeg'
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = $ctx.Request.Url.LocalPath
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
    $ctx.Response.OutputStream.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
