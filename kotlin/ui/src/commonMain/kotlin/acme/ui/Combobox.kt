package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties

/**
 * A field for choosing one option from a long list by typing part of its name. What is typed
 * narrows the options to those whose label holds it, those that start with it first, as on the
 * web.
 *
 * With a pointer it is a text field: the matches open under it as you type, the first one
 * highlighted, and the arrow keys move the highlight while the focus stays in the field. Enter
 * or a press on an option calls `onValueChange` and puts its label in the field; Escape closes
 * the list, and leaving the field puts back the chosen option's label. On touch it looks like a
 * [Select]: pressing it opens a [BottomSheet] titled with `label`, with a search field that takes
 * the focus over the options. When nothing matches, the list says so.
 *
 * @param label Always visible, above the field. A screen reader names the field with it.
 * @param value The `value` of the chosen option, or null while none is chosen.
 * @param placeholder Shown in the field while it is empty.
 * @param description Help shown under the field. Replaced by `error` while there is one.
 * @param error What is wrong and how to fix it. Clear it when the value changes.
 * @param emptyLabel Said in the list when no option matches: `noMatches` of [Labels] unless set.
 */
@Composable
fun <T> Combobox(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    emptyLabel: String = LocalLabels.current.noMatches,
) {
    Combobox(label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyLabel, initialQuery = null)
}

/**
 * A [Combobox] of several: any number of its options can be chosen by typing to narrow the list.
 * Chosen options appear as removable tags, and toggling an option in the list leaves it open.
 *
 * @param values The `value`s of the chosen options.
 * @param onValuesChange Called with the chosen values, in [options]' order.
 * @param emptyLabel Said in the list when no option matches: `noMatches` of [Labels] unless set.
 */
@Composable
fun <T> Combobox(
    label: String,
    options: List<SelectOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    emptyLabel: String? = null,
    enabled: Boolean = true,
) {
    val resolvedEmptyLabel = emptyLabel ?: LocalLabels.current.noMatches
    Combobox(
        label = label,
        options = options,
        values = values,
        onValuesChange = onValuesChange,
        modifier = modifier,
        placeholder = placeholder,
        description = description,
        error = error,
        emptyLabel = resolvedEmptyLabel,
        enabled = enabled,
        initialQuery = null,
    )
}

/** @param initialQuery Starts with this typed and the list open, for drawing it into an image. */
@Composable
internal fun <T> Combobox(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    emptyLabel: String,
    initialQuery: String?,
) {
    if (LocalInput.current == Input.Pointer) {
        TypedCombobox(label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyLabel, initialQuery)
    } else {
        SheetCombobox(label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyLabel, initialQuery)
    }
}

/** @param initialQuery Starts with this typed and the list open, for drawing it into an image. */
@Composable
internal fun <T> Combobox(
    label: String,
    options: List<SelectOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    emptyLabel: String,
    enabled: Boolean,
    initialQuery: String?,
) {
    if (LocalInput.current == Input.Pointer) {
        TypedMultiCombobox(label, options, values, onValuesChange, modifier, placeholder, description, error, emptyLabel, enabled, initialQuery)
    } else {
        SheetMultiCombobox(label, options, values, onValuesChange, modifier, placeholder, description, error, emptyLabel, enabled, initialQuery)
    }
}

/** Returns [values] with [value] toggled in [options]' order. */
internal fun <T> toggleComboboxValues(
    options: List<SelectOption<T>>,
    values: List<T>,
    value: T,
): List<T> {
    val current = values.toSet()
    val next = if (value in current) current - value else current + value
    return options.map { it.value }.distinct().filter { it in next }
}

private val WHITESPACE = Regex("\\s+")

/** Text as a combobox compares it: in lower case, without accents, with runs of space as one. */
internal fun foldText(text: String): String =
    decomposeText(text)
        .filterNot { it.category in MARKS }
        .lowercase()
        .replace(WHITESPACE, " ")
        .trim()

private val MARKS = setOf(
    CharCategory.NON_SPACING_MARK,
    CharCategory.COMBINING_SPACING_MARK,
    CharCategory.ENCLOSING_MARK,
)

/**
 * The options whose label holds `query`, in their own order, those whose label starts with it
 * first. With nothing typed, every option. The same as the web's (`matchOptions`).
 */
