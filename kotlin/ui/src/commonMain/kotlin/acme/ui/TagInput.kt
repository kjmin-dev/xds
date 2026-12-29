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
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties

enum class TagInputSize { Sm, Md }

/**
 * `current` with what was typed or chosen as its last tag, or null where it cannot be added: it is
 * blank, there are `maxTags` already, or it is there already in any case and duplicates are not
 * allowed. The same as the web libraries' `addTagValue`.
 */
internal fun addTag(current: List<String>, raw: String, maxTags: Int?, allowDuplicates: Boolean): List<String>? {
    val tag = raw.trim()
    if (tag.isEmpty() || (maxTags != null && current.size >= maxTags)) return null
    if (!allowDuplicates && current.any { it.equals(tag, ignoreCase = true) }) return null
    return current + tag
}

/**
 * The suggestions that hold what is typed, in any case, without those chosen already unless
 * duplicates are allowed. The same as the web libraries' `filterTagSuggestions`.
 */
internal fun matchTags(suggestions: List<String>, draft: String, current: List<String>, allowDuplicates: Boolean): List<String> {
    val wanted = draft.trim()
    return suggestions.filter { suggestion ->
        suggestion.contains(wanted, ignoreCase = true) &&
            (allowDuplicates || current.none { it.equals(suggestion, ignoreCase = true) })
    }
}

