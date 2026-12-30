package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.Focus
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.maxTextLength
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceAtLeast
import androidx.compose.ui.unit.dp

/**
 * A labelled text field: one line, or several with `multiline`.
 *
 * @param label Always visible. A placeholder is not a label: it disappears as soon as the person
 *   types.
 * @param description Help shown under the field. Replaced by `error` while there is one.
 * @param error What is wrong and how to fix it. Clear it when the value changes.
 * @param secure Hides the characters, for passwords.
 * @param onSubmit Called when the person presses the keyboard's return key.
 * @param leading Drawn inside the field before the text: an icon, a unit. [Icon] and [Text]
 *   take the placeholder's color unless they are given their own.
 * @param trailing Drawn inside the field after the text: an icon, a unit, a small button.
 * @param multiline Makes the field a text area, `rows` lines tall. More text scrolls inside it.
 * @param maxLength The field takes no more characters than this, and shows how many of them
 *   are used under its end edge.
 * @param readOnly The text can be selected and copied, and not changed. The field takes the focus,
 *   and no on-screen keyboard comes up for it.
 */
@Composable
fun TextField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    description: String? = null,
    error: String? = null,
    placeholder: String? = null,
    enabled: Boolean = true,
    secure: Boolean = false,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    onSubmit: (() -> Unit)? = null,
    leading: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
    multiline: Boolean = false,
    rows: Int = 3,
    maxLength: Int? = null,
    readOnly: Boolean = false,
) {
    FieldFrame(
        label = label,
        value = value,
        onValueChange = onValueChange,
        modifier = modifier,
        labelShown = true,
        shape = RoundedCornerShape(Radius.md),
        description = description,
        error = error,
        placeholder = placeholder,
        enabled = enabled,
        secure = secure,
        keyboardOptions = keyboardOptions,
        onSubmit = onSubmit,
        leading = leading,
        trailing = trailing,
        multiline = multiline,
        rows = rows,
        maxLength = maxLength,
        readOnly = readOnly,
    )
}

/**
 * The field itself, which [TextField] and [SearchField] both are: the box, its slots, and the
 * lines above and below it.
 *
 * @param labelShown False leaves the label to the screen reader, for a field whose purpose its
 *   look already tells.
 * @param inputModifier Goes on the part that takes the text, where focus is.
 * @param endPadding Between the trailing slot and the box's edge, for a slot that holds a
 *   control with a margin of its own.
 */
