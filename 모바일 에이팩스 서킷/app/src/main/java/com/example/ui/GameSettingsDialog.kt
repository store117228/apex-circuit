package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.game.GameUiState
import com.example.game.GraphicsQuality
import com.example.game.PadVisibilityMode
import java.util.Locale
import com.example.ui.theme.ApexCyan
import com.example.ui.theme.CockpitOutline
import com.example.ui.theme.CockpitSurface
import com.example.ui.theme.CrispWhite
import com.example.ui.theme.MidnightAsphalt
import com.example.ui.theme.MutedSlate
import kotlin.math.roundToInt

@Composable
fun GameSettingsDialog(
  uiState: GameUiState,
  onSelectGraphicsQuality: (GraphicsQuality) -> Unit,
  onSelectMode: (PadVisibilityMode) -> Unit,
  onOpacityChange: (Float) -> Unit,
  onHapticsChange: (Boolean) -> Unit,
  onStartPadLayoutEdit: () -> Unit,
  onResetPadLayout: () -> Unit,
  onOpenGameMenu: () -> Unit,
  onReloadGame: () -> Unit,
  onDismiss: () -> Unit,
) {
  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Surface(
      shape = RoundedCornerShape(22.dp),
      color = CockpitSurface,
      border = BorderStroke(1.dp, ApexCyan.copy(alpha = 0.45f)),
      tonalElevation = 8.dp,
      modifier = Modifier
        .padding(horizontal = 24.dp, vertical = 16.dp)
        .widthIn(max = 520.dp)
        .fillMaxWidth(),
    ) {
      Column(
        modifier = Modifier
          .verticalScroll(rememberScrollState())
          .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Text(
          text = stringResource(R.string.settings_title),
          style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
          color = CrispWhite,
        )

        HorizontalDivider(color = CockpitOutline.copy(alpha = 0.6f))

        // Graphics resolution selector (Galaxy S23 Ultra native-first)
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text(
            text = stringResource(R.string.settings_graphics_title),
            style = MaterialTheme.typography.labelLarge,
            color = MutedSlate,
          )
          Surface(
            shape = RoundedCornerShape(99.dp),
            color = ApexCyan.copy(alpha = 0.14f),
            border = BorderStroke(1.dp, ApexCyan.copy(alpha = 0.45f)),
          ) {
            val statsText = if (uiState.renderWidth > 0 && uiState.renderHeight > 0) {
              val dprStr = String.format(Locale.US, "%.2f", uiState.renderDpr)
              "${uiState.renderWidth}×${uiState.renderHeight} · DPR $dprStr · ${uiState.currentFps} FPS"
            } else {
              stringResource(R.string.settings_graphics_waiting)
            }
            Text(
              text = statsText,
              color = ApexCyan,
              style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
              modifier = Modifier
                .padding(horizontal = 8.dp, vertical = 3.dp)
                .testTag("graphics_stats_pill"),
            )
          }
        }
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          val qualities = listOf(
            GraphicsQuality.NATIVE to R.string.settings_quality_native,
            GraphicsQuality.HIGH to R.string.settings_quality_high,
            GraphicsQuality.BALANCED to R.string.settings_quality_balanced,
            GraphicsQuality.LOW to R.string.settings_quality_low,
          )
          qualities.forEach { (quality, labelRes) ->
            val selected = uiState.graphicsQuality == quality
            FilterChip(
              selected = selected,
              onClick = { onSelectGraphicsQuality(quality) },
              label = { Text(text = stringResource(labelRes), maxLines = 1) },
              colors = FilterChipDefaults.filterChipColors(
                selectedContainerColor = ApexCyan.copy(alpha = 0.24f),
                selectedLabelColor = ApexCyan,
              ),
              modifier = Modifier
                .weight(1f)
                .testTag("graphics_quality_${quality.webPreset}"),
            )
          }
        }

        HorizontalDivider(color = CockpitOutline.copy(alpha = 0.5f))

        // Pad visibility mode selector
        Text(
          text = stringResource(R.string.settings_pad_mode),
          style = MaterialTheme.typography.labelLarge,
          color = MutedSlate,
        )
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          val modes = listOf(
            PadVisibilityMode.AUTO to R.string.settings_mode_auto,
            PadVisibilityMode.ALWAYS to R.string.settings_mode_always,
            PadVisibilityMode.HIDDEN to R.string.settings_mode_hidden,
          )
          modes.forEach { (mode, labelRes) ->
            val selected = uiState.padMode == mode
            FilterChip(
              selected = selected,
              onClick = { onSelectMode(mode) },
              label = { Text(text = stringResource(labelRes), maxLines = 1) },
              colors = FilterChipDefaults.filterChipColors(
                selectedContainerColor = ApexCyan.copy(alpha = 0.22f),
                selectedLabelColor = ApexCyan,
              ),
              modifier = Modifier
                .weight(1f)
                .testTag("pad_mode_${mode.name.lowercase()}"),
            )
          }
        }

        // Opacity slider
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text(
            text = stringResource(R.string.settings_pad_opacity),
            style = MaterialTheme.typography.labelLarge,
            color = MutedSlate,
          )
          Text(
            text = "${(uiState.padOpacity * 100).roundToInt()}%",
            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
            color = ApexCyan,
          )
        }
        Slider(
          value = uiState.padOpacity,
          onValueChange = onOpacityChange,
          valueRange = 0.30f..1.0f,
          colors = SliderDefaults.colors(
            thumbColor = ApexCyan,
            activeTrackColor = ApexCyan,
          ),
          modifier = Modifier.testTag("pad_opacity_slider"),
        )

        // Haptic feedback switch
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text(
            text = stringResource(R.string.settings_haptics),
            style = MaterialTheme.typography.bodyLarge,
            color = CrispWhite,
          )
          Switch(
            checked = uiState.hapticsEnabled,
            onCheckedChange = onHapticsChange,
            colors = SwitchDefaults.colors(
              checkedThumbColor = MidnightAsphalt,
              checkedTrackColor = ApexCyan,
            ),
            modifier = Modifier.testTag("haptics_switch"),
          )
        }

        // Direct Pad Layout Editor entry
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Button(
            onClick = onStartPadLayoutEdit,
            colors = ButtonDefaults.buttonColors(
              containerColor = ApexCyan,
              contentColor = MidnightAsphalt,
            ),
            modifier = Modifier
              .weight(1f)
              .testTag("dialog_edit_pad_layout_btn"),
          ) {
            Text(
              text = stringResource(R.string.settings_edit_layout),
              fontWeight = FontWeight.Bold,
              maxLines = 1,
            )
          }
          OutlinedButton(
            onClick = onResetPadLayout,
            modifier = Modifier.testTag("dialog_reset_pad_layout_btn"),
          ) {
            Text(text = stringResource(R.string.settings_reset_layout), maxLines = 1)
          }
        }

        Spacer(modifier = Modifier.height(2.dp))

        // Utility row
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          OutlinedButton(
            onClick = {
              onDismiss()
              onOpenGameMenu()
            },
            modifier = Modifier
              .weight(1f)
              .testTag("dialog_open_game_menu_btn"),
          ) {
            Text(text = stringResource(R.string.settings_open_game_menu), maxLines = 1)
          }
          OutlinedButton(
            onClick = {
              onDismiss()
              onReloadGame()
            },
            modifier = Modifier.testTag("dialog_reload_btn"),
          ) {
            Text(text = stringResource(R.string.settings_reload), maxLines = 1)
          }
          OutlinedButton(
            onClick = onDismiss,
            modifier = Modifier.testTag("dialog_close_btn"),
          ) {
            Text(text = stringResource(R.string.settings_close), maxLines = 1)
          }
        }
      }
    }
  }
}
