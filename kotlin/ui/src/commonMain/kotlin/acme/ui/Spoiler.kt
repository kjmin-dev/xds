package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/**
 * Clamps long text or content to a line limit with a Show more / Show less toggle button.
 */
@Composable
fun Spoiler(
    label: String,
    modifier: Modifier = Modifier,
    maxLines: Int = 3,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    expandLabel: String? = null,
    collapseLabel: String? = null,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val labels = LocalLabels.current
    var internalExpanded by remember { mutableStateOf(defaultExpanded) }
    val isExpanded = expanded ?: internalExpanded
    val toggleLabel = if (isExpanded) {
        collapseLabel ?: labels.showLess
    } else {
        expandLabel ?: labels.showMore
    }
    val collapsedHeight = (maxLines.coerceAtLeast(1) * 24).dp

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (isExpanded) {
                        Modifier
                    } else {
                        Modifier.heightIn(max = collapsedHeight).clipToBounds()
                    },
                ),
        ) {
            content()
        }

        Button(
            label = toggleLabel,
            onClick = {
                val next = !isExpanded
                if (expanded == null) internalExpanded = next
                onExpandedChange?.invoke(next)
            },
            variant = ButtonVariant.Ghost,
            size = ControlSize.Sm,
        )
    }
}
