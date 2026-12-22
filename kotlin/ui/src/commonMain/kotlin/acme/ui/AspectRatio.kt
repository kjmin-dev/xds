package acme.ui

import acme.tokens.Radius
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip

/** Semantic aspect ratio presets for [AspectRatio]. */
enum class AspectRatioValue(internal val value: Float) {
    Ratio1x1(1f),
    Ratio4x3(4f / 3f),
    Ratio16x9(16f / 9f),
    Ratio21x9(21f / 9f),
    Ratio3x4(3f / 4f),
}

/** Constrains child media or layout content to a semantic aspect ratio. */
@Composable
fun AspectRatio(
    modifier: Modifier = Modifier,
    ratio: AspectRatioValue = LocalComponentDefaults.current.aspectRatio.ratio ?: AspectRatioValue.Ratio16x9,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(ratio.value)
            .clip(RoundedCornerShape(Radius.md)),
    ) {
        content()
    }
}