internal fun <T> matchOptions(options: List<SelectOption<T>>, query: String): List<SelectOption<T>> {
    val wanted = foldText(query)
    if (wanted.isEmpty()) return options
    val (starting, rest) = options
        .map { it to foldText(it.label) }
        .filter { (_, label) -> wanted in label }
        .partition { (_, label) -> label.startsWith(wanted) }
    return (starting + rest).map { it.first }
}

@Composable
private fun <T> TypedCombobox(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    emptyLabel: String,
    initialQuery: String?,
) {
    val colors = LocalColors.current
    val density = LocalDensity.current
    val chosenLabel = options.firstOrNull { it.value == value }?.label.orEmpty()
    // What the field holds: the chosen label, until the person types. Typing narrows the list.
    var text by remember(chosenLabel) { mutableStateOf(initialQuery ?: chosenLabel) }
    val edit = remember { FieldEdit(text) }
    var typing by remember { mutableStateOf(initialQuery != null) }
    var open by remember { mutableStateOf(initialQuery != null) }
    var highlighted by remember { mutableStateOf<Int?>(null) }
    var hadFocus by remember { mutableStateOf(false) }
    var width by remember { mutableStateOf(0.dp) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    val shown = remember(options, text, typing) { if (typing) matchOptions(options, text) else options }
    // As the person types, the first match is the one Enter chooses.
    val active = highlighted?.takeIf { it in shown.indices && shown[it].enabled }
        ?: if (typing) shown.indexOfFirst { it.enabled }.takeIf { it >= 0 } else null
    val choose = { option: SelectOption<T> ->
        onValueChange(option.value)
        text = option.label
        typing = false
        open = false
        highlighted = null
    }
    val close = {
        open = false
        highlighted = null
    }
    val restore = {
        close()
        typing = false
        text = chosenLabel
    }

    FieldFrame(
        label = label,
        value = text,
        onValueChange = { next ->
            text = next
            typing = true
            open = true
            highlighted = null
        },
        modifier = modifier.onSizeChanged { width = with(density) { it.width.toDp() } },
        labelShown = true,
        shape = RoundedCornerShape(Radius.md),
        description = description,
        error = error,
        placeholder = placeholder,
        enabled = enabled,
        secure = false,
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        onSubmit = { active?.let { choose(shown[it]) } },
        leading = null,
        trailing = { Icon(IconName.ChevronsUpDown, size = IconSize.Sm) },
        multiline = false,
        rows = 1,
        maxLength = null,
        accessibleState = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
            ?: chosenLabel.takeIf { it.isNotEmpty() },
        inputModifier = Modifier
            .onFocusChanged {
                // Compose reports the state as the field first appears too: only leaving counts.
                if (hadFocus && !it.hasFocus) restore()
                hadFocus = it.hasFocus
            }
            // A press in the field opens the list, as on the web. The popup closes itself on a
            // press outside it, the field's included, before the field sees the press.
            .pointerInput(enabled) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        if (enabled && event.type == PointerEventType.Press) open = true
                    }
                }
            }
            .onPreviewKeyEvent { event ->
                if (edit.composes(event, StepKeys)) return@onPreviewKeyEvent true
                if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val enabledRows = shown.map { it.enabled }
                when (event.key) {
                    Key.DirectionDown, Key.DirectionUp -> {
                        if (!open) {
                            open = true
                        } else {
                            val step = if (event.key == Key.DirectionDown) FocusStep.Next else FocusStep.Previous
                            highlighted = moveEnabledIndex(active, enabledRows, step) ?: active
                        }
                        true
                    }
                    Key.Enter, Key.NumPadEnter -> {
                        val index = active ?: return@onPreviewKeyEvent false
                        if (!open) return@onPreviewKeyEvent false
                        choose(shown[index])
                        true
                    }
                    Key.Escape -> {
                        if (!open) return@onPreviewKeyEvent false
                        close()
                        true
                    }
                    else -> false
                }
            }
            .semantics {
                role = Role.DropdownList
                val activeLabel = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
                val announced = activeLabel ?: chosenLabel.takeIf { it.isNotEmpty() }
                if (announced != null) stateDescription = announced
                if (open) {
                    collapse { close(); true }
                } else if (enabled) {
                    expand { open = true; true }
                }
            },
        edit = edit,
        anchored = {
            if (open) {
                val gap = with(density) { Space.s1.roundToPx() }
                Popup(
                    popupPositionProvider = remember(gap) { MenuPosition(MenuAlign.Start, gap) },
                    // Only closes: the text stays while the field has the focus, and goes back to the
                    // chosen label when the field loses it.
                    onDismissRequest = close,
                    // The focus stays in the field, where the person types.
                    properties = PopupProperties(focusable = false),
                ) {
                    ComboboxList(
                        label = label,
                        shown = shown,
                        isSelected = { it == value },
                        emptyLabel = emptyLabel,
                        highlighted = active,
                        compact = true,
                        multiple = false,
                        onChoose = choose,
                        modifier = Modifier.width(width),
                    )
                }
            }
        },
    )
}

