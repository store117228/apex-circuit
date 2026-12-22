package com.example.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Gamepad
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.changedToDown
import kotlin.math.max
import kotlin.math.min
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.game.ControlPlacement
import com.example.game.DefaultPadPlacements
import com.example.game.GameUiState
import com.example.game.GameViewModel
import com.example.game.PadControlId
import com.example.game.TouchControlKey
import com.example.ui.theme.ApexCyan
import com.example.ui.theme.ApexRed
import com.example.ui.theme.CockpitSurface
import com.example.ui.theme.CrispWhite
import com.example.ui.theme.DriftAmber
import com.example.ui.theme.MidnightAsphalt
import com.example.ui.theme.MutedSlate
import com.example.ui.theme.OuterRimDark
import com.example.ui.theme.PedalBackdropBottom
import com.example.ui.theme.PedalBackdropTop
import com.example.ui.theme.ThrottleGreen
import kotlin.math.roundToInt

private enum class PedalIconType {
  GAS,
  BRAKE,
  HANDBRAKE,
}

@Composable
fun GameTouchOverlay(
  uiState: GameUiState,
  onSetKey: (TouchControlKey, Boolean) -> Unit,
  onSetSteering: (left: Boolean, right: Boolean) -> Unit,
  onSelectControl: (PadControlId) -> Unit,
  onMoveControl: (PadControlId, Float, Float) -> Unit,
  onScaleControl: (PadControlId, Float) -> Unit,
  onOpacityChange: (Float) -> Unit,
  onResetPlacements: () -> Unit,
  onFinishEditMode: () -> Unit,
  onOpenSettings: () -> Unit,
  onReleaseAll: () -> Unit,
  onPadBoundsChanged: (PadControlId, Rect) -> Unit = { _, _ -> },
  onClearPadBounds: () -> Unit = {},
  modifier: Modifier = Modifier,
) {
  val currentHaptics by rememberUpdatedState(uiState.hapticsEnabled)
  val haptic = LocalHapticFeedback.current

  DisposableEffect(uiState.shouldShowTouchPad, uiState.isPadEditMode) {
    onDispose {
      if (!uiState.shouldShowTouchPad || uiState.isPadEditMode) {
        onReleaseAll()
      }
    }
  }

  Box(
    modifier = modifier
      .fillMaxSize()
      .windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.displayCutout)),
  ) {
    // Only show tiny edge button when user explicitly chose HIDDEN pad mode during racing
    if (uiState.shouldShowHiddenPadTrigger) {
      Surface(
        onClick = onOpenSettings,
        shape = CircleShape,
        color = CockpitSurface.copy(alpha = 0.76f),
        border = BorderStroke(1.dp, ApexCyan.copy(alpha = 0.55f)),
        modifier = Modifier
          .align(Alignment.BottomEnd)
          .padding(12.dp)
          .size(48.dp)
          .testTag("controller_settings_fab"),
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(
            imageVector = Icons.Filled.Gamepad,
            contentDescription = stringResource(R.string.cd_toggle_pad),
            tint = ApexCyan,
            modifier = Modifier.size(22.dp),
          )
        }
      }
    }

    AnimatedVisibility(
      visible = uiState.shouldShowTouchPad,
      enter = fadeIn(),
      exit = fadeOut(),
      modifier = Modifier.fillMaxSize(),
    ) {
      BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        DisposableEffect(Unit) {
          onDispose {
            onClearPadBounds()
          }
        }
        val density = LocalDensity.current
        val containerWidthPx = with(density) { maxWidth.toPx().coerceAtLeast(1f) }
        val containerHeightPx = with(density) { maxHeight.toPx().coerceAtLeast(1f) }
        val isEditing = uiState.isPadEditMode
        val isHudGhost = uiState.isHudEditMode && !isEditing
        val padInteractive = !isEditing && !isHudGhost
        val padAlpha = when {
          isEditing -> 0.96f
          isHudGhost -> 0.26f
          else -> uiState.padOpacity
        }

        // Subtle alignment grid backdrop when editing button layout
        if (isEditing) {
          Box(
            modifier = Modifier
              .fillMaxSize()
              .background(MidnightAsphalt.copy(alpha = 0.56f))
              .pointerInput(Unit) {
                detectTapGestures { /* absorb stray taps so game canvas isn't accidentally tapped */ }
              },
          ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
              val gridColor = ApexCyan.copy(alpha = 0.14f)
              val cols = 12
              val rows = 6
              for (i in 1 until cols) {
                val x = size.width * i / cols
                drawLine(gridColor, Offset(x, 0f), Offset(x, size.height), strokeWidth = 1f)
              }
              for (j in 1 until rows) {
                val y = size.height * j / rows
                drawLine(gridColor, Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
              }
            }
          }
        }

        // 1. STEERING PAD (Left / Right)
        val steerPlacement = uiState.placements[PadControlId.STEER] ?: DefaultPadPlacements.defaults.getValue(PadControlId.STEER)
        val steerBtnDp = (78f * steerPlacement.scale).dp
        val steerGapDp = (10f * steerPlacement.scale).dp
        val steerTotalWidthPx = with(density) { (steerBtnDp * 2 + steerGapDp).toPx() }
        val steerTotalHeightPx = with(density) { steerBtnDp.toPx() }

        PositionedPadSlot(
          id = PadControlId.STEER,
          placement = steerPlacement,
          widthPx = steerTotalWidthPx,
          heightPx = steerTotalHeightPx,
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.STEER,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
          onBoundsChanged = onPadBoundsChanged,
        ) {
          SteeringPadGroup(
            leftPressed = !isEditing && TouchControlKey.STEER_LEFT in uiState.pressedKeys,
            rightPressed = !isEditing && TouchControlKey.STEER_RIGHT in uiState.pressedKeys,
            buttonSize = steerBtnDp,
            gap = steerGapDp,
            interactive = padInteractive,
            onSteeringChanged = { left, right ->
              val prevLeft = TouchControlKey.STEER_LEFT in uiState.pressedKeys
              val prevRight = TouchControlKey.STEER_RIGHT in uiState.pressedKeys
              if (currentHaptics && ((left && !prevLeft) || (right && !prevRight))) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
              }
              onSetSteering(left, right)
            },
          )
        }

        // 2. BRAKE PEDAL
        val brakePlacement = uiState.placements[PadControlId.BRAKE] ?: DefaultPadPlacements.defaults.getValue(PadControlId.BRAKE)
        val brakeW = (76f * brakePlacement.scale).dp
        val brakeH = (86f * brakePlacement.scale).dp
        val brakeWPx = with(density) { brakeW.toPx() }
        val brakeHPx = with(density) { brakeH.toPx() }
        val brakeRect = computeSlotRect(brakePlacement, brakeWPx, brakeHPx, containerWidthPx, containerHeightPx)
        PositionedPadSlot(
          id = PadControlId.BRAKE,
          placement = brakePlacement,
          widthPx = brakeWPx,
          heightPx = brakeHPx,
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.BRAKE,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
          onBoundsChanged = onPadBoundsChanged,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_brake),
            subLabel = stringResource(R.string.label_brake_sub),
            accentColor = ApexRed,
            iconType = PedalIconType.BRAKE,
            pressed = !isEditing && TouchControlKey.BRAKE in uiState.pressedKeys,
            width = brakeW,
            height = brakeH,
            interactive = false,
            contentDesc = stringResource(R.string.cd_brake),
            testTag = "btn_brake",
            onPressedChange = {},
          )
        }

        // 3. GAS PEDAL
        val gasPlacement = uiState.placements[PadControlId.GAS] ?: DefaultPadPlacements.defaults.getValue(PadControlId.GAS)
        val gasW = (84f * gasPlacement.scale).dp
        val gasH = (108f * gasPlacement.scale).dp
        val gasWPx = with(density) { gasW.toPx() }
        val gasHPx = with(density) { gasH.toPx() }
        val gasRect = computeSlotRect(gasPlacement, gasWPx, gasHPx, containerWidthPx, containerHeightPx)
        PositionedPadSlot(
          id = PadControlId.GAS,
          placement = gasPlacement,
          widthPx = gasWPx,
          heightPx = gasHPx,
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.GAS,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
          onBoundsChanged = onPadBoundsChanged,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_gas),
            subLabel = stringResource(R.string.label_gas_sub),
            accentColor = ThrottleGreen,
            iconType = PedalIconType.GAS,
            pressed = !isEditing && TouchControlKey.THROTTLE in uiState.pressedKeys,
            width = gasW,
            height = gasH,
            interactive = false,
            contentDesc = stringResource(R.string.cd_throttle),
            testTag = "btn_throttle",
            onPressedChange = {},
          )
        }

        // 4. HANDBRAKE / DRIFT BUTTON
        val hbPlacement = uiState.placements[PadControlId.HANDBRAKE] ?: DefaultPadPlacements.defaults.getValue(PadControlId.HANDBRAKE)
        val hbW = (108f * hbPlacement.scale).dp
        val hbH = (58f * hbPlacement.scale).dp
        val hbWPx = with(density) { hbW.toPx() }
        val hbHPx = with(density) { hbH.toPx() }
        val hbRect = computeSlotRect(hbPlacement, hbWPx, hbHPx, containerWidthPx, containerHeightPx)
        PositionedPadSlot(
          id = PadControlId.HANDBRAKE,
          placement = hbPlacement,
          widthPx = hbWPx,
          heightPx = hbHPx,
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.HANDBRAKE,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
          onBoundsChanged = onPadBoundsChanged,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_drift),
            subLabel = stringResource(R.string.label_drift_sub),
            accentColor = DriftAmber,
            iconType = PedalIconType.HANDBRAKE,
            pressed = !isEditing && TouchControlKey.HANDBRAKE in uiState.pressedKeys,
            width = hbW,
            height = hbH,
            interactive = false,
            contentDesc = stringResource(R.string.cd_handbrake),
            testTag = "btn_handbrake",
            onPressedChange = {},
          )
        }

        // Unified multi-touch & slide layer for Gas / Brake / Handbrake
        if (padInteractive) {
          PedalSlideTouchLayer(
            brakeRect = brakeRect,
            gasRect = gasRect,
            hbRect = hbRect,
            containerWidthPx = containerWidthPx,
            containerHeightPx = containerHeightPx,
            hapticsEnabled = currentHaptics,
            onSetKey = onSetKey,
          )
        }

        // Floating Top-Center Inspector Bar while editing touch buttons
        if (isEditing) {
          val selectedId = uiState.selectedPadControl
          val selectedPlacement = uiState.placements[selectedId] ?: DefaultPadPlacements.defaults.getValue(selectedId)
          PadEditorToolbar(
            selectedControl = selectedId,
            selectedScale = selectedPlacement.scale,
            opacity = uiState.padOpacity,
            onScaleChange = { onScaleControl(selectedId, it) },
            onOpacityChange = onOpacityChange,
            onReset = onResetPlacements,
            onOpenMoreSettings = onOpenSettings,
            onDone = onFinishEditMode,
            modifier = Modifier
              .align(Alignment.TopCenter)
              .padding(top = 8.dp, start = 16.dp, end = 16.dp),
          )
        }
      }
    }
  }
}

