package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.LocalTheme
import acme.tokens.Radius
import acme.tokens.Sizes
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

// The generated tokens list the colors but not these, so they are written out here.
@Composable
private fun spaces() = listOf(
    "0.5" to Space.s0_5, "1" to Space.s1, "1.5" to Space.s1_5, "2" to Space.s2, "2.5" to Space.s2_5,
    "3" to Space.s3, "4" to Space.s4, "5" to Space.s5, "6" to Space.s6, "8" to Space.s8,
    "10" to Space.s10, "12" to Space.s12, "16" to Space.s16,
)
@Composable
private fun radii() = listOf(
    "sm" to Radius.sm, "md" to Radius.md, "lg" to Radius.lg, "xl" to Radius.xl, "full" to Radius.full,
)

@Composable
internal fun SizesSection(colors: Colors) {
    Section("Space, radius, size") {
        Samples {
            for ((name, length) in spaces()) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.size(length).background(colors.accentDefault))
                    Text(name, style = Typography.footnote, tone = TextTone.Secondary)
                }
            }
        }
        Samples {
            for ((name, radius) in radii()) {
                Box(
                    Modifier.size(48.dp).border(Border.widthThin, colors.borderStrong, RoundedCornerShape(radius)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(name, style = Typography.footnote, tone = TextTone.Secondary)
                }
            }
        }
        val used = LocalInput.current.name.lowercase()
        val theme = LocalTheme.current
        Text(
            "Body ${Typography.body.fontSize.value.toInt()}/${Typography.body.lineHeight.value.toInt()}. " +
                "Control heights: touch ${heights(theme.touch)}, pointer ${heights(theme.pointer)}. " +
                "This screen uses the $used sizes.",
            style = Typography.detail,
            tone = TextTone.Secondary,
        )
    }
}

private fun heights(sizes: Sizes): String =
    listOf(sizes.controlSm, sizes.controlMd, sizes.controlLg).joinToString("/") { it.value.toInt().toString() }
