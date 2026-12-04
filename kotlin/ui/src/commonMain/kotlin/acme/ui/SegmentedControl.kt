package acme.ui

import acme.tokens.Shadow
import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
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

// The gap between the track's edge and the segments.
private val Inset: Dp
    @Composable @ReadOnlyComposable get() = Space.s0_5

/**
 * A choice of one among a few, all visible at once: a view mode, a period. Each option is a
 * value and the label shown for it.
 *
 * @param fullWidth Stretches to the width of its container. Without it the segments are as wide
 *   as the longest label.
 * @param label Names the group of choices for a screen reader.
 */
@Composable
fun <T> SegmentedControl(
    options: List<Pair<T, String>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    fullWidth: Boolean = false,
    label: String? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val requesters = remember(options.size) { List(options.size) { FocusRequester() } }
    var focusedIndex by remember(options.size) { mutableStateOf<Int?>(null) }
    val selectedIndex = options.indexOfFirst { it.first == selected }.takeIf { it >= 0 }
    // The segments sit inside the track's corners, so their radius is smaller by the inset.
    val segment = RoundedCornerShape(Radius.md - Inset)
    Row(
        modifier = modifier
            // Every segment takes an equal share. Measured at its widest, that share is the
            // longest label's width.
            .then(if (fullWidth) Modifier.fillMaxWidth() else Modifier.width(IntrinsicSize.Max))
            // A minimum, not a fixed height: labels grow with the system's text size, while
            // IntrinsicSize.Min keeps every segment matching the tallest one without stretching.
            .heightIn(min = sizes.controlMd)
            .height(IntrinsicSize.Min)
            .background(colors.segmentedTrack, RoundedCornerShape(Radius.md))
            .padding(Inset)
            .semantics {
                if (label != null) contentDescription = label
                collectionInfo = CollectionInfo(rowCount = 1, columnCount = options.size)
            }
            .selectableGroup()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown || options.isEmpty()) return@onPreviewKeyEvent false
                val step = when (event.key) {
                    Key.DirectionRight -> if (rtl) FocusStep.Previous else FocusStep.Next
                    Key.DirectionLeft -> if (rtl) FocusStep.Next else FocusStep.Previous
                    Key.MoveHome -> FocusStep.First
                    Key.MoveEnd -> FocusStep.Last
                    else -> return@onPreviewKeyEvent false
                }
                val current = focusedIndex ?: selectedIndex
                val next = moveIndex(current, options.size, step) ?: return@onPreviewKeyEvent false
                focusedIndex = next
                onSelect(options[next].first)
                requesters[next].requestFocus()
                true
            },
    ) {
        options.forEachIndexed { index, (value, optionLabel) ->
            val isSelected = value == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .focusRing(segment)
                    .then(
                        // Raised: a hairline and a faint shadow set the chosen segment apart
                        // from the track, together with its darker label.
                        if (isSelected) {
                            Modifier
                                .shadow(Shadow.subtle, segment)
                                .background(colors.segmentedSelectedBackground, segment)
                                .border(Border.widthThin, colors.segmentedSelectedBorder, segment)
                        } else {
                            Modifier
                        },
                    )
                    .focusRequester(requesters[index])
                    .focusProperties { canFocus = index == (focusedIndex ?: selectedIndex ?: 0) }
                    .onFocusChanged { if (it.isFocused) focusedIndex = index }
                    .semantics {
                        collectionItemInfo = CollectionItemInfo(rowIndex = 0, rowSpan = 1, columnIndex = index, columnSpan = 1)
                    }
                    .selectable(
                        selected = isSelected,
                        interactionSource = null,
                        indication = null,
                        role = Role.RadioButton,
                        onClick = {
                            focusedIndex = index
                            onSelect(value)
                        },
                    )
                    .padding(horizontal = Space.s3),
                contentAlignment = Alignment.Center,
            ) {
                BasicText(
                    text = optionLabel,
                    style = Typography.label.resolved(
                        if (isSelected) colors.segmentedSelectedText else colors.segmentedText,
                    ),
                    overflow = TextOverflow.Ellipsis,
                    maxLines = 1,
                )
            }
        }
    }
}
