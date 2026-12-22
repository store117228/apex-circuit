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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.changedToDown
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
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
        val brakeW = (78f * brakePlacement.scale).dp
        val brakeH = (84f * brakePlacement.scale).dp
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
        val hbW = (96f * hbPlacement.scale).dp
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
  val outerShape = if (isLeft) {
    RoundedCornerShape(topStart = 28.dp, bottomStart = 28.dp, topEnd = 15.dp, bottomEnd = 15.dp)
  } else {
    RoundedCornerShape(topStart = 15.dp, bottomStart = 15.dp, topEnd = 28.dp, bottomEnd = 28.dp)
  }
  val innerShape = if (isLeft) {
    RoundedCornerShape(topStart = 24.dp, bottomStart = 24.dp, topEnd = 12.dp, bottomEnd = 12.dp)
  } else {
    RoundedCornerShape(topStart = 12.dp, bottomStart = 12.dp, topEnd = 24.dp, bottomEnd = 24.dp)
  }
  val bgBrush = if (pressed) {
    Brush.verticalGradient(
      listOf(ApexCyan.copy(alpha = 0.88f), ApexCyan.copy(alpha = 0.42f))
    )
  } else {
    Brush.verticalGradient(
      listOf(PedalBackdropTop.copy(alpha = 0.94f), PedalBackdropBottom.copy(alpha = 0.96f))
    )
  }
  val borderColor = if (pressed) CrispWhite else ApexCyan.copy(alpha = 0.88f)
  val borderWidth = if (pressed) 3.dp else 2.dp

  // Asymmetric aero-paddle housing with dark contrast rim for daylight legibility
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
    Canvas(modifier = Modifier.fillMaxSize()) {
      val w = this.size.width
      val h = this.size.height
      val cy = h * 0.50f
      val dir = if (isLeft) -1f else 1f
      val accent = if (pressed) CrispWhite else ApexCyan

      // Subtle top-half glass sheen highlight
      drawRect(
        brush = Brush.verticalGradient(
          colors = listOf(CrispWhite.copy(alpha = if (pressed) 0.24f else 0.14f), Color.Transparent),
          startY = 0f,
          endY = h * 0.40f,
        ),
        size = Size(w, h * 0.40f),
      )

      // Soft radial energy glow behind directional wing
      drawCircle(
        brush = Brush.radialGradient(
          colors = listOf(ApexCyan.copy(alpha = if (pressed) 0.42f else 0.18f), Color.Transparent),
          center = Offset(w * 0.50f, cy),
          radius = min(w, h) * 0.46f,
        ),
        radius = min(w, h) * 0.46f,
        center = Offset(w * 0.50f, cy),
      )

      // Outer-edge vertical LED accent strip along the curved outer flank
      val ledW = w * 0.056f
      val ledH = h * 0.48f
      val ledX = if (isLeft) w * 0.072f else w * 0.928f - ledW
      drawRoundRect(
        color = OuterRimDark.copy(alpha = 0.72f),
        topLeft = Offset(ledX - 1.5f, cy - ledH / 2f - 1.5f),
        size = Size(ledW + 3f, ledH + 3f),
        cornerRadius = CornerRadius(ledW, ledW),
      )
      drawRoundRect(
        color = accent,
        topLeft = Offset(ledX, cy - ledH / 2f),
        size = Size(ledW, ledH),
        cornerRadius = CornerRadius(ledW, ledW),
      )

      // Subtle cockpit grip ticks near the inner straight edge
      val tickW = w * 0.105f
      val tickH = h * 0.036f
      val tickX = if (isLeft) w * 0.90f - tickW else w * 0.10f
      val tickColor = CrispWhite.copy(alpha = if (pressed) 0.55f else 0.24f)
      drawRoundRect(
        color = tickColor,
        topLeft = Offset(tickX, h * 0.22f),
        size = Size(tickW, tickH),
        cornerRadius = CornerRadius(tickH, tickH),
      )
      drawRoundRect(
        color = tickColor,
        topLeft = Offset(tickX, h * 0.78f - tickH),
        size = Size(tickW, tickH),
        cornerRadius = CornerRadius(tickH, tickH),
      )

      // Sculpted motorsport directional wing: luminous trailing speed chevron + filled aero arrowhead
      val cx = w * 0.515f
      val trailPath = Path().apply {
        moveTo(cx - dir * w * 0.21f, cy - h * 0.21f)
        lineTo(cx - dir * w * 0.06f, cy)
        lineTo(cx - dir * w * 0.21f, cy + h * 0.21f)
      }
      drawPath(
        trailPath,
        color = OuterRimDark.copy(alpha = 0.86f),
        style = Stroke(width = w * 0.145f, cap = StrokeCap.Round, join = StrokeJoin.Round),
      )
      drawPath(
        trailPath,
        color = if (pressed) CrispWhite.copy(alpha = 0.90f) else ApexCyan,
        style = Stroke(width = w * 0.078f, cap = StrokeCap.Round, join = StrokeJoin.Round),
      )

      val leadPath = Path().apply {
        moveTo(cx + dir * w * 0.27f, cy)
        lineTo(cx - dir * w * 0.01f, cy - h * 0.25f)
        lineTo(cx + dir * w * 0.065f, cy)
        lineTo(cx - dir * w * 0.01f, cy + h * 0.25f)
        close()
      }
      drawPath(
        leadPath,
        color = OuterRimDark.copy(alpha = 0.90f),
        style = Stroke(width = w * 0.080f, cap = StrokeCap.Round, join = StrokeJoin.Round),
      )
      drawPath(leadPath, color = CrispWhite)
    }
  }
}

