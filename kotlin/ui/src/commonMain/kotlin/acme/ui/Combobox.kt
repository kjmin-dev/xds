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
import androidx.compose.foundation.gestures.scrollBy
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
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
import kotlinx.coroutines.flow.first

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
 * @param clearable Shows a control in the field that takes the choice away, while there is one.
 * @param onClear Called when that control is pressed. The app is the one that takes it away.
 * @param filter False lists the options as they are given, whatever is typed, for an app that
 *   searches by itself, such as on a server. An option chosen from an earlier answer keeps its
 *   label in the field.
 * @param loading While the app gets the options: an empty list says so, with `stateLoading` of
 *   [Labels], in place of saying that nothing matches. Options already listed stay.
 * @param onQueryChange Called with what is typed, once each time it changes, and with "" once the
 *   list has closed.
 * @param onCreate Called with what was typed when the person chooses to create an option of it.
 *   With it, a row after the matches offers that while no option has that name. The app adds the
 *   option and chooses it.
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
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
    filter: Boolean = true,
    loading: Boolean = false,
    onQueryChange: ((String) -> Unit)? = null,
    onCreate: ((String) -> Unit)? = null,
) {
    Combobox(
        label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyLabel,
        initialQuery = null,
        clear = clearing(clearable && value != null, onClear),
        search = ComboboxSearch(filter, loading, onQueryChange, onCreate),
    )
}

/**
 * A [Combobox] of several: any number of its options can be chosen by typing to narrow the list.
 * Chosen options appear as removable tags, and toggling an option in the list leaves it open.
 *
 * @param values The `value`s of the chosen options.
 * @param onValuesChange Called with the chosen values, in [options]' order.
 * @param emptyLabel Said in the list when no option matches: `noMatches` of [Labels] unless set.
 * @param clearable Shows a control in the field that takes the choice away, while there is one.
 * @param onClear Called when that control is pressed, after `onValuesChange` with no values.
 * @param filter False lists the options as they are given, whatever is typed, for an app that
 *   searches by itself, such as on a server. An option chosen from an earlier answer keeps its
 *   label in the field, and the values are in the order they were chosen.
 * @param loading While the app gets the options: an empty list says so, with `stateLoading` of
 *   [Labels], in place of saying that nothing matches. Options already listed stay.
 * @param onQueryChange Called with what is typed, once each time it changes, and with "" once the
 *   list has closed.
 * @param onCreate Called with what was typed when the person chooses to create an option of it.
 *   With it, a row after the matches offers that while no option has that name. The app adds the
 *   option and chooses it.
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
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
    filter: Boolean = true,
    loading: Boolean = false,
    onQueryChange: ((String) -> Unit)? = null,
    onCreate: ((String) -> Unit)? = null,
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
        clear = clearing(clearable && values.isNotEmpty()) {
            onValuesChange(emptyList())
            onClear?.invoke()
        },
        search = ComboboxSearch(filter, loading, onQueryChange, onCreate),
    )
}

/**
 * How a combobox's options are searched.
 *
 * @param filter Whether the list does it. Otherwise the app does, as [onQueryChange] tells it.
 * @param onCreate Makes an option of what is typed, which the list then offers.
 */
class ComboboxSearch(
    val filter: Boolean = true,
    val loading: Boolean = false,
    val onQueryChange: ((String) -> Unit)? = null,
    val onCreate: ((String) -> Unit)? = null,
)

/** What a combobox keeps of the app's search while it is shown. */
class ComboboxMemory<T> {
    // What the options chosen from an earlier answer were.
    private val known = mutableMapOf<T, SelectOption<T>>()

    // What the app was last told is typed.
    private var told = ""

    fun choose(option: SelectOption<T>) {
        known[option.value] = option
    }

    /**
     * The options behind the chosen [values]. With [filter] they are among [options], in their
     * order. Without it the app lists only what answers a search, so they are in the order they
     * were chosen, and one that is no longer listed is what it was; one that never was is named by
     * its value. The same as the web's `comboboxKnownOptions`.
     */
    fun chosen(options: List<SelectOption<T>>, values: List<T>, filter: Boolean): List<SelectOption<T>> {
        if (filter) return options.filter { it.value in values }
        return values.distinct().map { value ->
            options.firstOrNull { it.value == value }?.also(::choose)
                ?: known[value]
                ?: SelectOption(value, value.toString())
        }
    }

    /** Tells the app what is typed, once each time it changes. */
    fun tell(query: String, onQueryChange: ((String) -> Unit)?) {
        if (query == told) return
        told = query
        onQueryChange?.invoke(query)
    }
}