@Composable
fun FieldFrame(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier,
    labelShown: Boolean,
    shape: Shape,
    description: String?,
    error: String?,
    placeholder: String?,
    enabled: Boolean,
    secure: Boolean,
    keyboardOptions: KeyboardOptions,
    onSubmit: (() -> Unit)?,
    leading: (@Composable () -> Unit)?,
    trailing: (@Composable () -> Unit)?,
    multiline: Boolean,
    rows: Int,
    maxLength: Int?,
    inputModifier: Modifier = Modifier,
    endPadding: Dp = Space.s3,
    // Drawn in the box, so that a popup in it is placed against the box: a Combobox's list.
    anchored: (@Composable () -> Unit)? = null,
    accessibleState: String? = null,
    // How many lines a text area grows to with its text before it scrolls.
    maxRows: Int = rows,
    // Called after `onValueChange` with where the caret is too.
    onEdited: ((TextFieldValue) -> Unit)? = null,
    // Given by a field whose keys depend on whether an input method is composing.
    edit: FieldEdit = remember { FieldEdit(value) },
    readOnly: Boolean = false,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val focused by interactions.collectIsFocusedAsState()
    val lines = if (multiline) rows.coerceAtLeast(1) else 1
    fun edited(next: String) {
        onValueChange(next)
        onEdited?.invoke(edit.value)
    }
    // Password masking applies only to single-line inputs.
    val masked = secure && !multiline
    val effectiveKeyboardOptions = resolveFieldKeyboardOptions(masked, keyboardOptions, submits = onSubmit != null && !multiline)
    // One line of text, which grows with the system's text size.
    val line = with(LocalDensity.current) { Typography.body.lineHeight.toDp() }
    // What centers a single line in the box. A text area keeps it above its first line and
    // below its last, so the first line sits where a one-line field has its text.
    val inset = ((sizes.controlMd - line) / 2).coerceAtLeast(0.dp)

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        // The input carries the label for a screen reader, which would otherwise hear it twice.
        if (labelShown) FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        BasicTextField(
            value = edit.shown(value),
            onValueChange = { change ->
                val changed = edit.take(change)
                val next = change.text
                when {
                    // Only the caret moved.
                    !changed -> Unit
                    maxLength == null || next.length <= maxLength -> edited(next)
                    // A paste into a field with room left fills what room there is.
                    value.length < maxLength -> edited(limited(next, maxLength))
                    // Full: the keystroke is dropped rather than pushing the last character out.
                    else -> Unit
                }
            },
            modifier = Modifier
                // Before the field's own keys. In a text area Enter is no action of the field: it
                // starts a line, also while a phone's keyboard still composes the word before it.
                .onPreviewKeyEvent { !(multiline && it.key in EnterKeys) && edit.composes(it) }
                .then(inputModifier)
                .fillMaxWidth()
                .semantics {
                    desktopAccessibleDescription(label, state = accessibleState, error = error)
                    if (error != null) error(error)
                    if (maxLength != null) maxTextLength = maxLength
                },
            enabled = enabled,
            readOnly = readOnly,
            singleLine = !multiline,
            // Both, so the area is `rows` lines tall whatever it holds and scrolls beyond that.
            minLines = lines,
            maxLines = if (multiline) maxRows.coerceAtLeast(lines) else 1,
            textStyle = Typography.body.resolved(if (enabled) colors.fieldText else colors.textDisabled),
            cursorBrush = SolidColor(colors.fieldText),
            visualTransformation = if (masked) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = effectiveKeyboardOptions,
            // Without `onSubmit` the return key keeps what the system does with it.
            keyboardActions = if (onSubmit != null) KeyboardActions(onAny = { onSubmit() }) else KeyboardActions.Default,
            interactionSource = interactions,
            decorationBox = { input ->
                // Around the padding, so that a popup lines up with the edges of the box.
                Box(propagateMinConstraints = true) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = sizes.controlMd)
                            .fieldBox(colors, shape, enabled, focused, invalid = error != null)
                            .padding(start = Space.s3, end = endPadding)
                            .padding(vertical = if (multiline) inset else 0.dp),
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                        verticalAlignment = if (multiline) Alignment.Top else Alignment.CenterVertically,
                    ) {
                        if (leading != null) Slot(line, multiline, leading)
                        Box(
                            modifier = Modifier.weight(1f),
                            contentAlignment = if (multiline) Alignment.TopStart else Alignment.CenterStart,
                        ) {
                            if (value.isEmpty() && placeholder != null) {
                                BasicText(
                                    text = placeholder,
                                    style = Typography.body.resolved(colors.fieldPlaceholder),
                                    maxLines = lines,
                                )
                            }
                            input()
                        }
                        if (trailing != null) Slot(line, multiline, trailing)
                    }
                    anchored?.invoke()
                }
            },
        )
        FieldHelp(error, description, counter = maxLength?.let { "${value.length}/$it" })
    }
}

/** The keys that are Enter. */
val EnterKeys = setOf(Key.Enter, Key.NumPadEnter)

/** The keys that go through a field's list, or step its number. */
val StepKeys = setOf(Key.DirectionUp, Key.DirectionDown)

/**
 * What a field keeps of a text that the app keeps: the caret, which starts at [caret], and what an
 * input method is composing. A text the app gives back leaves both where they are.
 */
@Stable
class FieldEdit(text: String, caret: Int = 0) {
    var value by mutableStateOf(TextFieldValue(text, TextRange(caret)))
        private set

    // The text the app gave, and the one the field had last.
    private var given = text
    private var last = text

    // Whether the app gave another text than the one being composed, as for an option pressed or a
    // field cleared: the range is kept with the caret, and nothing is composed in it any more.
    private var replaced = false

    /** What the field shows for the app's [text]. */
    @Composable
    fun shown(text: String): TextFieldValue {
        val shown = value.copy(text = text)
        SideEffect {
            if (shown.selection != value.selection || shown.composition != value.composition) value = shown
            if (given != text) {
                replaced = text != last
                given = text
                last = text
            }
        }
        return shown
    }

    /** Keeps what the person did, and says whether it changed the text and not the caret alone. */
    fun take(change: TextFieldValue): Boolean {
        value = change
        replaced = false
        return (change.text != last).also { last = change.text }
    }

    /**
     * Whether [event] is an Enter or an Escape that ends what an input method is composing. It is
     * the input method's, and the field takes it without doing anything: passed on, it would be the
     * field's own action, or close what is around it.
     *
     * @param others Keys the field acts on besides, which are the input method's as well.
     */
    fun composes(event: KeyEvent, others: Set<Key> = emptySet()): Boolean =
        value.composition != null && !replaced &&
            (event.key in EnterKeys || event.key == Key.Escape || event.key in others)
}