/** The rows of the matches, or what says there are none, on a menu's surface. */
@Composable
private fun <T> ComboboxList(
    label: String,
    shown: List<SelectOption<T>>,
    isSelected: (T) -> Boolean,
    emptyLabel: String,
    highlighted: Int?,
    compact: Boolean,
    multiple: Boolean,
    onChoose: (SelectOption<T>) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val surface = if (compact) {
        Modifier
            .shadow(Shadow.raised, shape)
            .background(colors.menuBackground, shape)
            .border(Border.widthThin, colors.menuBorder, shape)
            .padding(Space.s1)
    } else {
        Modifier
    }
    Column(
        modifier
            .then(surface)
            .semantics {
                paneTitle = label
                collectionInfo = CollectionInfo(rowCount = shown.size, columnCount = 1)
            }
            .heightIn(max = LocalSizes.current.listRowCompact * 8 + Space.s2)
            .verticalScroll(rememberScrollState())
            .then(if (multiple) Modifier else Modifier.selectableGroup()),
    ) {
        if (shown.isEmpty()) {
            BasicText(
                text = emptyLabel,
                modifier = Modifier
                    .padding(horizontal = if (compact) Space.s2 else Space.s3, vertical = Space.s2)
                    .semantics { liveRegion = LiveRegionMode.Polite },
                style = Typography.detail.resolved(colors.textSecondary),
            )
        }
        shown.forEachIndexed { index, option ->
            MenuRow(
                label = option.label,
                onClick = { onChoose(option) },
                compact = compact,
                modifier = Modifier.semantics {
                    collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                },
                description = option.description,
                enabled = option.enabled,
                selected = isSelected(option.value),
                option = true,
                checkbox = multiple,
                marked = index == highlighted,
            )
        }
    }
}

@Composable
private fun <T> SheetCombobox(
    label: String,
    options: List<SelectOption<T>>,
    value: T?,
    onValueChange: (T) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    emptyLabel: String,
    initialQuery: String?,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var open by remember { mutableStateOf(initialQuery != null) }
    var query by remember { mutableStateOf(initialQuery.orEmpty()) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    val close = {
        open = false
        // The sheet opens on every option again.
        query = ""
    }
    val chosenLabel = options.firstOrNull { it.value == value }?.label
    val shown = remember(options, query) { matchOptions(options, query) }
    val search = remember { FocusRequester() }
    LaunchedEffect(open) {
        // Not for an image of it: there is no keyboard to bring up.
        if (open && initialQuery == null) search.requestFocus()
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = sizes.controlMd)
                .fieldBox(colors, RoundedCornerShape(Radius.md), enabled, open, invalid = error != null)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    enabled = enabled,
                    role = Role.DropdownList,
                    onClick = { open = true },
                )
                .clearAndSetSemantics {
                    desktopAccessibleDescription(label, state = chosenLabel, error = error)
                    if (chosenLabel != null) stateDescription = chosenLabel
                    if (open) {
                        collapse { close(); true }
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
                text = chosenLabel ?: placeholder.orEmpty(),
                modifier = Modifier.weight(1f),
                style = Typography.body.resolved(
                    when {
                        chosenLabel == null -> colors.fieldPlaceholder
                        enabled -> colors.fieldText
                        else -> colors.textDisabled
                    },
                ),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
            Icon(IconName.ChevronsUpDown, size = IconSize.Sm, color = colors.fieldPlaceholder)
        }
        FieldHelp(error, description)
    }
    BottomSheet(open = open, onDismiss = close, title = label) {
        SearchField(
            label = label,
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.focusRequester(search),
            placeholder = placeholder,
            onSubmit = {
                shown.firstOrNull { it.enabled }?.let {
                    onValueChange(it.value)
                    close()
                }
            },
        )
        ComboboxList(
            label = label,
            shown = shown,
            isSelected = { it == value },
            emptyLabel = emptyLabel,
            highlighted = null,
            compact = false,
            multiple = false,
            onChoose = {
                onValueChange(it.value)
                close()
            },
        )
    }
}

