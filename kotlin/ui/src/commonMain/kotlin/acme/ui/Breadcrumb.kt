package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics

/**
 * One place of a [Breadcrumb]'s trail.
 *
 * @param href The address the place's link opens, through [androidx.compose.ui.platform.LocalUriHandler].
 * @param onClick Called when the place's link is pressed, before [href] is opened.
 */
@Immutable
class BreadcrumbItem(
    val label: String,
    val href: String? = null,
    val onClick: (() -> Unit)? = null,
)

/**
 * Where the current screen sits in the app: the places above it, each a [Link], then the screen
 * itself, which is not a link. A long trail wraps between places, never between a place and the
 * chevron after it.
 *
 * @param items The places from the top of the app down to the current one, which is the last.
 * @param label Names the trail for accessibility services: `breadcrumb` from the closest
 *   [Labels] unless it is given.
 */
@Composable
fun Breadcrumb(
    items: List<BreadcrumbItem>,
    modifier: Modifier = Modifier,
    label: String = LocalLabels.current.breadcrumb,
) {
    val colors = LocalColors.current
    val style = Typography.detail
    // The links take the type of the text around them.
    CompositionLocalProvider(LocalTextStyle provides style) {
        FlowRow(
            modifier = modifier.semantics {
                contentDescription = label
                isTraversalGroup = true
            },
            horizontalArrangement = Arrangement.spacedBy(Space.s1),
            itemVerticalAlignment = Alignment.CenterVertically,
        ) {
            items.forEachIndexed { index, item ->
                if (index == items.lastIndex) {
                    BasicText(
                        item.label,
                        modifier = Modifier.semantics { selected = true },
                        style = style.resolved(colors.breadcrumbCurrent),
                    )
                } else {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(Space.s1),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Link(item.label, href = item.href, onClick = item.onClick)
                        Icon(
                            IconName.ChevronRight,
                            size = IconSize.Xs,
                            color = colors.breadcrumbSeparator,
                            directional = true,
                        )
                    }
                }
            }
        }
    }
}
