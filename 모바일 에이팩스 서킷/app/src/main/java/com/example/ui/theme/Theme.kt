package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val ApexDarkColorScheme = darkColorScheme(
  primary = ApexCyan,
  onPrimary = MidnightAsphalt,
  primaryContainer = ApexCyanDark,
  onPrimaryContainer = CrispWhite,
  secondary = ThrottleGreen,
  onSecondary = MidnightAsphalt,
  secondaryContainer = ThrottleGreenDark,
  onSecondaryContainer = CrispWhite,
  tertiary = DriftAmber,
  onTertiary = MidnightAsphalt,
  error = ApexRed,
  onError = CrispWhite,
  background = MidnightAsphalt,
  onBackground = CrispWhite,
  surface = CockpitSurface,
  onSurface = CrispWhite,
  surfaceVariant = CockpitSurfaceElevated,
  onSurfaceVariant = MutedSlate,
  outline = CockpitOutline,
)

@Composable
fun MyApplicationTheme(
  content: @Composable () -> Unit,
) {
  MaterialTheme(
    colorScheme = ApexDarkColorScheme,
    typography = Typography,
    content = content,
  )
}