@Composable
private fun PositionedPadSlot(
  id: PadControlId,
  placement: ControlPlacement,
  widthPx: Float,
  heightPx: Float,
  containerWidthPx: Float,
  containerHeightPx: Float,
  isEditing: Boolean,
  isSelected: Boolean,
  alpha: Float,
  onSelect: (PadControlId) -> Unit,
  onDragFraction: (PadControlId, Float, Float) -> Unit,
  onBoundsChanged: (PadControlId, Rect) -> Unit = { _, _ -> },
  content: @Composable () -> Unit,
) {
  val curWidthPx by rememberUpdatedState(containerWidthPx)
  val curHeightPx by rememberUpdatedState(containerHeightPx)
  val curOnSelect by rememberUpdatedState(onSelect)
  val curOnDrag by rememberUpdatedState(onDragFraction)
  val curOnBoundsChanged by rememberUpdatedState(onBoundsChanged)

  val leftPx = (placement.xFraction * containerWidthPx - widthPx / 2f)
    .coerceIn(4f, (containerWidthPx - widthPx - 4f).coerceAtLeast(4f))
  val topPx = (placement.yFraction * containerHeightPx - heightPx / 2f)
    .coerceIn(4f, (containerHeightPx - heightPx - 4f).coerceAtLeast(4f))

  val editModifier = if (isEditing) {
    Modifier
      .pointerInput(id) {
        detectTapGestures { curOnSelect(id) }
      }
      .pointerInput(id) {
        detectDragGestures(
          onDragStart = { curOnSelect(id) },
          onDrag = { change, dragAmount ->
            change.consume()
            curOnDrag(id, dragAmount.x / curWidthPx, dragAmount.y / curHeightPx)
          },
        )
      }
      .border(
        width = if (isSelected) 2.5.dp else 1.2.dp,
        color = if (isSelected) ApexCyan else CrispWhite.copy(alpha = 0.55f),
        shape = RoundedCornerShape(24.dp),
      )
      .padding(3.dp)
  } else {
    Modifier
  }

  Box(
    modifier = Modifier
      .offset { IntOffset(leftPx.roundToInt(), topPx.roundToInt()) }
      .onGloballyPositioned { coords ->
        curOnBoundsChanged(id, coords.boundsInWindow())
      }
      .alpha(alpha)
      .then(editModifier),
  ) {
    content()
  }
}

