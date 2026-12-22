package acme.ui

import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/** Semantic color tone of a [BarList]. */
enum class BarListTone {
    Accent,
    Neutral,
    Success,
    Warning,
    Danger,
}

/** Row density of a [BarList]. */
enum class BarListSize {
    Sm,
    Md,
}

/** One ranked row in a [BarList]. */
@Immutable
data class BarListItem(
    val id: String,
    val label: String,
    val value: Float,
    val formattedValue: String? = null,
)

/**
 * Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
 *
 * @param label Accessible name for the bar list.
 * @param items Items rendered as proportional horizontal bars.
 * @param max Explicit upper bound for bar widths; defaults to the largest item value.
 * @param tone Semantic color tone for the bar fills.
 * @param size Row height density.
 * @param showValues Displays each item's value on the trailing edge when true.
 * @param sort Sorts items descending by value when true.
 * @param onSelect Called with the item's [BarListItem.id] when a row is pressed.
 */
@Composable
fun BarList(
    label: String,
    items: List<BarListItem>,
    modifier: Modifier = Modifier,
    max: Float? = null,
    tone: BarListTone = LocalComponentDefaults.current.barList.tone ?: BarListTone.Accent,
    size: BarListSize = LocalComponentDefaults.current.barList.size ?: BarListSize.Md,
    showValues: Boolean = true,
    sort: Boolean = false,
    onSelect: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val fillColor = when (tone) {
        BarListTone.Accent -> colors.barListFill
        BarListTone.Neutral -> colors.barListTrack
        BarListTone.Success -> colors.badgeSuccessBackground
        BarListTone.Warning -> colors.badgeWarningBackground
        BarListTone.Danger -> colors.badgeDangerBackground
    }
    val rowHeight = when (size) {
        BarListSize.Sm -> 28.dp
        BarListSize.Md -> 36.dp
    }
    val ordered = if (sort) items.sortedByDescending { it.value } else items
    val peak = max?.takeIf { it.isFinite() && it > 0f }
        ?: ordered.maxOfOrNull { if (it.value.isFinite()) it.value else 0f }?.coerceAtLeast(0f)
        ?: 0f
    val shape = RoundedCornerShape(Radius.sm)
    val labelStyle = Typography.body.resolved(colors.textPrimary)
    val valueStyle = Typography.label.resolved(colors.textPrimary).copy(fontFeatureSettings = "tnum")

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        for (item in ordered) {
            val safeValue = if (item.value.isFinite()) item.value.coerceAtLeast(0f) else 0f
            val fraction = if (peak > 0f) (safeValue / peak).coerceIn(0f, 1f) else 0f
            val displayValue = item.formattedValue ?: formatBarValue(item.value)
            val rowModifier = Modifier
                .fillMaxWidth()
                .height(rowHeight)
                .clip(shape)
                .then(
                    if (onSelect != null) {
                        Modifier
                            .focusRing(shape)
                            .clickable(role = Role.Button) { onSelect(item.id) }
                    } else {
                        Modifier
                    },
                )
            Box(
                modifier = rowModifier,
                contentAlignment = Alignment.CenterStart,
            ) {
                if (fraction > 0f) {
                    Box(
                        Modifier
                            .fillMaxWidth(fraction)
                            .fillMaxHeight()
                            .clip(shape)
                            .background(fillColor),
                    )
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = Space.s3),
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    BasicText(
                        text = item.label,
                        style = labelStyle,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (showValues) {
                        BasicText(
                            text = displayValue,
                            style = valueStyle,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

private fun formatBarValue(value: Float): String {
    if (!value.isFinite()) return "0"
    val asInt = value.toInt()
    return if (value == asInt.toFloat()) asInt.toString() else value.toString()
}
