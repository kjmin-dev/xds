package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.stateDescription

/** Semantic fill tone for [Meter]. [Auto] picks a tone from [low], [high], and [optimum]. */
enum class MeterTone {
    Auto,
    Accent,
    Success,
    Warning,
    Danger,
}

/**
 * Displays a scalar measurement within a known range with optional low, high, and optimum
 * thresholds.
 *
 * @param value Current measurement value, clamped between [min] and [max].
 * @param label Visible and accessible label for the measurement.
 * @param min Lower bound of the range (default `0f`).
 * @param max Upper bound of the range (default `100f`).
 * @param low Optional threshold below which values are considered low.
 * @param high Optional threshold above which values are considered high.
 * @param optimum Optional ideal value used with [low]/[high] when [tone] is [MeterTone.Auto].
 * @param valueLabel Optional formatted text shown beside [label] and exposed as state description.
 * @param tone Fill color tone, defaulting to [ComponentDefaults.meter] or [MeterTone.Auto].
 */
@Composable
fun Meter(
    value: Float,
    label: String,
    modifier: Modifier = Modifier,
    min: Float = 0f,
    max: Float = 100f,
    low: Float? = null,
    high: Float? = null,
    optimum: Float? = null,
    valueLabel: String? = null,
    tone: MeterTone = LocalComponentDefaults.current.meter.tone ?: MeterTone.Auto,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val safeMax = if (max > min) max else min + 1f
    val clamped = value.coerceIn(min, safeMax)
    val fraction = ((clamped - min) / (safeMax - min)).coerceIn(0f, 1f)

    val resolvedTone = resolveMeterTone(tone, clamped, min, safeMax, low, high, optimum)
    val fillColor = when (resolvedTone) {
        MeterTone.Success -> colors.statusSuccess
        MeterTone.Warning -> colors.statusWarning
        MeterTone.Danger -> colors.statusDanger
        MeterTone.Accent, MeterTone.Auto -> colors.progressFill
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clearAndSetSemantics {
                contentDescription = label
                progressBarRangeInfo = ProgressBarRangeInfo(clamped, min..safeMax)
                if (valueLabel != null) stateDescription = valueLabel
            },
        verticalArrangement = Arrangement.spacedBy(Space.s1_5),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(label, style = Typography.label, tone = TextTone.Primary)
            if (valueLabel != null) {
                Text(valueLabel, style = Typography.detail, tone = TextTone.Secondary)
            }
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(sizes.progress)
                .clip(CircleShape)
                .background(colors.progressTrack),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(fraction)
                    .background(fillColor, CircleShape),
            )
        }
    }
}

internal fun resolveMeterTone(
    tone: MeterTone,
    value: Float,
    min: Float,
    max: Float,
    low: Float?,
    high: Float?,
    optimum: Float?,
): MeterTone {
    if (tone != MeterTone.Auto) return tone
    if (low == null && high == null) return MeterTone.Accent
    val lo = (low ?: min).coerceIn(min, max)
    val hi = (high ?: max).coerceIn(lo, max)
    val opt = (optimum ?: ((min + max) / 2f)).coerceIn(min, max)
    return when {
        opt < lo -> when {
            value < lo -> MeterTone.Success
            value <= hi -> MeterTone.Warning
            else -> MeterTone.Danger
        }
        opt > hi -> when {
            value > hi -> MeterTone.Success
            value >= lo -> MeterTone.Warning
            else -> MeterTone.Danger
        }
        else -> if (value in lo..hi) MeterTone.Success else MeterTone.Warning
    }
}