@Composable
private fun PadEditorToolbar(
  selectedControl: PadControlId,
  selectedScale: Float,
  opacity: Float,
  onScaleChange: (Float) -> Unit,
  onOpacityChange: (Float) -> Unit,
  onReset: () -> Unit,
  onOpenMoreSettings: () -> Unit,
  onDone: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val selectedNameRes = when (selectedControl) {
    PadControlId.STEER -> R.string.pad_name_steer
    PadControlId.GAS -> R.string.pad_name_gas
    PadControlId.BRAKE -> R.string.pad_name_brake
    PadControlId.HANDBRAKE -> R.string.pad_name_handbrake
  }

  Surface(
    shape = RoundedCornerShape(18.dp),
    color = CockpitSurface.copy(alpha = 0.94f),
    border = BorderStroke(1.5.dp, ApexCyan.copy(alpha = 0.65f)),
    tonalElevation = 8.dp,
    modifier = modifier
      .widthIn(max = 500.dp)
      .fillMaxWidth()
      .testTag("pad_editor_toolbar"),
  ) {
    Column(
      modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Surface(
            shape = RoundedCornerShape(99.dp),
            color = ApexCyan.copy(alpha = 0.22f),
            border = BorderStroke(1.dp, ApexCyan.copy(alpha = 0.55f)),
          ) {
            Text(
              text = stringResource(R.string.pad_editor_title),
              color = ApexCyan,
              style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.ExtraBold),
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
            )
          }
          Text(
            text = stringResource(selectedNameRes),
            color = CrispWhite,
            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
          )
        }
        Text(
          text = stringResource(R.string.pad_editor_hint),
          color = MutedSlate,
          style = MaterialTheme.typography.labelSmall,
        )
      }

      // Per-button size row
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        Text(
          text = "${stringResource(R.string.pad_editor_size)} ${(selectedScale * 100).roundToInt()}%",
          color = CrispWhite,
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
          modifier = Modifier.width(74.dp),
        )
        IconButton(
          onClick = { onScaleChange(selectedScale - 0.06f) },
          modifier = Modifier.testTag("pad_scale_minus"),
        ) {
          Icon(
            imageVector = Icons.Filled.Remove,
            contentDescription = stringResource(R.string.cd_scale_decrease),
            tint = CrispWhite,
            modifier = Modifier.size(18.dp),
          )
        }
        Slider(
          value = selectedScale,
          onValueChange = onScaleChange,
          valueRange = GameViewModel.MIN_CTRL_SCALE..GameViewModel.MAX_CTRL_SCALE,
          colors = SliderDefaults.colors(thumbColor = ApexCyan, activeTrackColor = ApexCyan),
          modifier = Modifier
            .weight(1f)
            .testTag("pad_editor_scale_slider"),
        )
        IconButton(
          onClick = { onScaleChange(selectedScale + 0.06f) },
          modifier = Modifier.testTag("pad_scale_plus"),
        ) {
          Icon(
            imageVector = Icons.Filled.Add,
            contentDescription = stringResource(R.string.cd_scale_increase),
            tint = CrispWhite,
            modifier = Modifier.size(18.dp),
          )
        }
      }

      // Opacity row + action buttons
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Text(
          text = "${stringResource(R.string.pad_editor_opacity)} ${(opacity * 100).roundToInt()}%",
          color = MutedSlate,
          style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
          modifier = Modifier.width(74.dp),
        )
        Slider(
          value = opacity,
          onValueChange = onOpacityChange,
          valueRange = 0.30f..1.0f,
          colors = SliderDefaults.colors(thumbColor = ApexCyan, activeTrackColor = ApexCyan),
          modifier = Modifier
            .weight(1f)
            .testTag("pad_editor_opacity_slider"),
        )
        OutlinedButton(
          onClick = onReset,
          modifier = Modifier.testTag("pad_editor_reset_btn"),
        ) {
          Text(text = stringResource(R.string.pad_editor_reset), maxLines = 1)
        }
        OutlinedButton(
          onClick = onOpenMoreSettings,
          modifier = Modifier.testTag("pad_editor_settings_btn"),
        ) {
          Text(text = stringResource(R.string.pad_editor_more), maxLines = 1)
        }
        Button(
          onClick = onDone,
          colors = ButtonDefaults.buttonColors(
            containerColor = ApexCyan,
            contentColor = MidnightAsphalt,
          ),
          modifier = Modifier.testTag("pad_editor_done_btn"),
        ) {
          Text(
            text = stringResource(R.string.pad_editor_done),
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1,
          )
        }
      }
    }
  }
}

