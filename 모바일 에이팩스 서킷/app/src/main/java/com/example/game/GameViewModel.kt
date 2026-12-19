package com.example.game

import android.app.Application
import android.content.Context
import androidx.core.content.edit
import androidx.lifecycle.AndroidViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

class GameViewModel(application: Application) : AndroidViewModel(application) {
  private val prefs = application.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  private val _uiState = MutableStateFlow(
    GameUiState(
      padMode = loadPadMode(),
      padOpacity = prefs.getFloat(KEY_PAD_OPACITY_V2, DEFAULT_PAD_OPACITY).coerceIn(0.30f, 1.0f),
      hapticsEnabled = prefs.getBoolean(KEY_HAPTICS, true),
      graphicsQuality = loadGraphicsQuality(),
      placements = loadPlacements(),
    )
  )
  val uiState: StateFlow<GameUiState> = _uiState.asStateFlow()

  private fun loadGraphicsQuality(): GraphicsQuality {
    val saved = prefs.getString(KEY_GRAPHICS_QUALITY, GraphicsQuality.NATIVE.webPreset)
    return GraphicsQuality.fromPreset(saved)
  }

  private fun loadPadMode(): PadVisibilityMode {
    val saved = prefs.getString(KEY_PAD_MODE, PadVisibilityMode.AUTO.name)
    return PadVisibilityMode.entries.firstOrNull { it.name == saved } ?: PadVisibilityMode.AUTO
  }

  private fun loadPlacements(): Map<PadControlId, ControlPlacement> {
    return PadControlId.entries.associateWith { id ->
      val def = DefaultPadPlacements.defaults.getValue(id)
      val prefix = "ctrl_${id.name.lowercase()}"
      ControlPlacement(
        xFraction = prefs.getFloat("${prefix}_x", def.xFraction).coerceIn(0.06f, 0.94f),
        yFraction = prefs.getFloat("${prefix}_y", def.yFraction).coerceIn(0.16f, 0.92f),
        scale = prefs.getFloat("${prefix}_s", def.scale).coerceIn(MIN_CTRL_SCALE, MAX_CTRL_SCALE),
      )
    }
  }

  private fun savePlacement(id: PadControlId, placement: ControlPlacement) {
    val prefix = "ctrl_${id.name.lowercase()}"
    prefs.edit {
      putFloat("${prefix}_x", placement.xFraction)
      putFloat("${prefix}_y", placement.yFraction)
      putFloat("${prefix}_s", placement.scale)
    }
  }

  fun onLoadFinished() {
    _uiState.update { it.copy(loadStatus = LoadStatus.Ready) }
  }

  fun onLoadStarted() {
    _uiState.update {
      it.copy(
        loadStatus = LoadStatus.Loading,
        pressedKeys = emptySet(),
        isHudEditMode = false,
      )
    }
  }

  fun onLoadError(message: String) {
    _uiState.update {
      it.copy(
        loadStatus = LoadStatus.Error(message),
        pressedKeys = emptySet(),
        isPadEditMode = false,
      )
    }
  }

  fun onWebScreenChanged(screen: WebScreenState) {
    _uiState.update { state ->
      val keepKeys = screen == WebScreenState.RACING && !state.isPadEditMode && !state.isHudEditMode
      state.copy(
        screenState = screen,
        pressedKeys = if (keepKeys) state.pressedKeys else emptySet(),
      )
    }
  }

  fun onHudEditModeChanged(editing: Boolean) {
    _uiState.update { state ->
      state.copy(
        isHudEditMode = editing,
        isPadEditMode = if (editing) false else state.isPadEditMode,
        pressedKeys = if (editing) emptySet() else state.pressedKeys,
      )
    }
  }

  fun setPadEditMode(editing: Boolean) {
    _uiState.update { state ->
      state.copy(
        isPadEditMode = editing,
        showSettingsDialog = if (editing) false else state.showSettingsDialog,
        pressedKeys = emptySet(),
      )
    }
  }

  fun selectPadControl(id: PadControlId) {
    _uiState.update { it.copy(selectedPadControl = id) }
  }

  fun moveControlByFraction(id: PadControlId, dxFraction: Float, dyFraction: Float) {
    _uiState.update { state ->
      val cur = state.placements[id] ?: DefaultPadPlacements.defaults.getValue(id)
      val next = cur.copy(
        xFraction = (cur.xFraction + dxFraction).coerceIn(0.06f, 0.94f),
        yFraction = (cur.yFraction + dyFraction).coerceIn(0.16f, 0.92f),
      )
      savePlacement(id, next)
      state.copy(
        selectedPadControl = id,
        placements = state.placements + (id to next),
      )
    }
  }

  fun setControlScale(id: PadControlId, scale: Float) {
    val clamped = scale.coerceIn(MIN_CTRL_SCALE, MAX_CTRL_SCALE)
    _uiState.update { state ->
      val cur = state.placements[id] ?: DefaultPadPlacements.defaults.getValue(id)
      val next = cur.copy(scale = clamped)
      savePlacement(id, next)
      state.copy(placements = state.placements + (id to next))
    }
  }

