package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics

enum class StepsLayout {
    Horizontal,
    Vertical,
}

@Immutable
class StepItem(
    val value: String,
    val label: String,
    val description: String? = null,
    val completed: Boolean = false,
    val disabled: Boolean = false,
    val error: String? = null,
)

@Composable
fun Steps(
    label: String,
    steps: List<StepItem>,
    value: String?,
    modifier: Modifier = Modifier,
    onValueChange: ((String) -> Unit)? = null,
    layout: StepsLayout = LocalComponentDefaults.current.steps.layout ?: StepsLayout.Horizontal,
    completedLabel: String? = null,
) {
    require(
        steps.map { it.value }.distinct().size == steps.size &&
            (value == null || steps.any { it.value == value })
    )
    val labels = LocalLabels.current
    val group = modifier.semantics {
        contentDescription = label
        collectionInfo =
            CollectionInfo(
                if (layout == StepsLayout.Vertical) steps.size else 1,
                if (layout == StepsLayout.Horizontal) steps.size else 1,
            )
    }
    val content: @Composable () -> Unit = {
        steps.forEachIndexed { index, item ->
            StepRow(
                item,
                index,
                layout,
                value == item.value,
                completedLabel ?: labels.stepCompleted,
                onValueChange,
            )
        }
    }
    if (layout == StepsLayout.Horizontal)
        FlowRow(
            group,
            horizontalArrangement = Arrangement.spacedBy(Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s4),
        ) {
            content()
        }
    else Column(group, verticalArrangement = Arrangement.spacedBy(Space.s4)) { content() }
}

@Composable
private fun StepRow(
    item: StepItem,
    index: Int,
    layout: StepsLayout,
    current: Boolean,
    completedLabel: String,
    onChange: ((String) -> Unit)?,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactive =
        if (onChange == null) Modifier
        else
            Modifier.defaultMinSize(minWidth = sizes.targetMin, minHeight = sizes.targetMin)
                .focusRing(RoundedCornerShape(Radius.sm))
                .clickable(
                    enabled = !item.disabled,
                    role = Role.Button,
                ) {
                    onChange(item.value)
                }
    Row(
        modifier =
            interactive.semantics {
                selected = current
                collectionItemInfo =
                    CollectionItemInfo(
                        rowIndex = if (layout == StepsLayout.Vertical) index else 0,
                        rowSpan = 1,
                        columnIndex = if (layout == StepsLayout.Horizontal) index else 0,
                        columnSpan = 1,
                    )
                item.error?.let { error(it) }
            },
        horizontalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        Box(
            Modifier.size(sizes.controlMd)
                .border(
                    if (current) Border.widthThick else Border.widthThin,
                    if (current) colors.borderFocus else colors.borderStrong,
                    CircleShape,
                ),
            contentAlignment = Alignment.Center,
        ) {
            if (item.completed && item.error == null) {
                Icon(IconName.Check, size = IconSize.Sm, color = colors.textPrimary)
            } else Text(
                if (item.error != null) "!" else "${index + 1}",
                style = Typography.body,
                tone = TextTone.Primary,
            )
        }
        Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
            Text(
                item.label,
                style = Typography.label,
                tone = if (item.disabled) TextTone.Secondary else TextTone.Primary,
            )
            if (item.completed && item.error == null)
                Text(completedLabel, style = Typography.detail, tone = TextTone.Secondary)
            item.description?.let { Text(it, style = Typography.detail, tone = TextTone.Secondary) }
            item.error?.let { Text(it, style = Typography.detail, tone = TextTone.Danger) }
        }
    }
}
