package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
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
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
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
import androidx.compose.ui.unit.max

/** One toggle button inside a [ToggleGroup]. */
@Immutable
data class ToggleGroupOption<T>(
    val value: T,
    val label: String,
    val icon: IconName? = null,
    val iconOnly: Boolean = false,
    val disabled: Boolean = false,
)

/**
 * A group of related toggle buttons with roving keyboard focus, for formatting toolbars and view
 * toggles. Supports deselecting all items, multiple active choices, optional icons, and per-item
 * disabled states.
 *
 * @param label Names the toggle group for assistive technology.
 * @param values Active option values. Changes are reported in [options]' order.
 * @param multiple Allows any number of items to stay pressed at once.
 * @param size Defaults to [ComponentDefaults.toggleGroup], or [ControlSize.Md].
 */
@Composable
fun <T> ToggleGroup(
    label: String,
    options: List<ToggleGroupOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier = Modifier,
    multiple: Boolean = false,
    size: ControlSize? = null,
    enabled: Boolean = true,
) {
    val resolvedSize = size ?: LocalComponentDefaults.current.toggleGroup.size ?: ControlSize.Md
    val sizes = LocalSizes.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val enabledItems = remember(options, enabled) { options.map { enabled && !it.disabled } }
    val requesters = remember(options.size) { List(options.size) { FocusRequester() } }
    var focusedIndex by remember(options.size) { mutableStateOf<Int?>(null) }
    val firstFocusable = remember(enabledItems, values, options) {
        initialFocusedIndex(enabledItems, options.map { it.value in values })
    }

    val controlHeight = when (resolvedSize) {
        ControlSize.Sm -> sizes.controlSm
        ControlSize.Md -> sizes.controlMd
        ControlSize.Lg -> sizes.controlLg
    }
    val minHeight = max(controlHeight, sizes.targetMin)
    val horizontalPadding = when (resolvedSize) {
        ControlSize.Sm -> Space.s2_5
        ControlSize.Md -> Space.s3
        ControlSize.Lg -> Space.s4
    }

    Row(
        modifier = modifier
            .height(IntrinsicSize.Min)
            .semantics {
                contentDescription = label
                collectionInfo = CollectionInfo(rowCount = 1, columnCount = options.size)
            }
            .onPreviewKeyEvent { event ->
                if (
                    event.type != KeyEventType.KeyDown ||
                    options.isEmpty() ||
                    event.isCtrlPressed ||
                    event.isAltPressed ||
                    event.isMetaPressed
                ) {
                    return@onPreviewKeyEvent false
                }
                val step = when (event.key) {
                    Key.DirectionRight -> if (rtl) FocusStep.Previous else FocusStep.Next
                    Key.DirectionLeft -> if (rtl) FocusStep.Next else FocusStep.Previous
                    Key.MoveHome -> FocusStep.First
                    Key.MoveEnd -> FocusStep.Last
                    else -> return@onPreviewKeyEvent false
                }
                val current = focusedIndex?.takeIf { it in enabledItems.indices && enabledItems[it] } ?: firstFocusable
                val next = moveEnabledIndex(current, enabledItems, step) ?: return@onPreviewKeyEvent false
                focusedIndex = next
                requesters[next].requestFocus()
                true
            },
        horizontalArrangement = Arrangement.spacedBy(Space.s1),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        options.forEachIndexed { index, option ->
            val itemEnabled = enabledItems[index]
            val selected = option.value in values
            ToggleGroupButton(
                option = option,
                selected = selected,
                enabled = itemEnabled,
                size = resolvedSize,
                minHeight = minHeight,
                horizontalPadding = horizontalPadding,
                modifier = Modifier
                    .focusRequester(requesters[index])
                    .focusProperties {
                        // Read focusedIndex inside the lambda so requestFocus() sees the new target before recomposition.
                        val target = focusedIndex?.takeIf { it in enabledItems.indices && enabledItems[it] } ?: firstFocusable
                        canFocus = itemEnabled && index == target
                    }
                    .onFocusChanged { if (it.isFocused) focusedIndex = index }
                    .semantics {
                        collectionItemInfo = CollectionItemInfo(rowIndex = 0, rowSpan = 1, columnIndex = index, columnSpan = 1)
                    },
                onToggle = {
                    focusedIndex = index
                    onValuesChange(toggleGroupValues(options, values, option.value, multiple))
                },
            )
        }
    }
}

@Composable
private fun <T> ToggleGroupButton(
    option: ToggleGroupOption<T>,
    selected: Boolean,
    enabled: Boolean,
    size: ControlSize,
    minHeight: Dp,
    horizontalPadding: Dp,
    modifier: Modifier,
    onToggle: () -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val shape = RoundedCornerShape(sizes.buttonRadius)
    val iconOnly = option.iconOnly && option.icon != null
    val iconSize = if (size == ControlSize.Lg) IconSize.Md else IconSize.Sm

    // Disabled recolors and wins over selected so unavailable toggles never look pressable.
    val fill = when {
        !enabled -> colors.buttonDisabledBackground
        selected && pressed -> colors.buttonSelectedBackgroundPressed
        selected && hovered -> colors.buttonSelectedBackgroundHover
        selected -> colors.buttonSelectedBackground
        pressed -> colors.buttonSecondaryBackgroundPressed
        hovered -> colors.buttonSecondaryBackgroundHover
        else -> colors.buttonSecondaryBackground
    }
    val borderColor = when {
        !enabled -> null
        selected -> colors.buttonSelectedBorder
        else -> colors.buttonSecondaryBorder
    }
    val textColor = when {
        !enabled -> colors.buttonDisabledText
        selected -> colors.buttonSelectedText
        else -> colors.buttonSecondaryText
    }

    Row(
        modifier = modifier
            .defaultMinSize(minWidth = minHeight, minHeight = minHeight)
            .fillMaxHeight()
            .focusRing(shape)
            .background(fill, shape)
            .then(if (borderColor != null) Modifier.border(Border.widthThin, borderColor, shape) else Modifier)
            .toggleable(
                value = selected,
                interactionSource = interactions,
                indication = null,
                enabled = enabled,
                role = Role.Button,
                onValueChange = { onToggle() },
            )
            .then(
                if (iconOnly) {
                    Modifier.semantics { contentDescription = option.label }
                } else {
                    Modifier.padding(horizontal = horizontalPadding)
                },
            ),
        horizontalArrangement = Arrangement.spacedBy(Space.s1_5, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (option.icon != null) {
            Icon(option.icon, size = iconSize, color = textColor)
        }
        if (!iconOnly) {
            BasicText(
                text = option.label,
                style = (if (size == ControlSize.Lg) Typography.bodyStrong else Typography.label).resolved(textColor),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
        }
    }
}

/**
 * Returns [values] with [value] toggled on or off, always reported in [options]' order.
 * In single mode, pressing the active item deselects it.
 */
internal fun <T> toggleGroupValues(
    options: List<ToggleGroupOption<T>>,
    values: List<T>,
    value: T,
    multiple: Boolean,
): List<T> {
    val current = values.toSet()
    val next = when {
        value in current -> current - value
        multiple -> current + value
        else -> setOf(value)
    }
    return options.map { it.value }.distinct().filter { it in next }
}
