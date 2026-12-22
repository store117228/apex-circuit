package com.example

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.graphics.toColorInt
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.game.GameAssetHandler
import com.example.game.GameViewModel
import com.example.game.GraphicsQuality
import com.example.game.LoadStatus
import com.example.game.PadControlId
import com.example.game.TouchControlKey
import com.example.game.WebScreenState
import com.example.ui.GameSettingsDialog
import com.example.ui.GameTouchOverlay
import com.example.ui.theme.ApexCyan
import com.example.ui.theme.ApexRed
import com.example.ui.theme.CrispWhite
import com.example.ui.theme.MidnightAsphalt
import com.example.ui.theme.MutedSlate
import com.example.ui.theme.MyApplicationTheme

class MainActivity : ComponentActivity() {
  private val viewModel: GameViewModel by viewModels()
  private var activeWebView: WebView? = null
  private val nativePadWindowRects = mutableMapOf<PadControlId, Rect>()
  private var nativeTouchSlopPx: Float = 0f

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    nativeTouchSlopPx = 8f * resources.displayMetrics.density
    enableEdgeToEdge()
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    applyImmersiveSystemBars()

    setContent {
      MyApplicationTheme {
        ApexCircuitHost(
          viewModel = viewModel,
          onWebViewChanged = { activeWebView = it },
          onPadBoundsChanged = { id, rect -> nativePadWindowRects[id] = rect },
          onClearPadBounds = { nativePadWindowRects.clear() },
        )
      }
    }
  }

  override fun onDestroy() {
    activeWebView = null
    nativePadWindowRects.clear()
    super.onDestroy()
  }

  override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
    val ui = viewModel.uiState.value
    val shouldForwardSecondary =
      ev.actionMasked == MotionEvent.ACTION_POINTER_DOWN &&
        ui.shouldShowTouchPad &&
        !ui.isPadEditMode &&
        !ui.isHudEditMode &&
        ui.pressedKeys.isNotEmpty()
    val actionIdx = if (shouldForwardSecondary) ev.actionIndex else -1
    val hasValidIdx = actionIdx in 0 until ev.pointerCount
    val px = if (hasValidIdx) ev.getX(actionIdx) else 0f
    val py = if (hasValidIdx) ev.getY(actionIdx) else 0f

    val handled = super.dispatchTouchEvent(ev)

    if (shouldForwardSecondary && hasValidIdx) {
      val insidePad = nativePadWindowRects.values.any { rect ->
        px >= rect.left - nativeTouchSlopPx &&
          px <= rect.right + nativeTouchSlopPx &&
          py >= rect.top - nativeTouchSlopPx &&
          py <= rect.bottom + nativeTouchSlopPx
      }
      if (!insidePad) {
        forwardSecondaryTapToWebView(px, py)
      }
    }
    return handled
  }

  private fun forwardSecondaryTapToWebView(windowX: Float, windowY: Float) {
    val wv = activeWebView ?: return
    val w = wv.width
    val h = wv.height
    if (w <= 0 || h <= 0) return
    val loc = IntArray(2)
    wv.getLocationInWindow(loc)
    val localX = windowX - loc[0]
    val localY = windowY - loc[1]
    if (localX < 0f || localX > w.toFloat() || localY < 0f || localY > h.toFloat()) return
    val fx = (localX / w.toFloat()).coerceIn(0f, 1f)
    val fy = (localY / h.toFloat()).coerceIn(0f, 1f)
    wv.evaluateJavascript(
      "window.ApexTouchInput && typeof window.ApexTouchInput.handleOverlayTap === 'function' && window.ApexTouchInput.handleOverlayTap($fx, $fy);",
      null,
    )
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      applyImmersiveSystemBars()
    }
  }

  private fun applyImmersiveSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}

private class ApexJsBridge(
  private val onScreenChanged: (WebScreenState) -> Unit,
  private val onHudEditModeChanged: (Boolean) -> Unit,
  private val onOpenPadEditor: () -> Unit,
  private val onRenderStatsUpdated: (width: Int, height: Int, dpr: Float, fps: Int, preset: String) -> Unit,
) {
  private val mainHandler = Handler(Looper.getMainLooper())

  @JavascriptInterface
  fun onGameStateChanged(screen: String) {
    val parsed = WebScreenState.fromBridgeValue(screen)
    mainHandler.post { onScreenChanged(parsed) }
  }

  @JavascriptInterface
  fun onHudEditModeChanged(editing: Boolean) {
    mainHandler.post { onHudEditModeChanged(editing) }
  }

  @JavascriptInterface
  fun openPadEditor() {
    mainHandler.post { onOpenPadEditor() }
  }

  @JavascriptInterface
  fun onRenderStatsUpdated(width: Int, height: Int, dpr: Float, fps: Int, preset: String) {
    mainHandler.post { onRenderStatsUpdated(width, height, dpr, fps, preset) }
  }
}

