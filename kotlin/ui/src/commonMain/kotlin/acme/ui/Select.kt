package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/**
 * One option of a [Select].
 *
 * @param description A second line under the label, in the list.
 * @param enabled False shows the option, and pressing it does nothing.
 */
@Immutable
class SelectOption<T>(
    val value: T,
    val label: String,
    val description: String? = null,
    val enabled: Boolean = true,
)

/**
 * A field for choosing one option from a list too long to show at once. Closed, it looks like a
 * [TextField]. Pressing it opens the options the way a [Menu] opens: with a pointer a popup under
 * the field, as wide as the field; on touch a [BottomSheet] titled with `label`. The chosen
 * option has a check. Choosing one calls `onValueChange` and closes the list; a press outside,
 * Escape and Back close it without choosing.
 *
 * @param label Always visible, above the field. A screen reader names the field with it.
 * @param value The `value` of the chosen option, or null while none is chosen.
 * @param placeholder Shown in the field while nothing is chosen.
 * @param description Help shown under the field. Replaced by `error` while there is one.
 * @param error What is wrong and how to fix it. Clear it when the value changes.
 */
@Composable
fun <T> Select(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
) {
    Select(label, options, value, onValueChange, modifier, placeholder, description, error, enabled, initiallyOpen = false)
}

/**
 * A [Select] of several: any number of its options can be chosen. Each option is a check box,
 * and checking one or not calls `onValuesChange` with every chosen value and leaves the list
 * open, until a press outside, Escape or Back closes it. The field shows the chosen options'
 * labels in the options' order, joined by commas.
 *
 * @param values The `value`s of the chosen options.
 * @param onValuesChange Called with the chosen values, in the options' order.
 */
@Composable
fun <T> Select(
    label: String,
    options: List<SelectOption<T>>,
    values: Set<T>,
    onValuesChange: (Set<T>) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
) {
    Select(label, options, values, onValuesChange, modifier, placeholder, description, error, enabled, initiallyOpen = false)
}

/**
 * @param initiallyOpen Starts with the list open, for drawing it into an image.
 * @param fieldIcon The icon at the end of the field: a [TimePicker]'s is a clock.
 */
@Composable
internal fun <T> Select(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    initiallyOpen: Boolean,
    fieldIcon: IconName = IconName.ChevronsUpDown,
) {
    SelectField(
        label, options, chosen = { it == value }, multiple = false, onChoose = onValueChange,
        modifier, placeholder, description, error, enabled, initiallyOpen, fieldIcon,
    )
}

/** @param initiallyOpen Starts with the list open, for drawing it into an image. */
@Composable
internal fun <T> Select(
    label: String,
    options: List<SelectOption<T>>,
    values: Set<T>,
    onValuesChange: (Set<T>) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    initiallyOpen: Boolean,
) {
    SelectField(
        label, options, chosen = { it in values }, multiple = true,
        onChoose = { option -> onValuesChange(toggledValues(options, values, option)) },
        modifier, placeholder, description, error, enabled, initiallyOpen, IconName.ChevronsUpDown,
    )
}

/**
 * `values` with `option` added, or taken away if it is there, in the options' order: the order
 * a select of several reports, whatever order they were chosen in.
 */
internal fun <T> toggledValues(options: List<SelectOption<T>>, values: Set<T>, option: T): Set<T> {
    val next = if (option in values) values - option else values + option
    return options.map { it.value }.filter { it in next }.toCollection(LinkedHashSet())
}

/**
 * What both kinds of select draw.
 *
 * @param chosen Whether an option's value is chosen.
 * @param multiple Each option is a check box, and choosing one leaves the list open.
 * @param onChoose Called with the value of the option pressed.
 */