/**
 * What the list shows for what is typed: the options that match, or all where the app searches, and
 * after them the row that creates an option.
 *
 * @param chosen The options that are chosen, some of which the app may not list.
 */
@Composable
private fun <T> comboboxRows(
    options: List<SelectOption<T>>,
    query: String,
    search: ComboboxSearch,
    chosen: List<SelectOption<T>>,
): List<SelectOption<T>> {
    val listed = remember(options, query, search.filter) {
        listedOptions(if (search.filter) matchOptions(options, query) else options)
    }
    val label = LocalLabels.current.createOption
    // Not while the options are on their way: the one that is typed may be among them.
    val creates = search.onCreate != null && !search.loading
    return remember(listed, query, creates, chosen, label) {
        if (creates) withCreateOption(listed, chosen, query, label) else listed
    }
}

/** The value of the row that creates an option. No option of an app has it. */
private object CreateValue

private val SelectOption<*>.creates: Boolean get() = value === CreateValue

/**
 * [listed], and after them a row that creates an option named as what was typed, without the spaces
 * around it, where none has that name as the search compares them. The same as the web's.
 */
internal fun <T> withCreateOption(
    listed: List<SelectOption<T>>,
    chosen: List<SelectOption<T>>,
    query: String,
    label: String,
): List<SelectOption<T>> {
    val wanted = foldText(query)
    if (wanted.isEmpty() || (listed + chosen).any { foldText(it.label) == wanted }) return listed
    // The list only compares the values of its options, and hands on none before it has looked for
    // this one, so the row takes the place of an option without a value of the app's type.
    @Suppress("UNCHECKED_CAST")
    return listed + SelectOption(CreateValue as T, formatNameLabel(label, query.trim()))
}

/**
 * Where the option that Enter chooses is among [shown]: the one the keys have [reached], or while
 * the person is [typing] the first that can be chosen, also of an answer that comes later.
 */
