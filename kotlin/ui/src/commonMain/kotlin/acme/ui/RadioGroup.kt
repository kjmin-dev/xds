package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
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
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection

/**
 * One option of a [RadioGroup].
 *
 * @param description A second line under the label.
 * @param enabled False shows the option, and neither a press nor a key chooses it.
 */
@Immutable
class RadioOption<T>(
    val value: T,
    val label: String,
    val description: String? = null,
    val enabled: Boolean = true,
)

/**
 * One choice among a few, sent later with the form it belongs to, like a [Checkbox]. For a
 * choice of two to four that takes effect at once, a [SegmentedControl] is the usual pick.
 *
 * @param label The group's legend, shown above the options. A screen reader names the group
 *   with it.
 * @param value The `value` of the chosen option, or null while none is chosen.
 * @param enabled False disables the whole group.
 * @param error What is wrong and how to fix it, under the options. Read out when it appears.
 */
@Composable
fun <T> RadioGroup(
    label: String,
    options: List<RadioOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    error: String? = null,
) {
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val requesters = remember(options.size) { List(options.size) { FocusRequester() } }
    var focusedIndex by remember(options.size) { mutableStateOf<Int?>(null) }
    val selectedIndex = options.indexOfFirst { it.value == value }.takeIf { it >= 0 }
    val stops = options.map { it.enabled }
    // Where Tab enters the group: a disabled choice does not take the focus. Asked for each time,
    // since the keys move the focus in the frame in which they move the choice.
    fun stop(): Int = listOf(focusedIndex, selectedIndex).firstOrNull { it != null && stops[it] } ?: stops.indexOf(true)
    Column(modifier, verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        // The group carries the legend for a screen reader, which would otherwise hear it twice.
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        Column(
            modifier = Modifier
                .semantics {
                    desktopAccessibleDescription(label, error = error)
                    if (error != null) error(error)
                    collectionInfo = CollectionInfo(rowCount = options.size, columnCount = 1)
                }
                .selectableGroup()
                .onPreviewKeyEvent { event ->
                    if (!enabled || event.type != KeyEventType.KeyDown || options.isEmpty()) {
                        return@onPreviewKeyEvent false
                    }
                    val step = when (event.key) {
                        Key.DirectionDown -> FocusStep.Next
                        Key.DirectionUp -> FocusStep.Previous
                        Key.DirectionRight -> if (rtl) FocusStep.Previous else FocusStep.Next
                        Key.DirectionLeft -> if (rtl) FocusStep.Next else FocusStep.Previous
                        Key.MoveHome -> FocusStep.First
                        Key.MoveEnd -> FocusStep.Last
                        else -> return@onPreviewKeyEvent false
                    }
                    val current = focusedIndex ?: selectedIndex
                    val next = moveEnabledIndex(current, stops, step) ?: return@onPreviewKeyEvent false
                    focusedIndex = next
                    onValueChange(options[next].value)
                    requesters[next].requestFocus()
                    true
                },
            verticalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            options.forEachIndexed { index, option ->
                Radio(
                    option = option,
                    selected = option.value == value,
                    enabled = enabled && option.enabled,
                    error = error,
                    modifier = Modifier
                        .focusRequester(requesters[index])
                        // Roving tabindex: Tab enters the group at a single stop (the selected
                        // or first radio) and leaves the group in one press.
                        .focusProperties { canFocus = enabled && index == stop() }
                        .onFocusChanged { if (it.isFocused) focusedIndex = index }
                        .semantics {
                            collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                        },
                    onClick = {
                        focusedIndex = index
                        onValueChange(option.value)
                    },
                )
            }
        }
        FieldHelp(error, description = null)
    }
}

@Composable
private fun <T> Radio(
    option: RadioOption<T>,
    selected: Boolean,
    enabled: Boolean,
    error: String?,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    // One line of the label, which grows with the system's text size.
    val line = with(LocalDensity.current) { Typography.body.lineHeight.toDp() }
    Box(
        modifier = modifier
            .fillMaxWidth()
            // The circle is smaller than a finger: the whole row is pressable, and never lower
            // than `targetMin`.
            .defaultMinSize(minHeight = sizes.targetMin)
            .focusRing(RoundedCornerShape(Radius.sm))
            .then(if (error != null) Modifier.semantics { error(error) } else Modifier)
            .selectable(
                selected = selected,
                interactionSource = null,
                indication = null,
                enabled = enabled,
                role = Role.RadioButton,
                onClick = onClick,
            ),
        contentAlignment = Alignment.CenterStart,
    ) {
        val border = Border
        Row(horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
            // Centered on the label's first line, however many lines follow it.
            Box(Modifier.height(line), contentAlignment = Alignment.Center) {
                Canvas(Modifier.size(sizes.radio)) {
                    val radius = size.minDimension / 2
                    if (enabled) {
                        // The chosen circle's outline thickens as well as recoloring.
                        val width = (if (selected) border.widthThick else border.widthThin).toPx()
                        val outline = if (selected) colors.radioBorderChecked else colors.radioBorder
                        drawCircle(outline, radius = radius - width / 2, style = Stroke(width))
                    } else {
                        drawCircle(colors.radioDisabledBackground)
                    }
                    // The dot, not the color, says which one is chosen.
                    if (selected) drawCircle(if (enabled) colors.radioDot else colors.radioDisabledDot, radius = radius / 2)
                }
            }
            Column(Modifier.weight(1f)) {
                BasicText(option.label, style = Typography.body.resolved(if (enabled) colors.textPrimary else colors.textDisabled))
                if (option.description != null) {
                    BasicText(
                        option.description,
                        style = Typography.detail.resolved(if (enabled) colors.textSecondary else colors.textDisabled),
                    )
                }
            }
        }
    }
}