@Composable
private fun <T> TypedMultiCombobox(
    label: String,
    options: List<SelectOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    emptyLabel: String,
    enabled: Boolean,
    initialQuery: String?,
) {
    val density = LocalDensity.current
    val chosenOptions = options.filter { it.value in values }
    val chosenLabels = chosenOptions.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.label }
    var query by remember { mutableStateOf(initialQuery.orEmpty()) }
    val edit = remember { FieldEdit(query) }
    var open by remember { mutableStateOf(initialQuery != null) }
    var highlighted by remember { mutableStateOf<Int?>(null) }
    var hadFocus by remember { mutableStateOf(false) }
    var width by remember { mutableStateOf(0.dp) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    val shown = remember(options, query) { matchOptions(options, query) }
    val active = highlighted?.takeIf { it in shown.indices && shown[it].enabled }
        ?: if (query.isNotEmpty()) shown.indexOfFirst { it.enabled }.takeIf { it >= 0 } else null
    val toggleOption = { option: SelectOption<T> ->
        onValuesChange(toggleComboboxValues(options, values, option.value))
    }
    val close = {
        open = false
        highlighted = null
    }
    val reset = {
        close()
        query = ""
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        if (chosenOptions.isNotEmpty()) {
            ComboboxTags(
                chosen = chosenOptions,
                enabled = enabled,
                onRemove = { removed ->
                    onValuesChange(options.map { it.value }.distinct().filter { it in values && it != removed.value })
                },
            )
        }
        FieldFrame(
            label = label,
            value = query,
            onValueChange = { next ->
                query = next
                open = true
                highlighted = null
            },
            modifier = Modifier.onSizeChanged { width = with(density) { it.width.toDp() } },
            labelShown = false,
            shape = RoundedCornerShape(Radius.md),
            description = description,
            error = error,
            placeholder = placeholder,
            enabled = enabled,
            secure = false,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
            onSubmit = { active?.let { toggleOption(shown[it]) } },
            leading = null,
            trailing = { Icon(IconName.ChevronsUpDown, size = IconSize.Sm) },
            multiline = false,
            rows = 1,
            maxLength = null,
            accessibleState = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
                ?: chosenLabels,
            inputModifier = Modifier
                .onFocusChanged {
                    if (hadFocus && !it.hasFocus) reset()
                    hadFocus = it.hasFocus
                }
                .pointerInput(enabled) {
                    awaitPointerEventScope {
                        while (true) {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                            if (enabled && event.type == PointerEventType.Press) open = true
                        }
                    }
                }
                .onPreviewKeyEvent { event ->
                    if (edit.composes(event, StepKeys)) return@onPreviewKeyEvent true
                    if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    val enabledRows = shown.map { it.enabled }
                    when (event.key) {
                        Key.DirectionDown, Key.DirectionUp -> {
                            if (!open) {
                                open = true
                            } else {
                                val step = if (event.key == Key.DirectionDown) FocusStep.Next else FocusStep.Previous
                                highlighted = moveEnabledIndex(active, enabledRows, step) ?: active
                            }
                            true
                        }
                        Key.Enter, Key.NumPadEnter -> {
                            val index = active ?: return@onPreviewKeyEvent false
                            if (!open) return@onPreviewKeyEvent false
                            toggleOption(shown[index])
                            true
                        }
                        Key.Escape -> {
                            if (!open) return@onPreviewKeyEvent false
                            close()
                            true
                        }
                        else -> false
                    }
                }
                .semantics {
                    role = Role.DropdownList
                    val activeLabel = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
                    val announced = activeLabel ?: chosenLabels
                    if (announced != null) stateDescription = announced
                    if (open) {
                        collapse { close(); true }
                    } else if (enabled) {
                        expand { open = true; true }
                    }
                },
            edit = edit,
            anchored = {
                if (open) {
                    val gap = with(density) { Space.s1.roundToPx() }
                    Popup(
                        popupPositionProvider = remember(gap) { MenuPosition(MenuAlign.Start, gap) },
                        onDismissRequest = close,
                        properties = PopupProperties(focusable = false),
                    ) {
                        ComboboxList(
                            label = label,
                            shown = shown,
                            isSelected = { it in values },
                            emptyLabel = emptyLabel,
                            highlighted = active,
                            compact = true,
                            multiple = true,
                            onChoose = toggleOption,
                            modifier = Modifier.width(width),
                        )
                    }
                }
            },
        )
    }
}