private fun <T> activeOption(shown: List<SelectOption<T>>, reached: SelectOption<T>?, typing: Boolean): Int? {
    val place = if (reached == null) -1 else shown.indexOfFirst { it.enabled && it.value == reached.value }
    return place.takeIf { it >= 0 }
        ?: if (typing) shown.indexOfFirst { it.enabled }.takeIf { it >= 0 } else null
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
    clear: (() -> Unit)? = null,
    search: ComboboxSearch = ComboboxSearch(),
) {
    val emptyText = if (search.loading) LocalLabels.current.stateLoading else emptyLabel
    val clearEnabled = clear?.takeIf { enabled }
    if (LocalInput.current == Input.Pointer) {
        TypedCombobox(
            label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyText,
            initialQuery, clearEnabled, search,
        )
    } else {
        SheetCombobox(
            label, options, value, onValueChange, modifier, placeholder, description, error, enabled, emptyText,
            initialQuery, clearEnabled, search,
        )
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
    clear: (() -> Unit)? = null,
    search: ComboboxSearch = ComboboxSearch(),
) {
    val emptyText = if (search.loading) LocalLabels.current.stateLoading else emptyLabel
    val clearEnabled = clear?.takeIf { enabled }
    if (LocalInput.current == Input.Pointer) {
        TypedMultiCombobox(
            label, options, values, onValuesChange, modifier, placeholder, description, error, emptyText, enabled,
            initialQuery, clearEnabled, search,
        )
    } else {
        SheetMultiCombobox(
            label, options, values, onValuesChange, modifier, placeholder, description, error, emptyText, enabled,
            initialQuery, clearEnabled, search,
        )
    }
}

/**
 * Returns [values] with [value] toggled in [options]' order, or without [filter] in the order they
 * were chosen: the app may not list them all.
 */
internal fun <T> toggleComboboxValues(
    options: List<SelectOption<T>>,
    values: List<T>,
    value: T,
    filter: Boolean = true,
): List<T> {
    if (!filter) return if (value in values) values - value else values + value
    val current = values.toSet()
    val next = if (value in current) current - value else current + value
    return options.map { it.value }.distinct().filter { it in next }
}

private val WHITESPACE = Regex("\\s+")

/** Text as a combobox compares it: in lower case, without accents, with runs of space as one. */
fun foldText(text: String): String =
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
    clear: (() -> Unit)?,
    search: ComboboxSearch,
) {
    val colors = LocalColors.current
    val density = LocalDensity.current
    val memory = remember { ComboboxMemory<T>() }
    val chosen = remember(options, value, search.filter) {
        memory.chosen(options, listOfNotNull(value), search.filter)
    }
    val chosenLabel = chosen.firstOrNull()?.label.orEmpty()
    // What the person typed, which the field holds in place of the chosen label until it loses the
    // focus or an option is chosen.
    var typed by remember { mutableStateOf(initialQuery) }
    val text = typed ?: chosenLabel
    val edit = remember { FieldEdit(text) }
    // Whether what is typed narrows the list: not once the list has closed.
    var typing by remember { mutableStateOf(initialQuery != null) }
    var open by remember { mutableStateOf(initialQuery != null) }
    var highlighted by remember { mutableStateOf<SelectOption<T>?>(null) }
    val field = remember { FocusRequester() }
    var hadFocus by remember { mutableStateOf(false) }
    var width by remember { mutableStateOf(0.dp) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    // Once the list has closed, and not as it closes: a press in the field closes the popup and
    // opens it again, and what is typed goes on narrowing it.
    LaunchedEffect(open) {
        if (!open) {
            typing = false
            memory.tell("", search.onQueryChange)
        }
    }
    val query = if (typing) text else ""
    val shown = comboboxRows(options, query, search, chosen)
    // As the person types, the first match is the one Enter chooses.
    val active = activeOption(shown, highlighted, typing)
    val close = {
        open = false
        highlighted = null
    }
    val restore = {
        close()
        typing = false
        typed = null
    }
    val choose = { option: SelectOption<T> ->
        if (option.creates) {
            search.onCreate?.invoke(query.trim())
        } else {
            memory.choose(option)
            onValueChange(option.value)
        }
        restore()
    }

    FieldFrame(
        label = label,
        value = text,
        onValueChange = { next ->
            typed = next
            typing = true
            open = true
            highlighted = null
            memory.tell(next, search.onQueryChange)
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
        trailing = {
            FieldEnd(
                label,
                clear?.let {
                    {
                        restore()
                        // The control goes with the choice, and the focus with it.
                        field.requestFocus()
                        it()
                    }
                },
                onPress = close,
            )
        },
        multiline = false,
        rows = 1,
        maxLength = null,
        accessibleState = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
            ?: chosenLabel.takeIf { it.isNotEmpty() },
        inputModifier = Modifier
            .focusRequester(field)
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
                // Read here and not as it was drawn: more than one key may come between two frames.
                val reached = activeOption(shown, highlighted, typing)
                when (event.key) {
                    Key.DirectionDown, Key.DirectionUp -> {
                        if (!open) {
                            open = true
                        } else {
                            val step = if (event.key == Key.DirectionDown) FocusStep.Next else FocusStep.Previous
                            highlighted = (moveEnabledIndex(reached, enabledRows, step) ?: reached)?.let(shown::get)
                        }
                        true
                    }
                    Key.Enter, Key.NumPadEnter -> {
                        val index = reached ?: return@onPreviewKeyEvent false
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

/**
 * What is at the end of a field that opens its list on a press: the control that empties it, while
 * there is a [clear], and the icon.
 *
 * @param onPress Undoes what the field did for a press on the control, which it hears first.
 */
@Composable
private fun FieldEnd(label: String, clear: (() -> Unit)?, onPress: () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(Space.s1), verticalAlignment = Alignment.CenterVertically) {
        if (clear != null) {
            ClearControl(
                label = label,
                onClick = clear,
                modifier = Modifier.pointerInput(Unit) {
                    awaitPointerEventScope {
                        while (true) {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                            if (event.type == PointerEventType.Press) onPress()
                        }
                    }
                },
            )
        }
        Icon(IconName.ChevronsUpDown, size = IconSize.Sm)
    }
}

/**
 * Scrolls no further than it takes to show [line] whole. The first option of a group brings the
 * group's name into view with it.
 */
private suspend fun LazyListState.reveal(line: Int, lines: List<ListLine>) {
    // Until its first layout no line is in view, which does not mean that it has to scroll.
    val before = snapshotFlow { layoutInfo.visibleItemsInfo }.first { it.isNotEmpty() }
    val fromBelow = before.last().index < line
    if (before.none { it.index == line }) scrollToItem(line)
    val row = layoutInfo.visibleItemsInfo.find { it.index == line } ?: return
    val under = row.offset + row.size - layoutInfo.viewportEndOffset
    // Now that the row is laid out its height is known: one from below stands at the bottom.
    if (under > 0 || fromBelow) scrollBy(under.toFloat())
    val top = if (lines.getOrNull(line - 1) is ListLine.Group) line - 1 else line
    val above = layoutInfo.visibleItemsInfo.find { it.index == top }
    if (above == null && top != line || above != null && above.offset < 0) scrollToItem(top)
}

/**
 * The rows of the matches, or what says there are none, on a menu's surface. Only those in view are
 * composed, and it scrolls with the highlight, which the keys move while the field has the focus.
 */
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
    val lines = remember(shown) { listLines(shown) }
    val list = rememberLazyListState()
    // Without a highlight it is at the top, also once another search has changed what it lists.
    LaunchedEffect(lines, highlighted) {
        val line = highlighted?.let { lines.indexOf(ListLine.Option(it)) } ?: 0
        if (lines.isNotEmpty()) list.reveal(line, lines)
    }
    LazyColumn(
        modifier
            .then(surface)
            .semantics {
                paneTitle = label
                collectionInfo = CollectionInfo(rowCount = shown.size, columnCount = 1)
            }
            .heightIn(max = LocalSizes.current.listRowCompact * 8 + Space.s2)
            .then(if (multiple) Modifier else Modifier.selectableGroup()),
        state = list,
    ) {
        if (shown.isEmpty()) {
            item {
                BasicText(
                    text = emptyLabel,
                    modifier = Modifier
                        .padding(horizontal = if (compact) Space.s2 else Space.s3, vertical = Space.s2)
                        .semantics { liveRegion = LiveRegionMode.Polite },
                    style = Typography.detail.resolved(colors.textSecondary),
                )
            }
        }
        itemsIndexed(lines, contentType = { _, line -> line is ListLine.Option }) { line, at ->
            if (at is ListLine.Group) GroupLine(at.name, first = line == 0, compact)
            if (at !is ListLine.Option) return@itemsIndexed
            val index = at.place
            val option = shown[index]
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
                // The row that creates an option is none to check.
                checkbox = multiple && !option.creates,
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
    clear: (() -> Unit)?,
    search: ComboboxSearch,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var open by remember { mutableStateOf(initialQuery != null) }
    var query by remember { mutableStateOf(initialQuery.orEmpty()) }
    val memory = remember { ComboboxMemory<T>() }
    val close = {
        open = false
        // The sheet opens on every option again.
        query = ""
        memory.tell("", search.onQueryChange)
    }
    LaunchedEffect(enabled) {
        if (!enabled) close()
    }
    val chosen = remember(options, value, search.filter) {
        memory.chosen(options, listOfNotNull(value), search.filter)
    }
    val chosenLabel = chosen.firstOrNull()?.label
    val shown = comboboxRows(options, query, search, chosen)
    val choose = { option: SelectOption<T> ->
        if (option.creates) {
            search.onCreate?.invoke(query.trim())
        } else {
            memory.choose(option)
            onValueChange(option.value)
        }
        close()
    }
    val searchFocus = remember { FocusRequester() }
    LaunchedEffect(open) {
        // Not for an image of it: there is no keyboard to bring up.
        if (open && initialQuery == null) searchFocus.requestFocus()
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        ClearableField(label, clear) {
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
                if (clear != null) ClearRoom()
                Icon(IconName.ChevronsUpDown, size = IconSize.Sm, color = colors.fieldPlaceholder)
            }
        }
        FieldHelp(error, description)
    }
    BottomSheet(open = open, onDismiss = close, title = label) {
        SearchField(
            label = label,
            value = query,
            onValueChange = {
                query = it
                memory.tell(it, search.onQueryChange)
            },
            modifier = Modifier.focusRequester(searchFocus),
            placeholder = placeholder,
            onSubmit = {
                shown.firstOrNull { it.enabled }?.let(choose)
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
            onChoose = choose,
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
    clear: (() -> Unit)?,
    search: ComboboxSearch,
) {
    val density = LocalDensity.current
    val memory = remember { ComboboxMemory<T>() }
    val chosenOptions = remember(options, values, search.filter) { memory.chosen(options, values, search.filter) }
    val chosenLabels = chosenOptions.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.label }
    var text by remember { mutableStateOf(initialQuery.orEmpty()) }
    val edit = remember { FieldEdit(text) }
    // Whether what is typed narrows the list: not once the list has closed.
    var typing by remember { mutableStateOf(initialQuery != null) }
    var open by remember { mutableStateOf(initialQuery != null) }
    var highlighted by remember { mutableStateOf<SelectOption<T>?>(null) }
    val field = remember { FocusRequester() }
    var hadFocus by remember { mutableStateOf(false) }
    var width by remember { mutableStateOf(0.dp) }
    LaunchedEffect(enabled) {
        if (!enabled) open = false
    }
    // As in a combobox of one: once the list has closed, and not as it closes.
    LaunchedEffect(open) {
        if (!open) {
            typing = false
            memory.tell("", search.onQueryChange)
        }
    }
    val query = if (typing) text else ""
    val shown = comboboxRows(options, query, search, chosenOptions)
    val active = activeOption(shown, highlighted, typing = query.isNotEmpty())
    val toggleOption = { option: SelectOption<T> ->
        if (option.creates) {
            search.onCreate?.invoke(query.trim())
            text = ""
            highlighted = null
            memory.tell("", search.onQueryChange)
        } else {
            memory.choose(option)
            onValuesChange(toggleComboboxValues(options, values, option.value, search.filter))
        }
    }
    val close = {
        open = false
        highlighted = null
    }
    val reset = {
        close()
        text = ""
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        if (chosenOptions.isNotEmpty()) {
            ComboboxTags(
                chosen = chosenOptions,
                enabled = enabled,
                onRemove = { removed ->
                    onValuesChange(chosenOptions.map { it.value }.distinct() - removed.value)
                },
            )
        }
        FieldFrame(
            label = label,
            value = text,
            onValueChange = { next ->
                text = next
                typing = true
                open = true
                highlighted = null
                memory.tell(next, search.onQueryChange)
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
            trailing = {
                FieldEnd(
                    label,
                    clear?.let {
                        {
                            reset()
                            // The control goes with the choice, and the focus with it.
                            field.requestFocus()
                            it()
                        }
                    },
                    onPress = close,
                )
            },
            multiline = false,
            rows = 1,
            maxLength = null,
            accessibleState = active?.takeIf { open && it in shown.indices }?.let { shown[it].label }
                ?: chosenLabels,
            inputModifier = Modifier
                .focusRequester(field)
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
                    // Read here and not as it was drawn: more than one key may come between two frames.
                    val reached = activeOption(shown, highlighted, typing = query.isNotEmpty())
                    when (event.key) {
                        Key.DirectionDown, Key.DirectionUp -> {
                            if (!open) {
                                open = true
                            } else {
                                val step = if (event.key == Key.DirectionDown) FocusStep.Next else FocusStep.Previous
                                highlighted = (moveEnabledIndex(reached, enabledRows, step) ?: reached)?.let(shown::get)
                            }
                            true
                        }
                        Key.Enter, Key.NumPadEnter -> {
                            val index = reached ?: return@onPreviewKeyEvent false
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
    clear: (() -> Unit)?,
    search: ComboboxSearch,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var open by remember { mutableStateOf(initialQuery != null) }
    var query by remember { mutableStateOf(initialQuery.orEmpty()) }
    val memory = remember { ComboboxMemory<T>() }
    val close = {
        open = false
        query = ""
        memory.tell("", search.onQueryChange)
    }
    LaunchedEffect(enabled) {
        if (!enabled) close()
    }
    val chosenOptions = remember(options, values, search.filter) { memory.chosen(options, values, search.filter) }
    val chosenLabels = chosenOptions.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.label }
    val shown = comboboxRows(options, query, search, chosenOptions)
    val searchFocus = remember { FocusRequester() }
    val toggleOption = { option: SelectOption<T> ->
        if (option.creates) {
            search.onCreate?.invoke(query.trim())
            query = ""
            memory.tell("", search.onQueryChange)
        } else {
            memory.choose(option)
            onValuesChange(toggleComboboxValues(options, values, option.value, search.filter))
        }
    }
    LaunchedEffect(open) {
        if (open && initialQuery == null) searchFocus.requestFocus()
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        ClearableField(label, clear) {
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
                if (clear != null) ClearRoom()
                Icon(IconName.ChevronsUpDown, size = IconSize.Sm, color = colors.fieldPlaceholder)
            }
        }
        if (chosenOptions.isNotEmpty()) {
            ComboboxTags(
                chosen = chosenOptions,
                enabled = enabled,
                onRemove = { removed ->
                    onValuesChange(chosenOptions.map { it.value }.distinct() - removed.value)
                },
            )
        }
        FieldHelp(error, description)
    }
    BottomSheet(open = open, onDismiss = close, title = label) {
        SearchField(
            label = label,
            value = query,
            onValueChange = {
                query = it
                memory.tell(it, search.onQueryChange)
            },
            modifier = Modifier.focusRequester(searchFocus),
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