@Composable
private fun ApexCircuitHost(
  viewModel: GameViewModel,
  onWebViewChanged: (WebView?) -> Unit,
  onPadBoundsChanged: (PadControlId, Rect) -> Unit,
  onClearPadBounds: () -> Unit,
) {
  val uiState by viewModel.uiState.collectAsStateWithLifecycle()
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  DisposableEffect(Unit) {
    onDispose {
      onWebViewChanged(null)
    }
  }

  fun dispatchJsKey(code: String, down: Boolean) {
    val js = "window.ApexTouchInput && window.ApexTouchInput.setKey('$code', $down);"
    webViewRef?.evaluateJavascript(js, null)
  }

  fun pressJsKeyOnce(code: String) {
    val js = "window.ApexTouchInput && window.ApexTouchInput.pressOnce('$code');"
    webViewRef?.evaluateJavascript(js, null)
  }

  fun releaseAllJsKeys() {
    viewModel.clearAllKeys()
    webViewRef?.evaluateJavascript(
      "window.ApexTouchInput && window.ApexTouchInput.releaseAll();",
      null,
    )
  }

  fun handleSetKey(key: TouchControlKey, pressed: Boolean) {
    if (viewModel.setKeyPressed(key, pressed)) {
      dispatchJsKey(key.jsCode, pressed)
    }
  }

  fun handleSetSteering(left: Boolean, right: Boolean) {
    val (leftChanged, rightChanged) = viewModel.setSteeringKeys(left, right)
    if (leftChanged) dispatchJsKey(TouchControlKey.STEER_LEFT.jsCode, left)
    if (rightChanged) dispatchJsKey(TouchControlKey.STEER_RIGHT.jsCode, right)
  }

  fun applyJsGraphicsQuality(quality: GraphicsQuality) {
    val js = "window.ApexTouchInput && window.ApexTouchInput.setGraphicsQuality('${quality.webPreset}');"
    webViewRef?.evaluateJavascript(js, null)
  }

  fun reloadGame() {
    releaseAllJsKeys()
    viewModel.onLoadStarted()
    webViewRef?.clearCache(true)
    webViewRef?.loadUrl(GameAssetHandler.REMOTE_ENTRY_URL)
  }

  DisposableEffect(lifecycleOwner, webViewRef) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          releaseAllJsKeys()
          webViewRef?.evaluateJavascript(
            "window.ApexTouchInput && window.ApexTouchInput.setAudioPaused(true);",
            null,
          )
          webViewRef?.onPause()
          webViewRef?.pauseTimers()
        }
        Lifecycle.Event.ON_RESUME -> {
          webViewRef?.resumeTimers()
          webViewRef?.onResume()
          webViewRef?.evaluateJavascript(
            "window.ApexTouchInput && window.ApexTouchInput.setAudioPaused(false);",
            null,
          )
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
    }
  }

  LaunchedEffect(uiState.isPadEditMode, webViewRef) {
    val editing = uiState.isPadEditMode
    webViewRef?.evaluateJavascript(
      "window.ApexTouchInput && typeof window.ApexTouchInput.setPadEditMode === 'function' && window.ApexTouchInput.setPadEditMode($editing);",
      null,
    )
  }

  BackHandler(enabled = true) {
    when {
      uiState.showSettingsDialog -> viewModel.toggleSettingsDialog(false)
      uiState.isPadEditMode -> viewModel.setPadEditMode(false)
      uiState.isHudEditMode -> {
        webViewRef?.evaluateJavascript(
          "window.ApexTouchInput && window.ApexTouchInput.exitHudEditMode();",
          null,
        )
      }
      uiState.screenState == WebScreenState.TITLE_MAP -> {
        webViewRef?.evaluateJavascript(
          "window.ApexTouchInput && window.ApexTouchInput.closeTitleMap();",
          null,
        )
      }
      uiState.screenState == WebScreenState.GARAGE -> {
        webViewRef?.evaluateJavascript(
          "window.ApexTouchInput && window.ApexTouchInput.returnToTitle();",
          null,
        )
      }
      uiState.screenState == WebScreenState.STUDIO && webViewRef?.canGoBack() == true -> {
        webViewRef?.goBack()
      }
      uiState.screenState == WebScreenState.RACING ||
        uiState.screenState == WebScreenState.SPECTATOR ||
        uiState.screenState == WebScreenState.MODAL ||
        uiState.screenState == WebScreenState.FINISH -> {
        releaseAllJsKeys()
        pressJsKeyOnce("Escape")
      }
      else -> {
        (context as? ComponentActivity)?.moveTaskToBack(true)
      }
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MidnightAsphalt),
  ) {
    AndroidView(
      factory = { ctx ->
        createConfiguredWebView(
          context = ctx,
          onScreenChanged = { viewModel.onWebScreenChanged(it) },
          onHudEditModeChanged = { viewModel.onHudEditModeChanged(it) },
          onOpenPadEditor = {
            releaseAllJsKeys()
            viewModel.setPadEditMode(true)
          },
          onRenderStatsUpdated = { width, height, dpr, fps, preset ->
            viewModel.onRenderStatsUpdated(width, height, dpr, fps, preset)
          },
          onLoadStarted = { viewModel.onLoadStarted() },
          onLoadFinished = { url, canGoBack ->
            viewModel.onCanGoBackChanged(canGoBack)
            if (url?.contains(GameAssetHandler.STUDIO_PATH) == true) {
              viewModel.onWebScreenChanged(WebScreenState.STUDIO)
            }
            applyJsGraphicsQuality(viewModel.uiState.value.graphicsQuality)
            viewModel.onLoadFinished()
          },
          onLoadError = { msg -> viewModel.onLoadError(msg) },
        ).also { wv ->
          webViewRef = wv
          onWebViewChanged(wv)
          wv.loadUrl(GameAssetHandler.REMOTE_ENTRY_URL)
        }
      },
      modifier = Modifier
        .fillMaxSize()
        .testTag("game_webview"),
    )

    GameTouchOverlay(
      uiState = uiState,
      onSetKey = ::handleSetKey,
      onSetSteering = ::handleSetSteering,
      onSelectControl = { viewModel.selectPadControl(it) },
      onMoveControl = { id, dx, dy -> viewModel.moveControlByFraction(id, dx, dy) },
      onScaleControl = { id, scale -> viewModel.setControlScale(id, scale) },
      onOpacityChange = { viewModel.setPadOpacity(it) },
      onResetPlacements = { viewModel.resetPadPlacements() },
      onFinishEditMode = { viewModel.setPadEditMode(false) },
      onOpenSettings = { viewModel.toggleSettingsDialog(true) },
      onReleaseAll = ::releaseAllJsKeys,
      onPadBoundsChanged = onPadBoundsChanged,
      onClearPadBounds = onClearPadBounds,
    )

    AnimatedVisibility(
      visible = uiState.loadStatus is LoadStatus.Loading,
      enter = fadeIn(),
      exit = fadeOut(),
      modifier = Modifier.fillMaxSize(),
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(MidnightAsphalt),
        contentAlignment = Alignment.Center,
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
          Text(
            text = stringResource(R.string.loading_title),
            color = CrispWhite,
            style = MaterialTheme.typography.headlineMedium.copy(
              fontWeight = FontWeight.Black,
              letterSpacing = 3.sp,
            ),
          )
          CircularProgressIndicator(
            color = ApexCyan,
            strokeWidth = 3.dp,
            modifier = Modifier.size(36.dp),
          )
          Text(
            text = stringResource(R.string.loading_subtitle),
            color = MutedSlate,
            style = MaterialTheme.typography.bodyMedium,
          )
        }
      }
    }

    val err = uiState.loadStatus as? LoadStatus.Error
    if (err != null) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(MidnightAsphalt)
          .padding(32.dp),
        contentAlignment = Alignment.Center,
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Text(
            text = stringResource(R.string.error_title),
            color = ApexRed,
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
          )
          Text(
            text = err.message,
            color = MutedSlate,
            style = MaterialTheme.typography.bodyMedium,
          )
          Spacer(modifier = Modifier.height(6.dp))
          Button(
            onClick = ::reloadGame,
            colors = ButtonDefaults.buttonColors(
              containerColor = ApexCyan,
              contentColor = MidnightAsphalt,
            ),
            modifier = Modifier.testTag("error_retry_button"),
          ) {
            Text(text = stringResource(R.string.error_retry), fontWeight = FontWeight.Bold)
          }
        }
      }
    }

    if (uiState.showSettingsDialog) {
      GameSettingsDialog(
        uiState = uiState,
        onSelectGraphicsQuality = { quality ->
          viewModel.setGraphicsQuality(quality)
          applyJsGraphicsQuality(quality)
        },
        onSelectMode = { viewModel.setPadMode(it) },
        onOpacityChange = { viewModel.setPadOpacity(it) },
        onHapticsChange = { viewModel.setHapticsEnabled(it) },
        onStartPadLayoutEdit = {
          releaseAllJsKeys()
          viewModel.setPadEditMode(true)
        },
        onResetPadLayout = { viewModel.resetPadPlacements() },
        onOpenGameMenu = {
          releaseAllJsKeys()
          pressJsKeyOnce("Escape")
        },
        onReloadGame = ::reloadGame,
        onDismiss = { viewModel.toggleSettingsDialog(false) },
      )
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
private fun createConfiguredWebView(
  context: android.content.Context,
  onScreenChanged: (WebScreenState) -> Unit,
  onHudEditModeChanged: (Boolean) -> Unit,
  onOpenPadEditor: () -> Unit,
  onRenderStatsUpdated: (width: Int, height: Int, dpr: Float, fps: Int, preset: String) -> Unit,
  onLoadStarted: () -> Unit,
  onLoadFinished: (url: String?, canGoBack: Boolean) -> Unit,
  onLoadError: (String) -> Unit,
): WebView {
  return WebView(context).apply {
    setBackgroundColor("#0B0F1A".toColorInt())
    setLayerType(View.LAYER_TYPE_HARDWARE, null)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
    }
    isHorizontalScrollBarEnabled = false
    isVerticalScrollBarEnabled = false
    overScrollMode = View.OVER_SCROLL_NEVER

    settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      databaseEnabled = true
      mediaPlaybackRequiresUserGesture = false
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
      cacheMode = WebSettings.LOAD_DEFAULT
      allowFileAccess = false
      allowContentAccess = false
      @Suppress("DEPRECATION")
      allowFileAccessFromFileURLs = false
      @Suppress("DEPRECATION")
      allowUniversalAccessFromFileURLs = false
    }

    addJavascriptInterface(
      ApexJsBridge(onScreenChanged, onHudEditModeChanged, onOpenPadEditor, onRenderStatsUpdated),
      "ApexAndroidBridge",
    )

    webChromeClient = WebChromeClient()
    webViewClient = object : WebViewClient() {
      private var pendingLocalFallback = false

      private fun fallbackToLocalIfRemote(view: WebView?, failedUri: Uri?): Boolean {
        if (!GameAssetHandler.isRemoteAppUrl(failedUri) || pendingLocalFallback) return false
        pendingLocalFallback = true
        view?.stopLoading()
        view?.loadUrl(GameAssetHandler.ENTRY_URL)
        return true
      }

      override fun shouldInterceptRequest(
        view: WebView?,
        request: WebResourceRequest?,
      ): WebResourceResponse? {
        val uri: Uri = request?.url ?: return null
        return GameAssetHandler.intercept(context, uri)
      }

      override fun shouldOverrideUrlLoading(
        view: WebView?,
        request: WebResourceRequest?,
      ): Boolean {
        val uri = request?.url ?: return true
        return !GameAssetHandler.isAllowedAppUrl(uri)
      }

      override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
        super.onPageStarted(view, url, favicon)
        if (url == GameAssetHandler.ENTRY_URL || url?.startsWith(GameAssetHandler.BASE_URL) == true) {
          pendingLocalFallback = false
        }
        onLoadStarted()
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        if (pendingLocalFallback && url != null && GameAssetHandler.isRemoteAppUrl(Uri.parse(url))) {
          return
        }
        onLoadFinished(url, view?.canGoBack() == true)
      }

      override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?,
      ) {
        if (request?.isForMainFrame == true) {
          if (fallbackToLocalIfRemote(view, request.url)) return
          onLoadError(error?.description?.toString() ?: "Unknown WebView error")
        }
      }

      override fun onReceivedHttpError(
        view: WebView?,
        request: WebResourceRequest?,
        errorResponse: WebResourceResponse?,
      ) {
        val statusCode = errorResponse?.statusCode ?: return
        if (request?.isForMainFrame == true && statusCode >= 400) {
          if (fallbackToLocalIfRemote(view, request.url)) return
          onLoadError("HTTP $statusCode 오류가 발생했습니다.")
        }
      }

      override fun onRenderProcessGone(
        view: WebView?,
        detail: RenderProcessGoneDetail?,
      ): Boolean {
        onLoadError("그래픽 엔진이 중단되었습니다. 다시 시도해 주세요.")
        return true
      }
    }
  }
}
