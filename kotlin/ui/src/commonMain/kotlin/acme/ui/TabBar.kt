package acme.ui

import acme.tokens.Border
import acme.tokens.Space
import acme.tokens.Shadow
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection

// The gap between the capsule's edge and the items.
private val Inset: Dp
    @Composable @ReadOnlyComposable get() = Space.s1

/**
 * One destination in a [TabBar].
 *
 * @param icon Drawn in a 24dp square above the label. It is told whether its tab is selected,
 *   and should draw in [LocalContentColor].
 */
@Immutable
class TabItem<T>(
    val key: T,
    val label: String,
    val icon: @Composable (selected: Boolean) -> Unit,
)

/**
 * The bar that switches between the app's main places: a capsule that floats over the bottom of
 * the screen. The caller gives it its margins, at the sides and below it, above the bottom safe
 * area.
 *
 * @param label Names the tab bar for a screen reader.
 */
@Composable
fun <T> TabBar(
    items: List<TabItem<T>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    surface: Surface = Surface.Solid,
    label: String? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val requesters = remember(items.size) { List(items.size) { FocusRequester() } }
    var focusedIndex by remember(items.size) { mutableStateOf<Int?>(null) }
    val selectedIndex = items.indexOfFirst { it.key == selected }.takeIf { it >= 0 }
    Row(
        modifier = modifier
            .fillMaxWidth()
            // A minimum, not a fixed height: labels grow with the system's text size, while
            // IntrinsicSize.Min keeps every tab matching the tallest one without stretching.
            .heightIn(min = sizes.bar + Inset * 2)
            .height(IntrinsicSize.Min)
            .then(
                if (surface == Surface.Glass) Modifier.glassSurface(CircleShape)
                else Modifier.shadow(Shadow.raised, CircleShape)
                    .background(colors.tabBarBackground, CircleShape)
                    .border(Border.widthThin, colors.tabBarBorder, CircleShape),
            )
            .padding(Inset)
            .semantics {
                if (label != null) contentDescription = label
                collectionInfo = CollectionInfo(rowCount = 1, columnCount = items.size)
            }
            .selectableGroup()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown || items.isEmpty()) return@onPreviewKeyEvent false
                val step = when (event.key) {
                    Key.DirectionRight -> if (rtl) FocusStep.Previous else FocusStep.Next
                    Key.DirectionLeft -> if (rtl) FocusStep.Next else FocusStep.Previous
                    Key.MoveHome -> FocusStep.First
                    Key.MoveEnd -> FocusStep.Last
                    else -> return@onPreviewKeyEvent false
                }
                val current = focusedIndex ?: selectedIndex
                val next = moveIndex(current, items.size, step) ?: return@onPreviewKeyEvent false
                focusedIndex = next
                onSelect(items[next].key)
                requesters[next].requestFocus()
                true
            },
    ) {
        items.forEachIndexed { index, item ->
            TabBarItem(
                item = item,
                selected = item.key == selected,
                surface = surface,
                modifier = Modifier
                    .focusRequester(requesters[index])
                    .focusProperties { canFocus = index == (focusedIndex ?: selectedIndex ?: 0) }
                    .onFocusChanged { if (it.isFocused) focusedIndex = index }
                    .semantics {
                        collectionItemInfo = CollectionItemInfo(rowIndex = 0, rowSpan = 1, columnIndex = index, columnSpan = 1)
                    },
                onClick = {
                    focusedIndex = index
                    onSelect(item.key)
                },
            )
        }
    }
}

@Composable
private fun <T> RowScope.TabBarItem(
    item: TabItem<T>,
    selected: Boolean,
    surface: Surface,
    modifier: Modifier,
    onClick: () -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val fill = when {
        selected && pressed -> colors.accentSubtlePressed
        selected && hovered -> colors.accentSubtleHover
        selected -> colors.tabBarSelectedBackground
        pressed -> colors.buttonGhostBackgroundPressed
        hovered -> colors.buttonGhostBackgroundHover
        else -> Color.Transparent
    }
    val color = when {
        selected -> colors.tabBarTextSelected
        surface == Surface.Glass -> colors.glassForeground
        else -> colors.tabBarText
    }
    Box(
        modifier = modifier
            .weight(1f)
            .fillMaxHeight()
            .focusRing(CircleShape)
            // The pill's shape marks the selected tab, so color is not the only signal.
            .then(if (fill != Color.Transparent) Modifier.background(fill, CircleShape) else Modifier)
            .selectable(
                selected = selected,
                interactionSource = interactions,
                indication = null,
                role = Role.Tab,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(sizes.iconLg), contentAlignment = Alignment.Center) {
                CompositionLocalProvider(LocalContentColor provides color) { item.icon(selected) }
            }
            BasicText(
                text = item.label,
                style = Typography.footnote.resolved(color),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
        }
    }
}
