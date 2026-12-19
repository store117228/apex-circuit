package com.example.game

enum class TouchControlKey(val jsCode: String) {
  STEER_LEFT("ArrowLeft"),
  STEER_RIGHT("ArrowRight"),
  THROTTLE("KeyW"),
  BRAKE("KeyS"),
  HANDBRAKE("ShiftLeft"),
}

enum class PadControlId {
  STEER,
  BRAKE,
  GAS,
  HANDBRAKE,
}

data class ControlPlacement(
  val xFraction: Float,
  val yFraction: Float,
  val scale: Float = 1.0f,
)

enum class PadVisibilityMode {
  AUTO,
  ALWAYS,
  HIDDEN,
}

enum class WebScreenState {
  TITLE,
  TITLE_MAP,
  GARAGE,
  RACING,
  SPECTATOR,
  FINISH,
  MODAL,
  STUDIO;

  companion object {
    fun fromBridgeValue(value: String): WebScreenState = when (value.lowercase()) {
      "title_map" -> TITLE_MAP
      "garage" -> GARAGE
      "racing", "countdown" -> RACING
      "spectator" -> SPECTATOR
      "finish" -> FINISH
      "modal" -> MODAL
      "studio" -> STUDIO
      else -> TITLE
    }
  }
}

sealed interface LoadStatus {
  data object Loading : LoadStatus
  data object Ready : LoadStatus
  data class Error(val message: String) : LoadStatus
}

object DefaultPadPlacements {
  val defaults: Map<PadControlId, ControlPlacement> = mapOf(
    PadControlId.STEER to ControlPlacement(xFraction = 0.145f, yFraction = 0.81f, scale = 0.96f),
    PadControlId.BRAKE to ControlPlacement(xFraction = 0.775f, yFraction = 0.84f, scale = 0.96f),
    PadControlId.GAS to ControlPlacement(xFraction = 0.905f, yFraction = 0.80f, scale = 0.98f),
    PadControlId.HANDBRAKE to ControlPlacement(xFraction = 0.885f, yFraction = 0.54f, scale = 0.94f),
  )
}

data class GameUiState(
  val loadStatus: LoadStatus = LoadStatus.Loading,
  val screenState: WebScreenState = WebScreenState.TITLE,
  val padMode: PadVisibilityMode = PadVisibilityMode.AUTO,
  val padOpacity: Float = 0.76f,
  val hapticsEnabled: Boolean = true,
  val isHudEditMode: Boolean = false,
  val isPadEditMode: Boolean = false,
  val selectedPadControl: PadControlId = PadControlId.STEER,
  val placements: Map<PadControlId, ControlPlacement> = DefaultPadPlacements.defaults,
  val showSettingsDialog: Boolean = false,
  val pressedKeys: Set<TouchControlKey> = emptySet(),
  val canGoBackInWeb: Boolean = false,
) {
  val shouldShowTouchPad: Boolean
    get() {
      if (loadStatus !is LoadStatus.Ready) return false
      if (screenState == WebScreenState.STUDIO || screenState == WebScreenState.SPECTATOR) return false
      if (isPadEditMode || isHudEditMode) return true
      return when (padMode) {
        PadVisibilityMode.ALWAYS -> true
        PadVisibilityMode.HIDDEN -> false
        PadVisibilityMode.AUTO -> screenState == WebScreenState.RACING
      }
    }

  val shouldShowHiddenPadTrigger: Boolean
    get() = loadStatus is LoadStatus.Ready &&
      screenState == WebScreenState.RACING &&
      padMode == PadVisibilityMode.HIDDEN &&
      !isPadEditMode &&
      !isHudEditMode
}