@Composable
private fun SteeringPadGroup(
  leftPressed: Boolean,
  rightPressed: Boolean,
  buttonSize: Dp,
  gap: Dp,
  interactive: Boolean,
  onSteeringChanged: (left: Boolean, right: Boolean) -> Unit,
  modifier: Modifier = Modifier,
) {
  val currentCallback by rememberUpdatedState(onSteeringChanged)
  var boxSize = IntSize.Zero

  val leftScale by animateFloatAsState(
    targetValue = if (leftPressed) 0.93f else 1f,
    animationSpec = spring(stiffness = 650f),
    label = "leftSteerScale",
  )
  val rightScale by animateFloatAsState(
    targetValue = if (rightPressed) 0.93f else 1f,
    animationSpec = spring(stiffness = 650f),
    label = "rightSteerScale",
  )

  val leftCd = stringResource(R.string.cd_steer_left)
  val rightCd = stringResource(R.string.cd_steer_right)

  val inputModifier = if (interactive) {
    Modifier.pointerInput(Unit) {
      awaitPointerEventScope {
        while (true) {
          val event = awaitPointerEvent(PointerEventPass.Main)
          var wantLeft = false
          var wantRight = false
          val halfW = boxSize.width / 2f
          for (change in event.changes) {
            if (change.pressed) {
              if (change.position.x < halfW) wantLeft = true else wantRight = true
              change.consume()
            }
          }
          currentCallback(wantLeft, wantRight)
        }
      }
    }
  } else {
    Modifier
  }

  Row(
    modifier = modifier
      .onSizeChanged { boxSize = it }
      .then(inputModifier)
      .testTag("steering_pad_group"),
    horizontalArrangement = Arrangement.spacedBy(gap),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    SteeringVisualButton(
      isLeft = true,
      pressed = leftPressed,
      size = buttonSize,
      scale = leftScale,
      contentDesc = leftCd,
      testTag = "btn_steer_left",
    )
    SteeringVisualButton(
      isLeft = false,
      pressed = rightPressed,
      size = buttonSize,
      scale = rightScale,
      contentDesc = rightCd,
      testTag = "btn_steer_right",
    )
  }
}