@Composable
private fun PedalTouchButton(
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
    targetValue = if (pressed) 0.93f else 1f,
    animationSpec = spring(stiffness = 650f),
    label = "pedalScale",
  )

  val (outerShape, innerShape) = when (iconType) {
    PedalIconType.GAS ->
      RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp, bottomStart = 18.dp, bottomEnd = 18.dp) to
        RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp, bottomStart = 14.dp, bottomEnd = 14.dp)
    PedalIconType.BRAKE ->
      RoundedCornerShape(20.dp) to RoundedCornerShape(16.dp)
    PedalIconType.HANDBRAKE ->
      RoundedCornerShape(29.dp) to RoundedCornerShape(26.dp)
  }

  val bgBrush = if (pressed) {
    Brush.verticalGradient(
      listOf(accentColor.copy(alpha = 0.90f), accentColor.copy(alpha = 0.45f))
    )
  } else {
    Brush.verticalGradient(
      listOf(PedalBackdropTop.copy(alpha = 0.95f), PedalBackdropBottom.copy(alpha = 0.96f))
    )
  }
  val borderColor = if (pressed) CrispWhite else accentColor.copy(alpha = 0.90f)
  val borderWidth = if (pressed) 3.dp else 2.dp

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
    PedalHardwareCanvas(
      iconType = iconType,
      accentColor = accentColor,
      pressed = pressed,
      modifier = Modifier.fillMaxSize(),
    )
  }
}

