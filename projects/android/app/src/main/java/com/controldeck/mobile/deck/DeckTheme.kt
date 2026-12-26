package com.controldeck.mobile.deck

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp

private val dark = darkColorScheme(
    primary = Color(0xFFD7DADF), onPrimary = Color(0xFF202124),
    background = Color(0xFF2D2E31), onBackground = Color(0xFFF4F4F4),
    surface = Color(0xFF383A3E), onSurface = Color(0xFFF4F4F4),
    surfaceVariant = Color(0xFF484A50), onSurfaceVariant = Color(0xFFC4C6CB),
    surfaceContainerLowest = Color(0xFF242528), surfaceContainerLow = Color(0xFF313236),
    surfaceContainer = Color(0xFF383A3E), surfaceContainerHigh = Color(0xFF3B3D41),
    surfaceContainerHighest = Color(0xFF4B4D52), outline = Color(0xFF989AA1), outlineVariant = Color(0xFF595B60),
)

private val panelShape = RoundedCornerShape(12.dp)
private val tileShape = RoundedCornerShape(9.dp)
private val lightTileShape = RoundedCornerShape(7.dp)

internal fun Modifier.deckPanel(light: Boolean, inset: Boolean = false): Modifier {
    if (light) return this
    val fill = if (inset) dark.surfaceContainerLowest else Color.White.copy(alpha = .06f)
    return shadow(if (inset) 0.dp else 3.dp, panelShape, clip = true)
        .background(fill)
        .border(1.dp, Color.White.copy(alpha = if (inset) .06f else .11f), panelShape)
        .padding(horizontal = 6.dp, vertical = if (inset) 5.dp else 0.dp)
}

internal fun Modifier.deckKeySurface(
    light: Boolean, fill: Color, outline: Color, active: Boolean = false, pressed: Boolean = false,
): Modifier {
    val shape = if (light) lightTileShape else tileShape
    val face = if (light || pressed) clip(shape) else shadow(4.dp, shape, clip = true)
    return face.background(fill).border(if (active) 2.dp else 1.dp, outline, shape)
}

private val light = lightColorScheme(
    primary = Color(0xFF126F59), onPrimary = Color.White,
    background = Color(0xFFF3F5F7), onBackground = Color(0xFF171717),
    surface = Color.White, onSurface = Color(0xFF152730),
    onSurfaceVariant = Color(0xFF4C626C), outlineVariant = Color(0xFFD7DCE2),
)

@Composable
internal fun DeckTheme(colors: ColorScheme, content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colors) {
        CompositionLocalProvider(LocalContentColor provides colors.onBackground, content = content)
    }
}

internal fun parseAccent(value: String): Color = runCatching {
    Color(android.graphics.Color.parseColor(value)).copy(alpha = 1f)
}.getOrDefault(dark.primary)

internal fun deckColors(preferences: LocalPreferences): ColorScheme {
    val base = if (preferences.light) light else dark
    val accent = readableAccent(parseAccent(preferences.accent), base.background, preferences.light)
    val onAccent = if (accent.luminance() > .179f) Color.Black else Color.White
    val subtle = lerp(base.surface, accent, if (preferences.light) .15f else .23f)
    return base.copy(primary = accent, onPrimary = onAccent, secondary = accent, onSecondary = onAccent,
        tertiary = accent, onTertiary = onAccent, primaryContainer = subtle, onPrimaryContainer = base.onSurface,
        secondaryContainer = subtle, onSecondaryContainer = base.onSurface, surfaceTint = accent,
        inversePrimary = readableAccent(parseAccent(preferences.accent), base.inverseSurface, !preferences.light))
}

internal fun readableAccent(accent: Color, background: Color, darken: Boolean): Color {
    var result = accent
    val lightness = background.luminance()
    val destination = if (darken) Color.Black else Color.White
    repeat(25) {
        val foreground = result.luminance()
        val contrast = (maxOf(lightness, foreground) + .05f) / (minOf(lightness, foreground) + .05f)
        if (contrast >= 4.5f) return result
        result = lerp(result, destination, .15f)
    }
    return destination
}