@Composable
private fun SteeringVisualButton(
  isLeft: Boolean,
  pressed: Boolean,
  size: Dp,
  scale: Float,
  contentDesc: String,
  testTag: String,
) {
  val outerShape = RoundedCornerShape(24.dp)
  val innerShape = RoundedCornerShape(20.dp)
  val bgBrush = if (pressed) {
    Brush.verticalGradient(
      listOf(ApexCyan.copy(alpha = 0.82f), ApexCyan.copy(alpha = 0.42f))
    )
  } else {
    Brush.verticalGradient(
      listOf(PedalBackdropTop.copy(alpha = 0.94f), PedalBackdropBottom.copy(alpha = 0.94f))
    )
  }
  val borderColor = if (pressed) CrispWhite else ApexCyan.copy(alpha = 0.88f)
  val borderWidth = if (pressed) 3.2.dp else 2.2.dp

  // Outer high-contrast dark casing prevents blending into bright daytime asphalt/sky
  Box(
    modifier = Modifier
      .scale(scale)
      .size(size)
      .clip(outerShape)
      .background(OuterRimDark.copy(alpha = 0.94f))
      .padding(2.5.dp)
      .clip(innerShape)
      .background(bgBrush)
      .border(width = borderWidth, color = borderColor, shape = innerShape)
      .semantics {
        this.role = Role.Button
        this.contentDescription = contentDesc
      }
      .testTag(testTag),
    contentAlignment = Alignment.Center,
  ) {
    // Top neon accent indicator bar
    Box(
      modifier = Modifier
        .align(Alignment.TopCenter)
        .padding(top = 7.dp)
        .width(size * 0.46f)
        .height(3.5.dp)
        .clip(RoundedCornerShape(99.dp))
        .background(if (pressed) CrispWhite else ApexCyan),
    )

    // Bold double-chevron directional vector with dark contrast outline
    Canvas(
      modifier = Modifier
        .size(size * 0.56f)
        .padding(top = 4.dp),
    ) {
      val w = this.size.width
      val h = this.size.height
      val cy = h * 0.50f
      val halfH = h * 0.30f
      val tipShift = w * 0.24f
      val dir = if (isLeft) -1f else 1f

      fun chevronPath(cx: Float): Path = Path().apply {
        moveTo(cx - dir * tipShift * 0.55f, cy - halfH)
        lineTo(cx + dir * tipShift * 0.65f, cy)
        lineTo(cx - dir * tipShift * 0.55f, cy + halfH)
      }

      val leadX = w * 0.50f + dir * w * 0.14f
      val trailX = w * 0.50f - dir * w * 0.14f
      val leadPath = chevronPath(leadX)
      val trailPath = chevronPath(trailX)
      val strokeFg = Stroke(width = w * 0.135f, cap = StrokeCap.Round, join = StrokeJoin.Round)
      val strokeOutline = Stroke(width = w * 0.22f, cap = StrokeCap.Round, join = StrokeJoin.Round)

      // Dark halo outline for crisp daylight legibility
      drawPath(trailPath, OuterRimDark.copy(alpha = 0.85f), style = strokeOutline)
      drawPath(leadPath, OuterRimDark.copy(alpha = 0.90f), style = strokeOutline)

      val leadColor = if (pressed) CrispWhite else CrispWhite
      val trailColor = if (pressed) CrispWhite.copy(alpha = 0.92f) else ApexCyan
      drawPath(trailPath, trailColor, style = strokeFg)
      drawPath(leadPath, leadColor, style = strokeFg)
    }

    // Crisp L / R corner badge
    Text(
      text = if (isLeft) "L" else "R",
      color = if (pressed) OuterRimDark else ApexCyan,
      style = MaterialTheme.typography.labelSmall.copy(
        fontWeight = FontWeight.Black,
        fontSize = 10.sp,
        shadow = Shadow(
          color = if (pressed) Color.Transparent else OuterRimDark,
          offset = Offset(0f, 1.5f),
          blurRadius = 3f,
        ),
      ),
      modifier = Modifier
        .align(Alignment.BottomCenter)
        .padding(bottom = 5.dp),
    )
  }
}