/** The label above a field, which [Select] and [RadioGroup] put above theirs as well. */
@Composable
fun FieldLabel(label: String, enabled: Boolean, modifier: Modifier = Modifier) {
    Text(label, modifier, Typography.label, if (enabled) TextTone.Primary else TextTone.Secondary)
}

/**
 * The line under a field: the error, or else the help, and the counter at the end edge. Draws
 * nothing when there is none of them.
 */
@Composable
fun FieldHelp(
    error: String?,
    description: String?,
    counter: String? = null,
    modifier: Modifier = Modifier,
) {
    if (error == null && description == null && counter == null) return
    // The counter keeps to the end edge, on the line the help or the error starts.
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
        when {
            error != null -> Text(
                error,
                // Announced when it appears, without interrupting what is being read.
                modifier = Modifier.weight(1f).alignByBaseline().semantics { liveRegion = LiveRegionMode.Polite },
                style = Typography.detail,
                tone = TextTone.Danger,
            )
            description != null -> Text(
                description,
                modifier = Modifier.weight(1f).alignByBaseline(),
                style = Typography.detail,
                tone = TextTone.Secondary,
            )
            else -> Spacer(Modifier.weight(1f))
        }
        if (counter != null) {
            Text(counter, Modifier.alignByBaseline(), Typography.footnote, TextTone.Secondary)
        }
    }
}

/**
 * The box of a field: its fill, and an outline that changes with focus and errors. Focus and
 * errors thicken the outline as well as recoloring it, so neither depends on color alone. The
 * outline is drawn inside the box's bounds, so what is in it does not move.
 */
@Composable
fun Modifier.fieldBox(colors: Colors, shape: Shape, enabled: Boolean, focused: Boolean, invalid: Boolean): Modifier {
    val outline = when {
        invalid -> colors.fieldBorderInvalid
        focused -> colors.fieldBorderFocus
        else -> colors.fieldBorder
    }
    val focus = Focus
    return this
        .background(if (enabled) colors.fieldBackground else colors.backgroundDisabled, shape)
        .border(if (focused || invalid) Border.widthThick else Border.widthThin, outline, shape)
        // An invalid field already has a thick danger border, so draw the outer focus ring when
        // it is also focused so keyboard focus remains distinguishable (WCAG 2.4.7).
        .then(
            if (focused && invalid) {
                Modifier.drawWithContent {
                    drawContent()
                    val width = focus.width.toPx()
                    val outset = focus.offset.toPx() + width / 2
                    val ring = shape.createOutline(
                        Size(size.width + outset * 2, size.height + outset * 2),
                        layoutDirection,
                        this,
                    )
                    translate(-outset, -outset) { drawOutline(ring, colors.borderFocus, style = Stroke(width)) }
                }
            } else {
                Modifier
            },
        )
}

/**
 * A slot inside the field's box. In a text area it takes the height of the first line and is
 * centered on it, however tall its content is, so it lines up with the text and adds nothing to
 * the height of the box.
 */
@Composable
private fun Slot(line: Dp, multiline: Boolean, content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalContentColor provides LocalColors.current.fieldPlaceholder) {
        Box(
            modifier = if (multiline) {
                Modifier.height(line).wrapContentHeight(Alignment.CenterVertically, unbounded = true)
            } else {
                Modifier
            },
            contentAlignment = Alignment.Center,
        ) {
            content()
        }
    }
}

/**
 * Disables autocorrect on masked single-line inputs even when the caller supplied a custom
 * [KeyboardType], and defaults unspecified keyboard types to [KeyboardType.Password].
 *
 * @param submits Whether the return key has something to call. Compose calls it for an action of
 *   the keyboard's, and for no other: without one of the app's, that is [ImeAction.Done].
 */
fun resolveFieldKeyboardOptions(
    masked: Boolean,
    keyboardOptions: KeyboardOptions,
    submits: Boolean = false,
): KeyboardOptions {
    val given = keyboardOptions.imeAction
    val options = if (submits && (given == ImeAction.Unspecified || given == ImeAction.Default)) {
        keyboardOptions.copy(imeAction = ImeAction.Done)
    } else {
        keyboardOptions
    }
    if (!masked) return options
    return options.copy(
        autoCorrectEnabled = false,
        keyboardType = if (options.keyboardType == KeyboardType.Unspecified) {
            KeyboardType.Password
        } else {
            options.keyboardType
        },
    )
}

/**
 * The first [max] characters of [text]. A letter outside the basic plane is two characters and
 * is kept whole or left out whole.
 */
fun limited(text: String, max: Int): String {
    if (text.length <= max) return text
    val end = if (max > 0 && text[max - 1].isHighSurrogate()) max - 1 else max
    return text.substring(0, end.coerceAtLeast(0))
}
