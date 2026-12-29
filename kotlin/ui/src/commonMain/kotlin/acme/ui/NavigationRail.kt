package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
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

/**
 * One destination in a [NavigationRail].
 *
 * @param icon Drawn in a 24dp square above the label. It is told whether its destination is
 *   selected, and should draw in [LocalContentColor].
 */
@Immutable
class NavigationRailItem<T>(
    val key: T,
    val label: String,
    val icon: @Composable (selected: Boolean) -> Unit,
)

/**
 * Vertical top-level navigation along the leading edge of a tablet or unfolded screen, between
 * [TabBar] on phones and a desktop sidebar.
 *
 * @param label Names the navigation rail for assistive technology.
 * @param header Optional content pinned above the destinations, such as a brand mark or action.
 * @param footer Optional content pinned below the destinations, such as an account or settings control.
 */
@Composable
fun <T> NavigationRail(
    items: List<NavigationRailItem<T>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    header: (@Composable () -> Unit)? = null,
    footer: (@Composable () -> Unit)? = null,
    surface: Surface = Surface.Solid,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val borderWidth = Border.widthThin
    val requesters = remember(items.size) { List(items.size) { FocusRequester() } }
    var focusedIndex by remember(items.size) { mutableStateOf<Int?>(null) }
    val selectedIndex = items.indexOfFirst { it.key == selected }.takeIf { it >= 0 }
    val glassShape = RoundedCornerShape(Radius.xl)

    Column(
        modifier = modifier
            .width(sizes.sidebarRail)
            .then(
                if (surface == Surface.Glass) {
                    Modifier.glassSurface(glassShape)
                } else {
                    Modifier
                        .background(colors.tabBarBackground)
                        .endEdge(colors.tabBarBorder, borderWidth)
                },
            )
            .padding(horizontal = Space.s2, vertical = Space.s3),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        if (header != null) {
            Box(contentAlignment = Alignment.Center) { header() }
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .semantics {
                    if (label != null) contentDescription = label
                    collectionInfo = CollectionInfo(rowCount = items.size, columnCount = 1)
                }
                .selectableGroup()
                .onPreviewKeyEvent { event ->
                    if (
                        event.type != KeyEventType.KeyDown ||
                        items.isEmpty() ||
                        event.isCtrlPressed ||
                        event.isAltPressed ||
                        event.isMetaPressed
                    ) {
                        return@onPreviewKeyEvent false
                    }
                    val step = when (event.key) {
                        Key.DirectionDown -> FocusStep.Next
                        Key.DirectionUp -> FocusStep.Previous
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
            verticalArrangement = Arrangement.spacedBy(Space.s1),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            items.forEachIndexed { index, item ->
                NavigationRailEntry(
                    item = item,
                    selected = item.key == selected,
                    surface = surface,
                    modifier = Modifier
                        .focusRequester(requesters[index])
                        .focusProperties { canFocus = index == (focusedIndex ?: selectedIndex ?: 0) }
                        .onFocusChanged { if (it.isFocused) focusedIndex = index }
                        .semantics {
                            collectionItemInfo = CollectionItemInfo(
                                rowIndex = index,
                                rowSpan = 1,
                                columnIndex = 0,
                                columnSpan = 1,
                            )
                        },
                    onClick = {
                        focusedIndex = index
                        onSelect(item.key)
                    },
                )
            }
        }
        if (footer != null) {
            Spacer(Modifier.weight(1f))
            Box(contentAlignment = Alignment.Center) { footer() }
        }
    }
}

/** A line on the side that faces the content. */
internal fun Modifier.endEdge(color: Color, width: Dp): Modifier = drawBehind {
    val stroke = width.toPx()
    val x = if (layoutDirection == LayoutDirection.Ltr) size.width - stroke / 2f else stroke / 2f
    drawLine(color, Offset(x, 0f), Offset(x, size.height), strokeWidth = stroke)
}

@Composable
private fun <T> NavigationRailEntry(
    item: NavigationRailItem<T>,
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
    val shape = RoundedCornerShape(Radius.lg)

    val fill = when {
        selected && pressed -> colors.accentSubtlePressed
        selected && hovered -> colors.accentSubtleHover
        selected -> colors.tabBarSelectedBackground
        pressed -> colors.buttonGhostBackgroundPressed
        hovered -> colors.buttonGhostBackgroundHover
        else -> Color.Transparent
    }
    val contentColor = when {
        selected -> colors.tabBarTextSelected
        surface == Surface.Glass -> colors.glassForeground
        else -> colors.tabBarText
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minWidth = sizes.targetMin, minHeight = sizes.targetMin)
            .focusRing(shape)
            // The pill fill marks the selected destination so selection does not depend on color.
            .then(if (fill != Color.Transparent) Modifier.background(fill, shape) else Modifier)
            .selectable(
                selected = selected,
                interactionSource = interactions,
                indication = null,
                role = Role.Tab,
                onClick = onClick,
            )
            .padding(horizontal = Space.s1_5, vertical = Space.s1_5),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Space.s0_5),
        ) {
            Box(Modifier.size(sizes.iconLg), contentAlignment = Alignment.Center) {
                CompositionLocalProvider(LocalContentColor provides contentColor) {
                    item.icon(selected)
                }
            }
            BasicText(
                text = item.label,
                style = Typography.footnote.resolved(contentColor),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
        }
    }
}