@Composable
private fun <T> SelectField(
    label: String,
    options: List<SelectOption<T>>,
    chosen: (T) -> Boolean,
    multiple: Boolean,
    onChoose: (T) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    initiallyOpen: Boolean,
    fieldIcon: IconName,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val density = LocalDensity.current
    var open by remember { mutableStateOf(initiallyOpen) }
    var wasOpen by remember { mutableStateOf(initiallyOpen) }
    val triggerFocus = remember { FocusRequester() }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    LaunchedEffect(open) {
        if (wasOpen && !open) runCatching { triggerFocus.requestFocus() }
        wasOpen = open
    }
    val close = { open = false }
    // The popup is as wide as the field, which it can only learn from the field's layout.
    var width by remember { mutableStateOf(0.dp) }
    val interactions = remember { MutableInteractionSource() }
    val focused by interactions.collectIsFocusedAsState()
    val picked = options.filter { chosen(it.value) }
    // In the options' order, as the web's field shows them.
    val chosenLabels = picked.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.label }
    val shown = chosenLabels ?: placeholder.orEmpty()
    val textColor = when {
        chosenLabels == null -> colors.fieldPlaceholder
        enabled -> colors.fieldText
        else -> colors.textDisabled
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        // The field carries the label for a screen reader, which would otherwise hear it twice.
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        // The list's popup lines up with this box, so it holds the field and nothing else.
        Box(Modifier.onSizeChanged { width = with(density) { it.width.toDp() } }) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(triggerFocus)
                    // A minimum, not a height: the text may grow with the system's text size.
                    .heightIn(min = sizes.controlMd)
                    // While its list is open the field looks focused: the list belongs to it.
                    .fieldBox(colors, RoundedCornerShape(Radius.md), enabled, focused || open, invalid = error != null)
                    .clickable(
                        interactionSource = interactions,
                        // No ripple or overlay: the field's look is its own.
                        indication = null,
                        enabled = enabled,
                        role = Role.DropdownList,
                        onClick = { open = true },
                    )
                    // Inside the press handling, so that what it sets replaces only what the
                    // field draws: the chosen option is said as the field's state, after its name.
                    .clearAndSetSemantics {
                        desktopAccessibleDescription(label, state = chosenLabels, error = error)
                        if (chosenLabels != null) stateDescription = chosenLabels
                        // A screen reader calls the field collapsed or expanded.
                        if (open) {
                            collapse { open = false; true }
                        } else if (enabled) {
                            expand { open = true; true }
                        }
                        if (error != null) error(error)
                    }
                    .padding(horizontal = Space.s3),
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BasicText(
                    text = shown,
                    modifier = Modifier.weight(1f),
                    style = Typography.body.resolved(textColor),
                    overflow = TextOverflow.Ellipsis,
                    maxLines = 1,
                )
                Icon(fieldIcon, size = IconSize.Sm, color = colors.fieldPlaceholder)
            }
            val enabledItems = remember(options) { options.map { it.enabled } }
            val selected = options.map { chosen(it.value) }
            val initialFocus = remember(options, selected) {
                initialFocusedIndex(enabled = enabledItems, selected = selected)
            }
            val listModifier = Modifier
                .then(if (multiple) Modifier else Modifier.selectableGroup())
                .semantics { collectionInfo = CollectionInfo(rowCount = options.size, columnCount = 1) }
            if (options.size >= 50) {
                LazyMenuList(
                    label = label,
                    open = open,
                    onClose = close,
                    count = options.size,
                    width = width,
                    listModifier = listModifier,
                ) { index, compact ->
                    val option = options[index]
                    MenuRow(
                        label = option.label,
                        onClick = {
                            onChoose(option.value)
                            if (!multiple) close()
                        },
                        compact = compact,
                        modifier = Modifier.semantics {
                            collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                        },
                        description = option.description,
                        enabled = option.enabled,
                        selected = selected[index],
                        option = true,
                        checkbox = multiple,
                    )
                }
            } else {
                MenuList(
                    label = label,
                    open = open,
                    onClose = close,
                    width = width,
                    // A list of options, each selected or not, rather than a menu of buttons. One of
                    // several check boxes is not one of a group of which a single one is selected.
                    listModifier = listModifier,
                    enabledItems = enabledItems,
                    initialFocus = initialFocus,
                ) { compact, rowModifier ->
                    options.forEachIndexed { index, option ->
                        MenuRow(
                            label = option.label,
                            onClick = {
                                onChoose(option.value)
                                // Several are chosen one after another, so the list stays open.
                                if (!multiple) close()
                            },
                            compact = compact,
                            modifier = rowModifier(index).semantics {
                                collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                            },
                            description = option.description,
                            enabled = option.enabled,
                            selected = selected[index],
                            option = true,
                            checkbox = multiple,
                        )
                    }
                }
            }
        }
        FieldHelp(error, description)
    }
}
