package acme.ui

import acme.tokens.Motion
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.clearAndSetSemantics

/** Semantic color tone for [StatusDot]. */
enum class StatusDotTone {
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
}

/** Diameter size of a [StatusDot]. */
enum class StatusDotSize {
    Sm,
    Md,
    Lg,
}

/**
 * Compact semantic status indicator dot with optional reduced-motion-aware pulse and text label.
 *
 * @param tone Semantic color of the dot, defaulting to [ComponentDefaults.statusDot] or [StatusDotTone.Neutral].
 * @param size Dot diameter, defaulting to [ComponentDefaults.statusDot] or [StatusDotSize.Md].
 * @param pulse Animates a pulsing halo around the dot unless reduced motion is active.
 * @param label Optional visible status text shown beside the dot.
 */
@Composable
fun StatusDot(
    modifier: Modifier = Modifier,
    tone: StatusDotTone = LocalComponentDefaults.current.statusDot.tone ?: StatusDotTone.Neutral,
    size: StatusDotSize = LocalComponentDefaults.current.statusDot.size ?: StatusDotSize.Md,
    pulse: Boolean = false,
    label: String? = null,
) {
    val colors = LocalColors.current
    val reduced = LocalReducedMotion.current
    val dotColor = when (tone) {
        StatusDotTone.Neutral -> colors.textTertiary
        StatusDotTone.Accent -> colors.accentDefault
        StatusDotTone.Success -> colors.statusSuccess
        StatusDotTone.Warning -> colors.statusWarning
        StatusDotTone.Danger -> colors.statusDanger
    }
    val diameter = when (size) {
        StatusDotSize.Sm -> Space.s1_5
        StatusDotSize.Md -> Space.s2
        StatusDotSize.Lg -> Space.s2_5
    }

    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(Space.s2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(diameter)
                .then(if (label != null) Modifier.clearAndSetSemantics {} else Modifier),
            contentAlignment = Alignment.Center,
        ) {
            if (pulse && !reduced) {
                val transition = rememberInfiniteTransition()
                val progress by transition.animateFloat(
                    initialValue = 0f,
                    targetValue = 1f,
                    animationSpec = infiniteRepeatable(
                        animation = tween(durationMillis = Motion.durationPulse, easing = LinearEasing),
                        repeatMode = RepeatMode.Restart,
                    ),
                )
                Box(
                    Modifier
                        .size(diameter)
                        .graphicsLayer {
                            val scale = 1f + progress * 1.2f
                            scaleX = scale
                            scaleY = scale
                            alpha = (1f - progress) * 0.55f
                        }
                        .background(dotColor, CircleShape),
                )
            }
            Box(Modifier.size(diameter).background(dotColor, CircleShape))
        }
        if (label != null) {
            Text(label, style = Typography.detail, tone = TextTone.Primary)
        }
    }
}