@Composable
private fun PedalHardwareCanvas(
  iconType: PedalIconType,
  accentColor: Color,
  pressed: Boolean,
  modifier: Modifier = Modifier,
) {
  Canvas(modifier = modifier) {
    val w = size.width
    val h = size.height
    val u = min(w, h)
    val litAccent = if (pressed) CrispWhite else accentColor

    when (iconType) {
      PedalIconType.GAS -> {
        // Brushed vertical sheen + top glass bevel
        drawRect(
          brush = Brush.verticalGradient(
            colors = listOf(CrispWhite.copy(alpha = if (pressed) 0.24f else 0.14f), Color.Transparent),
            startY = 0f,
            endY = h * 0.36f,
          ),
          size = Size(w, h * 0.36f),
        )
        // Soft emerald energy bloom behind upper chevrons
        drawCircle(
          brush = Brush.radialGradient(
            colors = listOf(accentColor.copy(alpha = if (pressed) 0.45f else 0.20f), Color.Transparent),
            center = Offset(w * 0.50f, h * 0.32f),
            radius = w * 0.58f,
          ),
          radius = w * 0.58f,
          center = Offset(w * 0.50f, h * 0.32f),
        )
        // Luminous top LED strip
        val ledW = w * 0.48f
        val ledH = h * 0.032f
        drawRoundRect(
          color = litAccent,
          topLeft = Offset((w - ledW) / 2f, h * 0.062f),
          size = Size(ledW, ledH),
          cornerRadius = CornerRadius(ledH, ledH),
        )

        // Upper focal graphic: bold upward double acceleration chevrons
        val lowerChev = Path().apply {
          moveTo(w * 0.27f, h * 0.425f)
          lineTo(w * 0.50f, h * 0.285f)
          lineTo(w * 0.73f, h * 0.425f)
        }
        drawPath(
          lowerChev,
          color = OuterRimDark.copy(alpha = 0.85f),
          style = Stroke(width = w * 0.145f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
          lowerChev,
          color = if (pressed) CrispWhite.copy(alpha = 0.90f) else accentColor,
          style = Stroke(width = w * 0.082f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )

        val upperChev = Path().apply {
          moveTo(w * 0.23f, h * 0.310f)
          lineTo(w * 0.50f, h * 0.148f)
          lineTo(w * 0.77f, h * 0.310f)
        }
        drawPath(
          upperChev,
          color = OuterRimDark.copy(alpha = 0.90f),
          style = Stroke(width = w * 0.160f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
          upperChev,
          color = CrispWhite,
          style = Stroke(width = w * 0.095f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )

        // Lower hardware detail: 4 CNC-milled tapered accelerator grip slots
        val slotYs = listOf(0.530f, 0.635f, 0.740f, 0.845f)
        val slotWs = listOf(0.44f, 0.52f, 0.60f, 0.68f)
        val slotH = h * 0.056f
        slotYs.forEachIndexed { idx, yFrac ->
          val sw = w * slotWs[idx]
          val sx = (w - sw) / 2f
          val sy = h * yFrac - slotH / 2f
          drawRoundRect(
            color = CrispWhite.copy(alpha = if (pressed) 0.95f else 0.82f),
            topLeft = Offset(sx, sy),
            size = Size(sw, slotH),
            cornerRadius = CornerRadius(slotH / 2f, slotH / 2f),
          )
          val insetX = sw * 0.11f
          val insetY = slotH * 0.24f
          drawRoundRect(
            color = OuterRimDark.copy(alpha = if (pressed) 0.62f else 0.86f),
            topLeft = Offset(sx + insetX, sy + insetY),
            size = Size(sw - insetX * 2f, slotH - insetY * 2f),
            cornerRadius = CornerRadius(slotH / 2f, slotH / 2f),
          )
        }

        // Subtle floor-hinge pivot detail at pedal base
        val hingeW = w * 0.38f
        val hingeH = h * 0.022f
        drawRoundRect(
          color = if (pressed) CrispWhite.copy(alpha = 0.65f) else accentColor.copy(alpha = 0.55f),
          topLeft = Offset((w - hingeW) / 2f, h * 0.925f),
          size = Size(hingeW, hingeH),
          cornerRadius = CornerRadius(hingeH, hingeH),
        )
      }

      PedalIconType.BRAKE -> {
        // Heavy-duty gunmetal top glass bevel
        drawRect(
          brush = Brush.verticalGradient(
            colors = listOf(CrispWhite.copy(alpha = if (pressed) 0.24f else 0.13f), Color.Transparent),
            startY = 0f,
            endY = h * 0.34f,
          ),
          size = Size(w, h * 0.34f),
        )
        // Soft crimson glow behind brake rotor
        val rcx = w * 0.50f
        val rcy = h * 0.390f
        drawCircle(
          brush = Brush.radialGradient(
            colors = listOf(accentColor.copy(alpha = if (pressed) 0.45f else 0.20f), Color.Transparent),
            center = Offset(rcx, rcy),
            radius = u * 0.44f,
          ),
          radius = u * 0.44f,
          center = Offset(rcx, rcy),
        )
        // F1-style crimson brake light bar along top edge
        val barW = w * 0.56f
        val barH = h * 0.044f
        drawRoundRect(
          color = litAccent,
          topLeft = Offset((w - barW) / 2f, h * 0.068f),
          size = Size(barW, barH),
          cornerRadius = CornerRadius(barH, barH),
        )

        // Subtle corner hex-bolt rivets
        val rivetR = u * 0.028f
        val rivetColor = CrispWhite.copy(alpha = if (pressed) 0.58f else 0.28f)
        listOf(
          Offset(w * 0.14f, h * 0.16f),
          Offset(w * 0.86f, h * 0.16f),
          Offset(w * 0.14f, h * 0.88f),
          Offset(w * 0.86f, h * 0.88f),
        ).forEach { pt ->
          drawCircle(color = OuterRimDark.copy(alpha = 0.72f), radius = rivetR * 1.4f, center = pt)
          drawCircle(color = rivetColor, radius = rivetR, center = pt)
        }

        // Pure geometric ventilated brake rotor + dual curved caliper arcs (zero text)
        val rotorR = u * 0.185f
        val caliperR = rotorR * 1.48f
        val caliperRectSize = Size(caliperR * 2f, caliperR * 2f)
        val caliperTopLeft = Offset(rcx - caliperR, rcy - caliperR)

        // Left & right caliper / brake shoe arcs with dark halo
        listOf(142f, -38f).forEach { startDeg ->
          drawArc(
            color = OuterRimDark.copy(alpha = 0.88f),
            startAngle = startDeg,
            sweepAngle = 76f,
            useCenter = false,
            topLeft = caliperTopLeft,
            size = caliperRectSize,
            style = Stroke(width = rotorR * 0.56f, cap = StrokeCap.Round),
          )
          drawArc(
            color = litAccent,
            startAngle = startDeg,
            sweepAngle = 76f,
            useCenter = false,
            topLeft = caliperTopLeft,
            size = caliperRectSize,
            style = Stroke(width = rotorR * 0.34f, cap = StrokeCap.Round),
          )
        }

        // Dark backing disc + ventilated rotor ring
        drawCircle(
          color = OuterRimDark.copy(alpha = 0.88f),
          radius = rotorR * 1.18f,
          center = Offset(rcx, rcy),
        )
        drawCircle(
          color = CrispWhite,
          radius = rotorR * 0.90f,
          center = Offset(rcx, rcy),
          style = Stroke(width = rotorR * 0.36f),
        )
        drawCircle(
          color = CrispWhite.copy(alpha = 0.55f),
          radius = rotorR * 0.42f,
          center = Offset(rcx, rcy),
          style = Stroke(width = rotorR * 0.14f),
        )
        drawCircle(
          color = OuterRimDark.copy(alpha = 0.92f),
          radius = rotorR * 0.24f,
          center = Offset(rcx, rcy),
        )
        // 6 cross-drilled rotor ventilation dots
        for (i in 0 until 6) {
          val rad = (i * 60.0 + 30.0) * PI / 180.0
          val dx = cos(rad).toFloat() * rotorR * 0.90f
          val dy = sin(rad).toFloat() * rotorR * 0.90f
          drawCircle(
            color = OuterRimDark.copy(alpha = 0.90f),
            radius = rotorR * 0.115f,
            center = Offset(rcx + dx, rcy + dy),
          )
        }

        // Lower hardware detail: 3 chunky horizontal high-grip brake-pad tread ribs
        val ribW = w * 0.64f
        val ribH = h * 0.058f
        val ribX = (w - ribW) / 2f
        listOf(0.675f, 0.775f, 0.875f).forEach { yFrac ->
          val ry = h * yFrac - ribH / 2f
          drawRoundRect(
            color = OuterRimDark.copy(alpha = 0.86f),
            topLeft = Offset(ribX, ry + ribH * 0.32f),
            size = Size(ribW, ribH),
            cornerRadius = CornerRadius(ribH * 0.45f, ribH * 0.45f),
          )
          drawRoundRect(
            color = CrispWhite.copy(alpha = if (pressed) 0.95f else 0.84f),
            topLeft = Offset(ribX, ry),
            size = Size(ribW, ribH),
            cornerRadius = CornerRadius(ribH * 0.45f, ribH * 0.45f),
          )
        }
      }

      PedalIconType.HANDBRAKE -> {
        // Capsule top sheen highlight
        drawRect(
          brush = Brush.verticalGradient(
            colors = listOf(CrispWhite.copy(alpha = if (pressed) 0.24f else 0.14f), Color.Transparent),
            startY = 0f,
            endY = h * 0.42f,
          ),
          size = Size(w, h * 0.42f),
        )
        // Warm amber radial glow blooming bright when pulled
        drawCircle(
          brush = Brush.radialGradient(
            colors = listOf(accentColor.copy(alpha = if (pressed) 0.45f else 0.20f), Color.Transparent),
            center = Offset(w * 0.50f, h * 0.50f),
            radius = w * 0.48f,
          ),
          radius = w * 0.48f,
          center = Offset(w * 0.50f, h * 0.50f),
        )

        // Subtle curved side-edge LED accents inside capsule ends
        val edgePad = u * 0.095f
        val endArcSize = Size(h - edgePad * 2f, h - edgePad * 2f)
        drawArc(
          color = litAccent.copy(alpha = if (pressed) 0.95f else 0.72f),
          startAngle = 128f,
          sweepAngle = 104f,
          useCenter = false,
          topLeft = Offset(edgePad, edgePad),
          size = endArcSize,
          style = Stroke(width = u * 0.055f, cap = StrokeCap.Round),
        )
        drawArc(
          color = litAccent.copy(alpha = if (pressed) 0.95f else 0.72f),
          startAngle = -52f,
          sweepAngle = 104f,
          useCenter = false,
          topLeft = Offset(w - edgePad - endArcSize.width, edgePad),
          size = endArcSize,
          style = Stroke(width = u * 0.055f, cap = StrokeCap.Round),
        )

        // Left-center focal graphic: Hydraulic rally handbrake lever (animates upright when pressed)
        val pivot = Offset(w * 0.22f, h * 0.71f)
        val tip = if (pressed) Offset(w * 0.43f, h * 0.20f) else Offset(w * 0.48f, h * 0.26f)
        val gripStart = Offset(
          pivot.x + (tip.x - pivot.x) * 0.36f,
          pivot.y + (tip.y - pivot.y) * 0.36f,
        )

        // Pull-direction motion arc behind the handle
        val sweepR = u * 0.52f
        drawArc(
          color = litAccent.copy(alpha = if (pressed) 0.72f else 0.42f),
          startAngle = 258f,
          sweepAngle = 42f,
          useCenter = false,
          topLeft = Offset(pivot.x - sweepR, pivot.y - sweepR),
          size = Size(sweepR * 2f, sweepR * 2f),
          style = Stroke(width = u * 0.045f, cap = StrokeCap.Round),
        )

        // Base mounting bracket
        drawRoundRect(
          color = OuterRimDark.copy(alpha = 0.88f),
          topLeft = Offset(w * 0.145f, h * 0.715f),
          size = Size(w * 0.21f, h * 0.11f),
          cornerRadius = CornerRadius(u * 0.055f, u * 0.055f),
        )
        drawRoundRect(
          color = CrispWhite.copy(alpha = 0.42f),
          topLeft = Offset(w * 0.16f, h * 0.735f),
          size = Size(w * 0.18f, h * 0.065f),
          cornerRadius = CornerRadius(u * 0.032f, u * 0.032f),
        )

        // Lever steel shaft + thick rubber grip sleeve + amber thumb-release tip knob
        drawLine(
          color = OuterRimDark.copy(alpha = 0.88f),
          start = pivot,
          end = tip,
          strokeWidth = u * 0.16f,
          cap = StrokeCap.Round,
        )
        drawLine(
          color = CrispWhite.copy(alpha = 0.78f),
          start = pivot,
          end = tip,
          strokeWidth = u * 0.082f,
          cap = StrokeCap.Round,
        )
        drawLine(
          color = OuterRimDark.copy(alpha = 0.90f),
          start = gripStart,
          end = tip,
          strokeWidth = u * 0.22f,
          cap = StrokeCap.Round,
        )
        drawLine(
          color = CrispWhite,
          start = gripStart,
          end = tip,
          strokeWidth = u * 0.14f,
          cap = StrokeCap.Round,
        )
        // Thumb-release tip knob
        drawCircle(color = OuterRimDark.copy(alpha = 0.90f), radius = u * 0.095f, center = tip)
        drawCircle(color = litAccent, radius = u * 0.062f, center = tip)

        // Circular machined pivot hub
        drawCircle(color = OuterRimDark.copy(alpha = 0.92f), radius = u * 0.135f, center = pivot)
        drawCircle(color = litAccent, radius = u * 0.096f, center = pivot)
        drawCircle(color = OuterRimDark.copy(alpha = 0.92f), radius = u * 0.044f, center = pivot)

        // Right-center focal graphic: twin parallel curved drift tire-skid tracks
        val skid1 = Path().apply {
          moveTo(w * 0.56f, h * 0.78f)
          cubicTo(w * 0.74f, h * 0.67f, w * 0.57f, h * 0.41f, w * 0.72f, h * 0.22f)
        }
        val skid2 = Path().apply {
          moveTo(w * 0.67f, h * 0.79f)
          cubicTo(w * 0.85f, h * 0.66f, w * 0.69f, h * 0.41f, w * 0.83f, h * 0.24f)
        }
        listOf(skid1, skid2).forEach { track ->
          drawPath(
            track,
            color = OuterRimDark.copy(alpha = 0.88f),
            style = Stroke(width = u * 0.145f, cap = StrokeCap.Round),
          )
          drawPath(
            track,
            color = litAccent,
            style = Stroke(width = u * 0.080f, cap = StrokeCap.Round),
          )
        }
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