  fun resetPadPlacements() {
    prefs.edit {
      PadControlId.entries.forEach { id ->
        val prefix = "ctrl_${id.name.lowercase()}"
        remove("${prefix}_x")
        remove("${prefix}_y")
        remove("${prefix}_s")
      }
      putFloat(KEY_PAD_OPACITY_V2, DEFAULT_PAD_OPACITY)
    }
    _uiState.update {
      it.copy(
        placements = DefaultPadPlacements.defaults,
        padOpacity = DEFAULT_PAD_OPACITY,
      )
    }
  }

  fun onCanGoBackChanged(canGoBack: Boolean) {
    _uiState.update { it.copy(canGoBackInWeb = canGoBack) }
  }

  fun setKeyPressed(key: TouchControlKey, pressed: Boolean): Boolean {
    if (_uiState.value.isPadEditMode || _uiState.value.isHudEditMode) return false
    var changed = false
    _uiState.update { state ->
      val already = key in state.pressedKeys
      if (pressed && !already) {
        changed = true
        state.copy(pressedKeys = state.pressedKeys + key)
      } else if (!pressed && already) {
        changed = true
        state.copy(pressedKeys = state.pressedKeys - key)
      } else {
        state
      }
    }
    return changed
  }

  fun setSteeringKeys(left: Boolean, right: Boolean): Pair<Boolean, Boolean> {
    if (_uiState.value.isPadEditMode || _uiState.value.isHudEditMode) return false to false
    var leftChanged = false
    var rightChanged = false
    _uiState.update { state ->
      val hasLeft = TouchControlKey.STEER_LEFT in state.pressedKeys
      val hasRight = TouchControlKey.STEER_RIGHT in state.pressedKeys
      leftChanged = left != hasLeft
      rightChanged = right != hasRight
      if (!leftChanged && !rightChanged) return@update state
      val next = state.pressedKeys.toMutableSet()
      if (left) next.add(TouchControlKey.STEER_LEFT) else next.remove(TouchControlKey.STEER_LEFT)
      if (right) next.add(TouchControlKey.STEER_RIGHT) else next.remove(TouchControlKey.STEER_RIGHT)
      state.copy(pressedKeys = next)
    }
    return leftChanged to rightChanged
  }

  fun clearAllKeys() {
    _uiState.update { it.copy(pressedKeys = emptySet()) }
  }

  fun toggleSettingsDialog(show: Boolean) {
    _uiState.update {
      it.copy(
        showSettingsDialog = show,
        pressedKeys = if (show) emptySet() else it.pressedKeys,
      )
    }
  }

  fun setPadMode(mode: PadVisibilityMode) {
    prefs.edit { putString(KEY_PAD_MODE, mode.name) }
    _uiState.update {
      it.copy(
        padMode = mode,
        pressedKeys = if (mode == PadVisibilityMode.HIDDEN) emptySet() else it.pressedKeys,
      )
    }
  }

  fun setPadOpacity(opacity: Float) {
    val clamped = opacity.coerceIn(0.30f, 1.0f)
    prefs.edit { putFloat(KEY_PAD_OPACITY_V2, clamped) }
    _uiState.update { it.copy(padOpacity = clamped) }
  }

  fun setGraphicsQuality(quality: GraphicsQuality) {
    prefs.edit { putString(KEY_GRAPHICS_QUALITY, quality.webPreset) }
    _uiState.update { it.copy(graphicsQuality = quality) }
  }

  fun onRenderStatsUpdated(width: Int, height: Int, dpr: Float, fps: Int, preset: String) {
    val parsed = GraphicsQuality.fromPreset(preset)
    _uiState.update { state ->
      state.copy(
        renderWidth = width.coerceAtLeast(0),
        renderHeight = height.coerceAtLeast(0),
        renderDpr = dpr.coerceAtLeast(0f),
        currentFps = fps.coerceAtLeast(0),
        graphicsQuality = if (preset.isNotBlank()) parsed else state.graphicsQuality,
      )
    }
  }

  fun setHapticsEnabled(enabled: Boolean) {
    prefs.edit { putBoolean(KEY_HAPTICS, enabled) }
    _uiState.update { it.copy(hapticsEnabled = enabled) }
  }

  companion object {
    const val MIN_CTRL_SCALE = 0.65f
    const val MAX_CTRL_SCALE = 1.45f
    const val DEFAULT_PAD_OPACITY = 0.90f
    private const val PREFS_NAME = "apex_circuit_controller_prefs_v2"
    private const val KEY_PAD_MODE = "pad_mode"
    private const val KEY_PAD_OPACITY_V2 = "pad_opacity_v2"
    private const val KEY_GRAPHICS_QUALITY = "graphics_quality"
    private const val KEY_HAPTICS = "haptics_enabled"
  }
}
