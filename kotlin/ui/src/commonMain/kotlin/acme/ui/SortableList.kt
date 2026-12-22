package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

/** One item in a [SortableList]. */
@Immutable
data class SortableListItem(
    val id: String,
    val label: String,
    val description: String? = null,
)

/**
 * Reorderable list providing accessible move-up/move-down controls and reordering callbacks.
 */
@Composable
fun SortableList(
    label: String,
    items: List<SortableListItem>,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    moveUpLabel: String? = null,
    moveDownLabel: String? = null,
    onReorder: ((List<String>) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val upText = moveUpLabel ?: labels.moveUp
    val downText = moveDownLabel ?: labels.moveDown
    val shape = RoundedCornerShape(Radius.md)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (enabled) 1f else 0.5f)
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        items.forEachIndexed { index, item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(colors.backgroundSurface)
                    .border(Border.widthThin, colors.borderDefault, shape)
                    .padding(horizontal = Space.s3, vertical = Space.s2),
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(IconName.GripVertical, size = IconSize.Sm, color = colors.textSecondary)
                Column(modifier = Modifier.weight(1f)) {
                    Text(item.label, style = Typography.body, tone = TextTone.Primary)
                    if (item.description != null) {
                        Text(item.description, style = Typography.footnote, tone = TextTone.Secondary)
                    }
                }
                IconButton(
                    icon = IconName.ChevronUp,
                    label = upText,
                    onClick = {
                        if (index > 0) {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            val next = items.map { it.id }.toMutableList()
                            val moved = next.removeAt(index)
                            next.add(index - 1, moved)
                            onReorder?.invoke(next)
                        }
                    },
                    enabled = enabled && index > 0,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                )
                IconButton(
                    icon = IconName.ChevronDown,
                    label = downText,
                    onClick = {
                        if (index < items.lastIndex) {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            val next = items.map { it.id }.toMutableList()
                            val moved = next.removeAt(index)
                            next.add(index + 1, moved)
                            onReorder?.invoke(next)
                        }
                    },
                    enabled = enabled && index < items.lastIndex,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                )
            }
        }
    }
}