@Composable
private fun PedalTouchButton(
  label: String,
  subLabel: String,
  accentColor: Color,
  iconType: PedalIconType,
  pressed: Boolean,
  width: Dp,
  height: Dp,
  interactive: Boolean,
  contentDesc: String,
  testTag: String,
  onPressedChange: (Boolean) -> Unit,
) {
  val currentCallback by rememberUpdatedState(onPressedChange)
  val scale by animateFloatAsState(
    targetValue = if (pressed) 0.94f else 1f,
    animationSpec = spring(stiffness = 650f),
    label = "pedalScale",
  )

  val outerShape = RoundedCornerShape(22.dp)
  val innerShape = RoundedCornerShape(18.dp)
  val bgBrush = if (pressed) {
    Brush.verticalGradient(
      listOf(accentColor.copy(alpha = 0.90f), accentColor.copy(alpha = 0.48f))
    )
  } else {
    Brush.verticalGradient(
      listOf(PedalBackdropTop.copy(alpha = 0.94f), PedalBackdropBottom.copy(alpha = 0.95f))
    )
  }
  val borderColor = if (pressed) CrispWhite else accentColor.copy(alpha = 0.90f)
  val borderWidth = if (pressed) 3.2.dp else 2.2.dp
  val textShadow = Shadow(
    color = OuterRimDark.copy(alpha = 0.95f),
    offset = Offset(0f, 2f),
    blurRadius = 4f,
  )

  val inputModifier = if (interactive) {
    Modifier.pointerInput(testTag) {
      awaitPointerEventScope {
        while (true) {
          val event = awaitPointerEvent(PointerEventPass.Main)
          val anyDown = event.changes.any { it.pressed }
          event.changes.forEach { it.consume() }
          currentCallback(anyDown)
        }
      }
    }
  } else {
    Modifier
  }

  val isCompact = iconType == PedalIconType.HANDBRAKE

  Box(
    modifier = Modifier
      .scale(scale)
      .width(width)
      .height(height)
      .clip(outerShape)
      .background(OuterRimDark.copy(alpha = 0.94f))
      .padding(2.5.dp)
      .clip(innerShape)
      .background(bgBrush)
      .border(width = borderWidth, color = borderColor, shape = innerShape)
      .then(inputModifier)
      .semantics {
        this.role = Role.Button
        this.contentDescription = contentDesc
      }
      .testTag(testTag),
    contentAlignment = Alignment.Center,
  ) {
    // Top luminous neon strip
    Box(
      modifier = Modifier
        .align(Alignment.TopCenter)
        .padding(top = 6.dp)
        .width(width * 0.54f)
        .height(3.5.dp)
        .clip(RoundedCornerShape(99.dp))
        .background(if (pressed) CrispWhite else accentColor),
    )

    if (isCompact) {
      Row(
        horizontalArrangement = Arrangement.spacedBy(7.dp),
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.padding(top = 5.dp, start = 6.dp, end = 6.dp),
      ) {
        PedalIconCanvas(
          iconType = iconType,
          accentColor = if (pressed) CrispWhite else accentColor,
          pressed = pressed,
          modifier = Modifier.size(22.dp),
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
          Text(
            text = label,
            color = CrispWhite,
            style = MaterialTheme.typography.labelLarge.copy(
              fontWeight = FontWeight.Black,
              fontSize = 13.sp,
              shadow = textShadow,
            ),
            maxLines = 1,
          )
          Text(
            text = subLabel,
            color = if (pressed) OuterRimDark else accentColor,
            style = MaterialTheme.typography.labelSmall.copy(
              fontWeight = FontWeight.Black,
              fontSize = 10.sp,
              letterSpacing = 1.sp,
              shadow = if (pressed) null else textShadow,
            ),
            maxLines = 1,
          )
        }
      }
    } else {
      Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
        modifier = Modifier.padding(top = 8.dp),
      ) {
        PedalIconCanvas(
          iconType = iconType,
          accentColor = if (pressed) CrispWhite else accentColor,
          pressed = pressed,
          modifier = Modifier.size(28.dp),
        )
        Spacer(modifier = Modifier.height(5.dp))
        Text(
          text = label,
          color = CrispWhite,
          style = MaterialTheme.typography.labelLarge.copy(
            fontWeight = FontWeight.Black,
            fontSize = 13.5.sp,
            shadow = textShadow,
          ),
          maxLines = 1,
        )
        Text(
          text = subLabel,
          color = if (pressed) OuterRimDark else accentColor,
          style = MaterialTheme.typography.labelSmall.copy(
            fontWeight = FontWeight.Black,
            fontSize = 10.5.sp,
            letterSpacing = 1.2.sp,
            shadow = if (pressed) null else textShadow,
          ),
          maxLines = 1,
        )
      }
    }
  }
}