@Composable
private fun <T> SheetMultiCombobox(
    label: String,
    options: List<SelectOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier,
    placeholder: String?,
    description: String?,
    error: String?,
    emptyLabel: String,
    enabled: Boolean,
    initialQuery: String?,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var open by remember { mutableStateOf(initialQuery != null) }
    var query by remember { mutableStateOf(initialQuery.orEmpty()) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    val close = {
        open = false
        query = ""
    }
    val chosenOptions = options.filter { it.value in values }
    val chosenLabels = chosenOptions.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.label }
    val shown = remember(options, query) { matchOptions(options, query) }
    val search = remember { FocusRequester() }
    val toggleOption = { option: SelectOption<T> ->
        onValuesChange(toggleComboboxValues(options, values, option.value))
    }
    LaunchedEffect(open) {
        if (open && initialQuery == null) search.requestFocus()
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = sizes.controlMd)
                .fieldBox(colors, RoundedCornerShape(Radius.md), enabled, open, invalid = error != null)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    enabled = enabled,
                    role = Role.DropdownList,
                    onClick = { open = true },
                )
                .clearAndSetSemantics {
                    desktopAccessibleDescription(label, state = chosenLabels, error = error)
                    if (chosenLabels != null) stateDescription = chosenLabels
                    if (open) {
                        collapse { close(); true }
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
                text = chosenLabels ?: placeholder.orEmpty(),
                modifier = Modifier.weight(1f),
                style = Typography.body.resolved(
                    when {
                        chosenLabels == null -> colors.fieldPlaceholder
                        enabled -> colors.fieldText
                        else -> colors.textDisabled
                    },
                ),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
            Icon(IconName.ChevronsUpDown, size = IconSize.Sm, color = colors.fieldPlaceholder)
        }
        if (chosenOptions.isNotEmpty()) {
            ComboboxTags(
                chosen = chosenOptions,
                enabled = enabled,
                onRemove = { removed ->
                    onValuesChange(options.map { it.value }.distinct().filter { it in values && it != removed.value })
                },
            )
        }
        FieldHelp(error, description)
    }
    BottomSheet(open = open, onDismiss = close, title = label) {
        SearchField(
            label = label,
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.focusRequester(search),
            placeholder = placeholder,
            onSubmit = {
                shown.firstOrNull { it.enabled }?.let { toggleOption(it) }
            },
        )
        ComboboxList(
            label = label,
            shown = shown,
            isSelected = { it in values },
            emptyLabel = emptyLabel,
            highlighted = null,
            compact = false,
            multiple = true,
            onChoose = toggleOption,
        )
    }
}

@Composable
private fun <T> ComboboxTags(
    chosen: List<SelectOption<T>>,
    enabled: Boolean,
    onRemove: (SelectOption<T>) -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val labels = LocalLabels.current
    val pillShape = RoundedCornerShape(Radius.full)
    val fill = if (enabled) colors.chipSelectedBackground else colors.chipDisabledBackground
    val textColor = if (enabled) colors.chipSelectedText else colors.chipDisabledText

    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(Space.s1_5),
        verticalArrangement = Arrangement.spacedBy(Space.s1_5),
    ) {
        chosen.forEach { option ->
            Row(
                modifier = Modifier
                    .defaultMinSize(minHeight = sizes.targetMin)
                    .background(fill, pillShape)
                    .then(
                        if (enabled) Modifier.border(Border.widthThin, colors.chipSelectedBorder, pillShape)
                        else Modifier,
                    )
                    .padding(start = Space.s3, end = Space.s0_5),
                horizontalArrangement = Arrangement.spacedBy(Space.s0_5),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BasicText(
                    text = option.label,
                    style = Typography.detail.resolved(textColor),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Box(
                    modifier = Modifier
                        // Keep the clickable remove button at least `targetMin` on every input device.
                        .defaultMinSize(minWidth = sizes.targetMin, minHeight = sizes.targetMin)
                        .focusRing(CircleShape)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            enabled = enabled,
                            role = Role.Button,
                            onClick = { onRemove(option) },
                        )
                        .semantics {
                            contentDescription = formatNameLabel(labels.removeItem, option.label)
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(IconName.X, size = IconSize.Xs, color = textColor)
                }
            }
        }
    }
}