/**
 * A field that holds several short texts as tags. Enter or a comma turns what is typed into a tag,
 * a press on a tag removes it, and so does Backspace in the empty field for the last one.
 *
 * While the field has the focus, a list under it offers the `suggestions` that hold what is typed.
 * A press on one adds it; with a keyboard the arrow keys move through them, Enter adds the one
 * they are on and Escape closes the list. The focus stays in the field.
 *
 * @param label Always visible, above the field. A screen reader names the field with it.
 * @param values The tags, where the app keeps them. Without it the field keeps its own, from `defaultValues`.
 * @param suggestions Tags to choose from. Others can still be typed.
 * @param placeholder Shown in the field while it has no tag and nothing is typed.
 * @param description Help shown under the field. Replaced by `error` while there is one.
 * @param error What is wrong and how to fix it. Clear it when the value changes.
 * @param maxTags The most tags it takes. The field takes no more text once it has them.
 * @param allowDuplicates Takes a tag that is there already. Tags are compared without case.
 * @param removeLabel Names the press that removes a tag for a screen reader, with `{name}` for the tag.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TagInput(
    label: String,
    values: List<String>? = null,
    defaultValues: List<String> = emptyList(),
    suggestions: List<String> = emptyList(),
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    maxTags: Int? = null,
    allowDuplicates: Boolean = false,
    enabled: Boolean = true,
    size: TagInputSize = LocalComponentDefaults.current.tagInput.size ?: TagInputSize.Md,
    removeLabel: String = LocalLabels.current.removeItem,
    onValuesChange: ((List<String>) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    var uncontrolled by remember { mutableStateOf(defaultValues) }
    var draft by remember { mutableStateOf("") }
    val edit = remember { FieldEdit(draft) }
    val current = values ?: uncontrolled
    val atLimit = maxTags != null && current.size >= maxTags
    val paddingV = if (size == TagInputSize.Sm) Space.s1 else Space.s2
    val density = LocalDensity.current
    val field = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }
    val borderColor = when {
        error != null -> colors.fieldBorderInvalid
        focused -> colors.fieldBorderFocus
        else -> colors.fieldBorder
    }
    // Escape and a press outside close the list until the person types or asks for it again.
    var closed by remember { mutableStateOf(false) }
    var marked by remember { mutableStateOf<Int?>(null) }
    var width by remember { mutableStateOf(0.dp) }
    val takesText = enabled && !atLimit
    val shown = remember(suggestions, draft, current, allowDuplicates) {
        matchTags(suggestions, draft, current, allowDuplicates)
    }
    val open = focused && takesText && !closed && shown.isNotEmpty()
    val active = marked?.takeIf { open && it in shown.indices }

    fun commit(raw: String) {
        val next = addTag(current, raw, maxTags, allowDuplicates) ?: return
        if (values == null) uncontrolled = next
        onValuesChange?.invoke(next)
        draft = ""
        marked = null
    }

    fun type(text: String) {
        draft = text
        marked = null
        closed = false
    }

    fun removeAt(index: Int) {
        if (!enabled) return
        val next = current.filterIndexed { i, _ -> i != index }
        if (values == null) uncontrolled = next
        onValuesChange?.invoke(next)
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        BasicText(
            text = label,
            style = Typography.label.copy(color = colors.textPrimary),
        )
        Box {
            FlowRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .onSizeChanged { width = with(density) { it.width.toDp() } }
                    .alpha(if (!enabled) 0.5f else 1f)
                    .background(colors.fieldBackground, shape)
                    .border(Border.widthThin, borderColor, shape)
                    .padding(horizontal = Space.s2, vertical = paddingV),
                horizontalArrangement = Arrangement.spacedBy(Space.s1),
                verticalArrangement = Arrangement.spacedBy(Space.s1, Alignment.CenterVertically),
            ) {
                current.forEachIndexed { index, tag ->
                    Chip(
                        label = tag,
                        variant = ChipVariant.Standard,
                        iconStart = IconName.X,
                        enabled = enabled,
                        onClick = { removeAt(index) },
                        modifier = Modifier.semantics { contentDescription = removeLabel.replace("{name}", tag) },
                    )
                }
                BasicTextField(
                    value = edit.shown(draft),
                    onValueChange = { change ->
                        val text = change.text
                        when {
                            // Only the caret moved.
                            !edit.take(change) -> Unit
                            text.endsWith(",") || text.endsWith("\n") -> {
                                // What cannot be added stays, without the comma.
                                type(text.dropLast(1))
                                commit(draft)
                            }
                            else -> type(text)
                        }
                    },
                    modifier = Modifier
                        .focusRequester(field)
                        .onFocusChanged {
                            if (it.isFocused != focused) closed = false
                            focused = it.isFocused
                            if (!it.isFocused) marked = null
                        }
                        // The popup closes itself on a press outside it, the field's included, before
                        // the field sees the press.
                        .pointerInput(Unit) {
                            awaitEachGesture {
                                awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                                closed = false
                            }
                        }
                        .onPreviewKeyEvent { event ->
                            if (edit.composes(event, StepKeys)) return@onPreviewKeyEvent true
                            if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                            when (event.key) {
                                Key.DirectionDown, Key.DirectionUp -> {
                                    if (shown.isEmpty()) return@onPreviewKeyEvent false
                                    closed = false
                                    val step = if (event.key == Key.DirectionDown) FocusStep.Next else FocusStep.Previous
                                    marked = moveIndex(active, shown.size, step)
                                    true
                                }
                                Key.Enter, Key.NumPadEnter -> {
                                    if (active == null && draft.isBlank()) return@onPreviewKeyEvent false
                                    commit(active?.let { shown[it] } ?: draft)
                                    true
                                }
                                Key.Escape -> {
                                    if (!open) return@onPreviewKeyEvent false
                                    closed = true
                                    marked = null
                                    true
                                }
                                Key.Backspace -> {
                                    if (draft.isNotEmpty() || current.isEmpty()) return@onPreviewKeyEvent false
                                    removeAt(current.lastIndex)
                                    true
                                }
                                else -> false
                            }
                        }
                        .semantics {
                            contentDescription = label
                            // The suggestion the arrow keys are on, which has no focus of its own.
                            if (active != null) stateDescription = shown[active]
                        },
                    enabled = takesText,
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { commit(draft) }),
                    textStyle = Typography.body.copy(color = colors.fieldText),
                    cursorBrush = SolidColor(colors.borderFocus),
                    decorationBox = { inner ->
                        if (draft.isEmpty() && current.isEmpty() && placeholder != null) {
                            BasicText(
                                text = placeholder,
                                style = Typography.body.copy(color = colors.fieldPlaceholder),
                            )
                        }
                        inner()
                    },
                )
            }
            if (open) {
                val gap = with(density) { Space.s1.roundToPx() }
                Popup(
                    popupPositionProvider = remember(gap) { MenuPosition(MenuAlign.Start, gap) },
                    onDismissRequest = { closed = true },
                    // The focus stays in the field, where the person types.
                    properties = PopupProperties(focusable = false),
                ) {
                    TagSuggestions(
                        label = label,
                        shown = shown,
                        marked = active,
                        onChoose = {
                            commit(it)
                            field.requestFocus()
                        },
                        modifier = Modifier.width(width),
                    )
                }
            }
        }
        if (description != null && error == null) {
            BasicText(
                text = description,
                style = Typography.detail.copy(color = colors.textSecondary),
            )
        }
        if (error != null) {
            BasicText(
                text = error,
                style = Typography.detail.copy(color = colors.statusDanger),
            )
        }
    }
}

/** The suggestions, on a menu's surface under the field. */
@Composable
private fun TagSuggestions(
    label: String,
    shown: List<String>,
    marked: Int?,
    onChoose: (String) -> Unit,
    modifier: Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val sizes = LocalSizes.current
    val compact = LocalInput.current == Input.Pointer
    val list = rememberLazyListState()
    LaunchedEffect(marked) {
        val index = marked ?: return@LaunchedEffect
        val seen = list.layoutInfo.visibleItemsInfo.find { it.index == index }
        val whole = seen != null && seen.offset >= 0 && seen.offset + seen.size <= list.layoutInfo.viewportSize.height
        if (!whole) list.scrollToItem(index)
    }
    LazyColumn(
        modifier
            .shadow(Shadow.raised, shape)
            .background(colors.menuBackground, shape)
            .border(Border.widthThin, colors.menuBorder, shape)
            .padding(Space.s1)
            .semantics {
                paneTitle = label
                collectionInfo = CollectionInfo(rowCount = shown.size, columnCount = 1)
            }
            .heightIn(max = (if (compact) sizes.listRowCompact * 8 else sizes.listRow * 5) + Space.s2),
        state = list,
    ) {
        itemsIndexed(shown) { index, suggestion ->
            MenuRow(
                label = suggestion,
                onClick = { onChoose(suggestion) },
                compact = compact,
                modifier = Modifier.semantics {
                    collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                },
                option = true,
                marked = index == marked,
            )
        }
    }
}
