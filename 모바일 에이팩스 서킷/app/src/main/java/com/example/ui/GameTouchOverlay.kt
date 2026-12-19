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
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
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
import com.example.ui.theme.ThrottleGreen
import kotlin.math.roundToInt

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
        val steerBtnDp = (74f * steerPlacement.scale).dp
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
        val brakeW = (72f * brakePlacement.scale).dp
        val brakeH = (82f * brakePlacement.scale).dp
        PositionedPadSlot(
          id = PadControlId.BRAKE,
          placement = brakePlacement,
          widthPx = with(density) { brakeW.toPx() },
          heightPx = with(density) { brakeH.toPx() },
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.BRAKE,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_brake),
            subLabel = stringResource(R.string.label_brake_sub),
            accentColor = ApexRed,
            pressed = !isEditing && TouchControlKey.BRAKE in uiState.pressedKeys,
            width = brakeW,
            height = brakeH,
            interactive = padInteractive,
            contentDesc = stringResource(R.string.cd_brake),
            testTag = "btn_brake",
            onPressedChange = { isDown ->
              if (isDown && currentHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
              }
              onSetKey(TouchControlKey.BRAKE, isDown)
            },
          )
        }

        // 3. GAS PEDAL
        val gasPlacement = uiState.placements[PadControlId.GAS] ?: DefaultPadPlacements.defaults.getValue(PadControlId.GAS)
        val gasW = (80f * gasPlacement.scale).dp
        val gasH = (102f * gasPlacement.scale).dp
        PositionedPadSlot(
          id = PadControlId.GAS,
          placement = gasPlacement,
          widthPx = with(density) { gasW.toPx() },
          heightPx = with(density) { gasH.toPx() },
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.GAS,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_gas),
            subLabel = stringResource(R.string.label_gas_sub),
            accentColor = ThrottleGreen,
            pressed = !isEditing && TouchControlKey.THROTTLE in uiState.pressedKeys,
            width = gasW,
            height = gasH,
            interactive = padInteractive,
            contentDesc = stringResource(R.string.cd_throttle),
            testTag = "btn_throttle",
            onPressedChange = { isDown ->
              if (isDown && currentHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
              }
              onSetKey(TouchControlKey.THROTTLE, isDown)
            },
          )
        }

        // 4. HANDBRAKE / DRIFT BUTTON
        val hbPlacement = uiState.placements[PadControlId.HANDBRAKE] ?: DefaultPadPlacements.defaults.getValue(PadControlId.HANDBRAKE)
        val hbW = (102f * hbPlacement.scale).dp
        val hbH = (48f * hbPlacement.scale).dp
        PositionedPadSlot(
          id = PadControlId.HANDBRAKE,
          placement = hbPlacement,
          widthPx = with(density) { hbW.toPx() },
          heightPx = with(density) { hbH.toPx() },
          containerWidthPx = containerWidthPx,
          containerHeightPx = containerHeightPx,
          isEditing = isEditing,
          isSelected = isEditing && uiState.selectedPadControl == PadControlId.HANDBRAKE,
          alpha = padAlpha,
          onSelect = onSelectControl,
          onDragFraction = onMoveControl,
        ) {
          PedalTouchButton(
            label = stringResource(R.string.label_drift),
            subLabel = stringResource(R.string.label_drift_sub),
            accentColor = DriftAmber,
            pressed = !isEditing && TouchControlKey.HANDBRAKE in uiState.pressedKeys,
            width = hbW,
            height = hbH,
            interactive = padInteractive,
            contentDesc = stringResource(R.string.cd_handbrake),
            testTag = "btn_handbrake",
            onPressedChange = { isDown ->
              if (isDown && currentHaptics) {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
              }
              onSetKey(TouchControlKey.HANDBRAKE, isDown)
            },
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
  content: @Composable () -> Unit,
) {
  val curWidthPx by rememberUpdatedState(containerWidthPx)
  val curHeightPx by rememberUpdatedState(containerHeightPx)
  val curOnSelect by rememberUpdatedState(onSelect)
  val curOnDrag by rememberUpdatedState(onDragFraction)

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
      icon = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
      pressed = leftPressed,
      size = buttonSize,
      scale = leftScale,
      contentDesc = leftCd,
      testTag = "btn_steer_left",
    )
    SteeringVisualButton(
      icon = Icons.AutoMirrored.Filled.KeyboardArrowRight,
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
  icon: ImageVector,
  pressed: Boolean,
  size: Dp,
  scale: Float,
  contentDesc: String,
  testTag: String,
) {
  val bgColor = if (pressed) {
    Brush.verticalGradient(listOf(ApexCyan.copy(alpha = 0.55f), ApexCyan.copy(alpha = 0.25f)))
  } else {
    Brush.verticalGradient(listOf(CockpitSurface.copy(alpha = 0.85f), CockpitSurface.copy(alpha = 0.58f)))
  }
  val borderColor = if (pressed) ApexCyan else Color.White.copy(alpha = 0.28f)

  Box(
    modifier = Modifier
      .scale(scale)
      .size(size)
      .clip(RoundedCornerShape(22.dp))
      .background(bgColor)
      .border(width = if (pressed) 2.dp else 1.2.dp, color = borderColor, shape = RoundedCornerShape(22.dp))
      .semantics {
        this.role = Role.Button
        this.contentDescription = contentDesc
      }
      .testTag(testTag),
    contentAlignment = Alignment.Center,
  ) {
    Icon(
      imageVector = icon,
      contentDescription = null,
      tint = if (pressed) CrispWhite else CrispWhite.copy(alpha = 0.88f),
      modifier = Modifier.size(size * 0.52f),
    )
  }
}

@Composable
private fun PedalTouchButton(
  label: String,
  subLabel: String,
  accentColor: Color,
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

  val bgBrush = if (pressed) {
    Brush.verticalGradient(listOf(accentColor.copy(alpha = 0.62f), accentColor.copy(alpha = 0.30f)))
  } else {
    Brush.verticalGradient(listOf(CockpitSurface.copy(alpha = 0.86f), CockpitSurface.copy(alpha = 0.58f)))
  }
  val borderColor = if (pressed) accentColor else accentColor.copy(alpha = 0.55f)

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
      .clip(RoundedCornerShape(18.dp))
      .background(bgBrush)
      .border(width = if (pressed) 2.dp else 1.4.dp, color = borderColor, shape = RoundedCornerShape(18.dp))
      .then(inputModifier)
      .semantics {
        this.role = Role.Button
        this.contentDescription = contentDesc
      }
      .testTag(testTag),
    contentAlignment = Alignment.Center,
  ) {
    Column(
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center,
    ) {
      Box(
        modifier = Modifier
          .width(width * 0.48f)
          .height(3.dp)
          .clip(RoundedCornerShape(99.dp))
          .background(if (pressed) CrispWhite else accentColor.copy(alpha = 0.85f)),
      )
      Spacer(modifier = Modifier.height(5.dp))
      Text(
        text = label,
        color = CrispWhite,
        style = MaterialTheme.typography.labelLarge.copy(
          fontWeight = FontWeight.ExtraBold,
          fontSize = 12.sp,
        ),
      )
      Text(
        text = subLabel,
        color = if (pressed) CrispWhite.copy(alpha = 0.92f) else accentColor.copy(alpha = 0.9f),
        style = MaterialTheme.typography.labelSmall.copy(
          fontWeight = FontWeight.Bold,
          fontSize = 9.5.sp,
          letterSpacing = 1.sp,
        ),
      )
    }
  }
}
