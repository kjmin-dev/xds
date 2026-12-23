package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.semantics

/** Semantic tone for [StatCard]'s delta indicator. */
enum class StatCardDeltaTone {
    Neutral,
    Success,
    Danger,
}

/**
 * Displays a KPI metric with a label, tabular-numeral value, optional trend delta, description,
 * and inline sparkline.
 *
 * @param label Metric name shown above the value.
 * @param value Formatted primary value rendered with tabular numerals (`tnum`).
 * @param delta Optional trend delta string (such as `"+12.4%"`).
 * @param deltaTone Semantic color tone for [delta] and the inline [sparkline].
 * @param description Optional supporting note shown below the metric.
 * @param sparkline Optional numeric series plotted with an inline [Sparkline].
 */
@Composable
fun StatCard(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    delta: String? = null,
    deltaTone: StatCardDeltaTone = StatCardDeltaTone.Neutral,
    description: String? = null,
    sparkline: List<Float>? = null,
) {
    val colors = LocalColors.current
    val deltaTextTone = when (deltaTone) {
        StatCardDeltaTone.Neutral -> TextTone.Secondary
        StatCardDeltaTone.Success -> TextTone.Success
        StatCardDeltaTone.Danger -> TextTone.Danger
    }
    val sparklineTone = when (deltaTone) {
        StatCardDeltaTone.Neutral -> SparklineTone.Accent
        StatCardDeltaTone.Success -> SparklineTone.Success
        StatCardDeltaTone.Danger -> SparklineTone.Danger
    }

    Card(
        modifier = modifier.semantics(mergeDescendants = true) {},
        variant = CardVariant.Standard,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            Text(label, style = Typography.label, tone = TextTone.Secondary)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Space.s3),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                ) {
                    BasicText(
                        text = value,
                        style = Typography.title
                            .resolved(colors.textPrimary)
                            .copy(fontFeatureSettings = "tnum"),
                        maxLines = 1,
                    )
                    if (delta != null) {
                        Text(delta, style = Typography.detail, tone = deltaTextTone)
                    }
                }
                if (!sparkline.isNullOrEmpty()) {
                    Sparkline(
                        data = sparkline,
                        label = formatNameLabel(LocalLabels.current.trend, label),
                        variant = SparklineVariant.Line,
                        tone = sparklineTone,
                    )
                }
            }
            if (description != null) {
                Text(description, style = Typography.footnote, tone = TextTone.Secondary)
            }
        }
    }
}
