package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType

@Composable
fun NumberField(
    label: String,
    value: Double?,
    onValueChange: (Double?) -> Unit,
    modifier: Modifier = Modifier,
    onCommit: ((Double?) -> Unit)? = null,
    min: Double? = null,
    max: Double? = null,
    step: Double = 1.0,
    locale: String = "en-US",
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    incrementLabel: String? = null,
    decrementLabel: String? = null,
) {
    require(
        (value == null || value.isFinite()) &&
            step.isFinite() &&
            step > 0 &&
            (min == null || min.isFinite()) &&
            (max == null || max.isFinite()) &&
            (min == null || max == null || min <= max)
    )
    var focused by remember { mutableStateOf(false) }
    var draft by remember {
        mutableStateOf(value?.let { formatFieldNumber(normalizeZero(it), locale) } ?: "")
    }
    val edit = remember { FieldEdit(draft) }
    var source by remember { mutableStateOf(value) }
    var lastLocale by remember { mutableStateOf(locale) }
    var committed by remember { mutableStateOf(value) }
    if (source != value) {
        source = value
        committed = value
        lastLocale = locale
        draft = value?.let { formatFieldNumber(normalizeZero(it), locale) } ?: ""
    } else if (lastLocale != locale) {
        lastLocale = locale
        if (!focused) {
            draft = value?.let { formatFieldNumber(normalizeZero(it), locale) } ?: ""
        }
    }
    val labels = LocalLabels.current
    val notifyCommit: (Double?) -> Unit = { next ->
        if (next != committed) {
            committed = next
            onCommit?.invoke(next)
        }
    }
    val commit = {
        val parsed = if (draft.isBlank()) null else parseFieldNumber(draft, locale) ?: value
        val next =
            parsed
                ?.coerceIn(min ?: Double.NEGATIVE_INFINITY, max ?: Double.POSITIVE_INFINITY)
                ?.let(::normalizeZero)
        draft = next?.let { formatFieldNumber(it, locale) } ?: ""
        source = next
        if (next != value) onValueChange(next)
        notifyCommit(next)
        Unit
    }
    val move: (Int) -> Unit = { direction ->
        val next = stepFieldNumber(value, direction, step, min, max)
        draft = formatFieldNumber(next, locale)
        source = next
        if (next != value) onValueChange(next)
        notifyCommit(next)
    }
    FieldFrame(
        label,
        draft,
        { text ->
            draft = text
            if (text.isBlank()) {
                source = null
                if (value != null) onValueChange(null)
            } else
                parseFieldNumber(text, locale)?.let {
                    source = it
                    if (it != value) onValueChange(it)
                }
        },
        modifier,
        labelShown = true,
        shape = RoundedCornerShape(Radius.md),
        description = description,
        error = error,
        placeholder = null,
        enabled = enabled,
        secure = false,
        keyboardOptions =
            KeyboardOptions(
                // Decimal keyboards do not consistently offer a minus key across platforms.
                keyboardType =
                    if (min == null || min < 0) KeyboardType.Ascii else KeyboardType.Decimal,
                imeAction = ImeAction.Done,
            ),
        onSubmit = commit,
        leading = {
            IconButton(
                IconName.Minus,
                decrementLabel ?: labels.decrement,
                { move(-1) },
                variant = ButtonVariant.Ghost,
                size = ControlSize.Md,
                enabled = enabled && (value == null || min == null || value > min),
            )
        },
        trailing = {
            IconButton(
                IconName.Plus,
                incrementLabel ?: labels.increment,
                { move(1) },
                variant = ButtonVariant.Ghost,
                size = ControlSize.Md,
                enabled = enabled && (value == null || max == null || value < max),
            )
        },
        multiline = false,
        rows = 1,
        maxLength = null,
        edit = edit,
        inputModifier =
            Modifier
                .onFocusChanged {
                    if (focused && !it.isFocused) commit()
                    focused = it.isFocused
                }
                .onPreviewKeyEvent { event ->
                    if (edit.composes(event, StepKeys)) return@onPreviewKeyEvent true
                    if (!enabled || event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    when (event.key) {
                        Key.DirectionUp -> {
                            move(1)
                            true
                        }
                        Key.DirectionDown -> {
                            move(-1)
                            true
                        }
                        else -> false
                    }
                },
    )
}
