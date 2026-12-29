package acme.ui

import acme.tokens.Border
import acme.tokens.Focus
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/**
 * One place of a [Sidebar].
 *
 * @param icon One made of closed shapes: it is drawn filled for the current place.
 * @param count How many things the place holds, at the end of its row. Zero or less shows none.
 */
@Immutable
data class SidebarItem<T>(
    val value: T,
    val label: String,
    val icon: IconName,
    val count: Int = 0,
)

/**
 * A group of places of a [Sidebar].
 *
 * @param title Shown above the places; a hairline takes its place while the sidebar is collapsed.
 */
@Immutable
data class SidebarSection<T>(
    val items: List<SidebarItem<T>>,
    val title: String? = null,
)

/** What an [AppShell] says to the [Sidebar] in it, and hears from it. */
internal class ShellSlot(val drawer: Boolean = false) {
    /** Whether the slot is as narrow as a rail. Read as it is laid out, in the frame it is set. */
    var collapsed by mutableStateOf(false)
}

internal val LocalShellSlot = compositionLocalOf<ShellSlot?> { null }

// How many things a place holds, not how many are waiting, so it is a number and no red badge.
private const val MaxCount = 99

/**
 * The top-level places of an app beside its content, where a tablet, an unfolded screen or a
 * window has the room. The current one is tinted, its title heavier and its icon filled, so the
 * place does not depend on the tint alone. The places scroll when there are more than fit; the
 * header and the footer stay.
 *
 * Give it to the `sidebar` of an [AppShell], which draws it beside the content of an expanded
 * shell and in the drawer of a compact one, or give it a height of its own.
 *
 * @param label Names the navigation for assistive technology.
 * @param collapsed Icons alone, as narrow as a rail. The app decides when, and holds the state.
 * @param header At the top, such as the app's name. It has to fit the rail itself while collapsed.
 * @param footer At the bottom, such as an account row, which has to fit the rail as the header.
 */
@Composable
fun <T> Sidebar(
    sections: List<SidebarSection<T>>,
    selected: T,
    onSelect: (T) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    collapsed: Boolean = false,
    header: (@Composable () -> Unit)? = null,
    footer: (@Composable () -> Unit)? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val slot = LocalShellSlot.current
    val inDrawer = slot?.drawer == true
    if (slot != null) {
        SideEffect { slot.collapsed = collapsed }
        DisposableEffect(slot) { onDispose { slot.collapsed = false } }
    }
    val edge = Modifier.endEdge(colors.sidebarBorder, Border.widthThin)

    Column(
        modifier = modifier
            .semantics {
                contentDescription = label
                isTraversalGroup = true
            }
            .then(
                when {
                    collapsed -> Modifier.width(sizes.sidebarRail)
                    slot != null -> Modifier.fillMaxWidth()
                    else -> Modifier.width(sizes.sidebar)
                },
            )
            .fillMaxHeight()
            // The drawer has a surface and a padding, and both slots of a shell have an edge.
            .then(if (inDrawer) Modifier else Modifier.background(colors.sidebarBackground))
            .then(if (slot == null) edge else Modifier)
            .then(if (inDrawer) Modifier else Modifier.padding(Space.s2)),
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        if (header != null) Box { header() }
        Column(
            Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                // The scroll clips what is above the first place and under the last: a focus ring.
                .padding(vertical = Focus.offset + Focus.width)
                .semantics {
                    collectionInfo = CollectionInfo(rowCount = sections.sumOf { it.items.size }, columnCount = 1)
                },
        ) {
            var row = 0
            sections.forEachIndexed { index, section ->
                SidebarHeading(section.title, first = index == 0, collapsed = collapsed)
                for (item in section.items) {
                    val place = CollectionItemInfo(rowIndex = row++, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                    key(item.value) {
                        SidebarPlace(item, item.value == selected, collapsed, place) { onSelect(item.value) }
                    }
                }
            }
        }
        if (footer != null) Box { footer() }
    }
}

/** What stands above a section: its title, or in the rail a line between two of them. */
@Composable
private fun SidebarHeading(title: String?, first: Boolean, collapsed: Boolean) {
    val colors = LocalColors.current
    if (collapsed) {
        if (first) return
        Box(
            Modifier
                .padding(horizontal = Space.s2, vertical = Space.s2)
                .fillMaxWidth()
                .height(Border.widthThin)
                .background(colors.sidebarBorder),
        )
    } else {
        Column(Modifier.padding(top = if (first) 0.dp else Space.s4)) {
            if (title != null) {
                BasicText(
                    title,
                    Modifier
                        .padding(start = Space.s2, end = Space.s2, bottom = Space.s1)
                        .semantics { heading() },
                    style = Typography.footnote.resolved(colors.sidebarSectionTitle),
                )
            }
        }
    }
}

@Composable
private fun <T> SidebarPlace(
    item: SidebarItem<T>,
    current: Boolean,
    collapsed: Boolean,
    place: CollectionItemInfo,
    onClick: () -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val shape = RoundedCornerShape(Radius.md)
    val fill = when {
        current && (pressed || hovered) -> colors.listRowBackgroundSelectedHover
        current -> colors.listRowBackgroundSelected
        pressed -> colors.listRowBackgroundPressed
        hovered -> colors.listRowBackgroundHover
        else -> Color.Transparent
    }
    // Under a pointer it is a compact list row, as on the other clients that have one.
    val label = when {
        LocalInput.current == Input.Pointer -> if (current) Typography.label else Typography.detail
        current -> Typography.bodyStrong
        else -> Typography.body
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = maxOf(sizes.listRowCompact, sizes.targetMin))
            .focusRing(shape)
            .background(fill, shape)
            .semantics {
                collectionItemInfo = place
                if (current) selected = true
                if (collapsed) contentDescription = item.label
            }
            .clickable(
                interactionSource = interactions,
                indication = null,
                role = Role.Button,
                onClick = onClick,
            )
            .then(if (collapsed) Modifier else Modifier.padding(horizontal = Space.s4, vertical = Space.s1)),
        horizontalArrangement = if (collapsed) Arrangement.Center else Arrangement.spacedBy(Space.s3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            item.icon,
            size = IconSize.Md,
            color = if (current) colors.textPrimary else colors.textSecondary,
            filled = current,
        )
        if (collapsed) return@Row
        BasicText(
            item.label,
            Modifier.weight(1f),
            style = label.resolved(colors.textPrimary),
        )
        if (item.count > 0) {
            BasicText(
                if (item.count > MaxCount) "$MaxCount+" else "${item.count}",
                style = Typography.detail.copy(fontFeatureSettings = "tnum").resolved(colors.textSecondary),
            )
        }
    }
}
