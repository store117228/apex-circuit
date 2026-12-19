package com.example.game

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * Serves bundled game files from assets/www/ under a virtual HTTPS origin so
 * fetch(), Web Audio MP3 decoding, and localStorage work offline without
 * enabling file:// access permissions.
 */
object GameAssetHandler {
  const val VIRTUAL_HOST = "appassets.androidplatform.net"
  const val BASE_URL = "https://$VIRTUAL_HOST/"
  const val ENTRY_URL = "${BASE_URL}index.html"
  const val STUDIO_PATH = "/engine-studio.html"

  const val REMOTE_HOST = "store117228.github.io"
  const val REMOTE_BASE_PATH = "/apex-circuit/mobile/"
  const val REMOTE_ENTRY_URL = "https://$REMOTE_HOST${REMOTE_BASE_PATH}index.html"

  private const val ASSET_ROOT = "www"

  fun isLocalAppUrl(uri: Uri?): Boolean {
    return uri != null &&
      uri.scheme.equals("https", ignoreCase = true) &&
      uri.host.equals(VIRTUAL_HOST, ignoreCase = true)
  }

  fun isRemoteAppUrl(uri: Uri?): Boolean {
    if (uri == null) return false
    val path = uri.path ?: return false
    return uri.scheme.equals("https", ignoreCase = true) &&
      uri.host.equals(REMOTE_HOST, ignoreCase = true) &&
      (path == "/apex-circuit/mobile" || path.startsWith(REMOTE_BASE_PATH))
  }

  fun isAllowedAppUrl(uri: Uri?): Boolean = isRemoteAppUrl(uri) || isLocalAppUrl(uri)

  fun intercept(context: Context, uri: Uri): WebResourceResponse? {
    if (!isLocalAppUrl(uri)) return null

    val rawPath = uri.path ?: "/"
    // Prevent directory traversal
    if (rawPath.contains("..")) {
      return notFoundResponse("application/json", """{"error":"forbidden"}""")
    }

    // Handle desktop save-sync server probes gracefully so save-sync.js switches to localStorage mode
    if (rawPath.startsWith("/api/")) {
      return notFoundResponse("application/json", """{"offline":true}""")
    }

    val normalized = if (rawPath == "/" || rawPath.isEmpty()) "index.html" else rawPath.trimStart('/')
    val assetPath = "$ASSET_ROOT/$normalized"

    return try {
      val stream = context.assets.open(assetPath)
      val mimeType = guessMimeType(normalized)
      val headers = mapOf(
        "Cache-Control" to "no-cache",
        "Access-Control-Allow-Origin" to "https://$VIRTUAL_HOST",
      )
      WebResourceResponse(mimeType, if (isTextMime(mimeType)) "UTF-8" else null, 200, "OK", headers, stream)
    } catch (_: IOException) {
      // Missing optional custom PNG overrides or favicon return clean 404 without crashing
      notFoundResponse("text/plain", "Not Found")
    }
  }

  private fun notFoundResponse(mime: String, body: String): WebResourceResponse {
    return WebResourceResponse(
      mime,
      "UTF-8",
      404,
      "Not Found",
      mapOf("Cache-Control" to "no-store"),
      ByteArrayInputStream(body.toByteArray(Charsets.UTF_8)),
    )
  }

  private fun guessMimeType(path: String): String {
    val lower = path.lowercase()
    return when {
      lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html"
      lower.endsWith(".css") -> "text/css"
      lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
      lower.endsWith(".json") -> "application/json"
      lower.endsWith(".mp3") -> "audio/mpeg"
      lower.endsWith(".wav") -> "audio/wav"
      lower.endsWith(".ogg") -> "audio/ogg"
      lower.endsWith(".png") -> "image/png"
      lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
      lower.endsWith(".webp") -> "image/webp"
      lower.endsWith(".svg") -> "image/svg+xml"
      lower.endsWith(".woff2") -> "font/woff2"
      lower.endsWith(".ttf") -> "font/ttf"
      else -> "application/octet-stream"
    }
  }

  private fun isTextMime(mime: String): Boolean {
    return mime.startsWith("text/") ||
      mime == "application/javascript" ||
      mime == "application/json" ||
      mime == "image/svg+xml"
  }
}