@Composable
private fun PedalIconCanvas(
  iconType: PedalIconType,
  accentColor: Color,
  pressed: Boolean,
  modifier: Modifier = Modifier,
) {
  Canvas(modifier = modifier) {
    val w = size.width
    val h = size.height
    val fg = if (pressed) OuterRimDark else CrispWhite
    when (iconType) {
      PedalIconType.GAS -> {
        // Bold upward acceleration chevron + 3 metallic throttle pedal slits
        val chev = Path().apply {
          moveTo(w * 0.16f, h * 0.42f)
          lineTo(w * 0.50f, h * 0.10f)
          lineTo(w * 0.84f, h * 0.42f)
        }
        drawPath(
          chev,
          color = OuterRimDark.copy(alpha = 0.85f),
          style = Stroke(width = w * 0.19f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
          chev,
          color = accentColor,
          style = Stroke(width = w * 0.12f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        val barYs = listOf(0.56f, 0.72f, 0.88f)
        val barWidths = listOf(0.56f, 0.68f, 0.80f)
        barYs.forEachIndexed { idx, yFrac ->
          val bw = w * barWidths[idx]
          val x = (w - bw) / 2f
          drawRoundRect(
            color = fg,
            topLeft = Offset(x, h * yFrac - h * 0.045f),
            size = Size(bw, h * 0.09f),
            cornerRadius = CornerRadius(h * 0.045f, h * 0.045f),
          )
        }
      }
      PedalIconType.BRAKE -> {
        // Thick motorsport brake stop bar + triple brake pad ribs
        drawRoundRect(
          color = accentColor,
          topLeft = Offset(w * 0.10f, h * 0.14f),
          size = Size(w * 0.80f, h * 0.18f),
          cornerRadius = CornerRadius(h * 0.06f, h * 0.06f),
        )
        val padRows = listOf(0.46f, 0.70f)
        padRows.forEach { yFrac ->
          drawRoundRect(
            color = fg,
            topLeft = Offset(w * 0.14f, h * yFrac),
            size = Size(w * 0.31f, h * 0.16f),
            cornerRadius = CornerRadius(h * 0.05f, h * 0.05f),
          )
          drawRoundRect(
            color = fg,
            topLeft = Offset(w * 0.55f, h * yFrac),
            size = Size(w * 0.31f, h * 0.16f),
            cornerRadius = CornerRadius(h * 0.05f, h * 0.05f),
          )
        }
      }
      PedalIconType.HANDBRAKE -> {
        // Angled e-brake lever + curved drift skid arc
        drawLine(
          color = fg,
          start = Offset(w * 0.22f, h * 0.82f),
          end = Offset(w * 0.78f, h * 0.20f),
          strokeWidth = w * 0.15f,
          cap = StrokeCap.Round,
        )
        drawCircle(
          color = accentColor,
          radius = w * 0.14f,
          center = Offset(w * 0.22f, h * 0.82f),
        )
        val skid = Path().apply {
          moveTo(w * 0.46f, h * 0.86f)
          quadraticTo(w * 0.82f, h * 0.86f, w * 0.88f, h * 0.54f)
        }
        drawPath(
          skid,
          color = accentColor,
          style = Stroke(width = w * 0.11f, cap = StrokeCap.Round),
        )
      }
    }
  }
}


private fun computeSlotRect(
  placement: ControlPlacement,
  widthPx: Float,
  heightPx: Float,
  containerWidthPx: Float,
  containerHeightPx: Float,
): Rect {
  val leftPx = (placement.xFraction * containerWidthPx - widthPx / 2f)
    .coerceIn(4f, (containerWidthPx - widthPx - 4f).coerceAtLeast(4f))
  val topPx = (placement.yFraction * containerHeightPx - heightPx / 2f)
    .coerceIn(4f, (containerHeightPx - heightPx - 4f).coerceAtLeast(4f))
  return Rect(leftPx, topPx, leftPx + widthPx, topPx + heightPx)
}

private fun resolvePedalHit(
  point: Offset,
  brakeRect: Rect,
  gasRect: Rect,
  hbRect: Rect,
  expandPx: Float,
): TouchControlKey? {
  if (gasRect.contains(point)) return TouchControlKey.THROTTLE
  if (brakeRect.contains(point)) return TouchControlKey.BRAKE
  if (hbRect.contains(point)) return TouchControlKey.HANDBRAKE
  if (expandPx <= 0f) return null

  var bestKey: TouchControlKey? = null
  var bestDistSq = Float.MAX_VALUE
  val candidates = arrayOf(
    TouchControlKey.THROTTLE to gasRect,
    TouchControlKey.BRAKE to brakeRect,
    TouchControlKey.HANDBRAKE to hbRect,
  )
  for ((key, rect) in candidates) {
    if (rect.inflate(expandPx).contains(point)) {
      val dx = point.x - rect.center.x
      val dy = point.y - rect.center.y
      val distSq = dx * dx + dy * dy
      if (distSq < bestDistSq) {
        bestDistSq = distSq
        bestKey = key
      }
    }
  }
  return bestKey
}

@Composable
private fun PedalSlideTouchLayer(
  brakeRect: Rect,
  gasRect: Rect,
  hbRect: Rect,
  containerWidthPx: Float,
  containerHeightPx: Float,
  hapticsEnabled: Boolean,
  onSetKey: (TouchControlKey, Boolean) -> Unit,
) {
  val density = LocalDensity.current
  val haptic = LocalHapticFeedback.current
  val tapSlopPx = with(density) { 4.dp.toPx() }
  val slideSlopPx = with(density) { 8.dp.toPx() }

  val unionLeft = (min(brakeRect.left, min(gasRect.left, hbRect.left)) - slideSlopPx)
    .coerceIn(0f, containerWidthPx)
  val unionTop = (min(brakeRect.top, min(gasRect.top, hbRect.top)) - slideSlopPx)
    .coerceIn(0f, containerHeightPx)
  val unionRight = (max(brakeRect.right, max(gasRect.right, hbRect.right)) + slideSlopPx)
    .coerceIn(unionLeft, containerWidthPx)
  val unionBottom = (max(brakeRect.bottom, max(gasRect.bottom, hbRect.bottom)) + slideSlopPx)
    .coerceIn(unionTop, containerHeightPx)

  val unionW = with(density) { (unionRight - unionLeft).coerceAtLeast(1f).toDp() }
  val unionH = with(density) { (unionBottom - unionTop).coerceAtLeast(1f).toDp() }

  val curBrakeRect by rememberUpdatedState(brakeRect)
  val curGasRect by rememberUpdatedState(gasRect)
  val curHbRect by rememberUpdatedState(hbRect)
  val curOrigin by rememberUpdatedState(Offset(unionLeft, unionTop))
  val curHaptics by rememberUpdatedState(hapticsEnabled)
  val curOnSetKey by rememberUpdatedState(onSetKey)

  Box(
    modifier = Modifier
      .offset { androidx.compose.ui.unit.IntOffset(unionLeft.roundToInt(), unionTop.roundToInt()) }
      .size(width = unionW, height = unionH)
      .pointerInput(Unit) {
        awaitPointerEventScope {
          val activePointers = mutableSetOf<PointerId>()
          var prevBrake = false
          var prevGas = false
          var prevHb = false

          while (true) {
            val event = awaitPointerEvent(PointerEventPass.Main)
            var wantBrake = false
            var wantGas = false
            var wantHb = false
            val origin = curOrigin

            for (change in event.changes) {
              val containerPos = change.position + origin
              if (change.changedToDown()) {
                val downHit = resolvePedalHit(containerPos, curBrakeRect, curGasRect, curHbRect, tapSlopPx)
                if (downHit != null) {
                  activePointers.add(change.id)
                  change.consume()
                }
              }

              if (change.id in activePointers) {
                change.consume()
                if (!change.pressed) {
                  activePointers.remove(change.id)
                } else {
                  when (resolvePedalHit(containerPos, curBrakeRect, curGasRect, curHbRect, slideSlopPx)) {
                    TouchControlKey.BRAKE -> wantBrake = true
                    TouchControlKey.THROTTLE -> wantGas = true
                    TouchControlKey.HANDBRAKE -> wantHb = true
                    else -> {}
                  }
                }
              }
            }

            if (wantBrake != prevBrake) {
              if (wantBrake && curHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
              }
              prevBrake = wantBrake
              curOnSetKey(TouchControlKey.BRAKE, wantBrake)
            }
            if (wantGas != prevGas) {
              if (wantGas && curHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
              }
              prevGas = wantGas
              curOnSetKey(TouchControlKey.THROTTLE, wantGas)
            }
            if (wantHb != prevHb) {
              if (wantHb && curHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
              }
              prevHb = wantHb
              curOnSetKey(TouchControlKey.HANDBRAKE, wantHb)
            }
          }
        }
      },
  )
}
