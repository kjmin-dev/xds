package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow

@Immutable
data class PromptOption(
    val value: String,
    val label: String,
)

@Immutable
data class PromptAttachment(
    val id: String,
    val label: String,
)

// `@` or `/` at the start of the word before the caret, and what is typed after it.
private val Trigger = Regex("""(?:^|\s)([@/])(\S*)$""")

/**
 * Multiline composer for prompts. It grows with its text from two lines to eight, then scrolls.
 * With a pointer, Enter calls [onSubmit] and Shift+Enter starts a line; on touch, Enter starts a
 * line.
 *
 * @param onTrigger Called as `@` or `/` starts the word before the caret, with that character and
 *   what is typed after it.
 */
@Composable
fun PromptInput(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    enabled: Boolean = true,
    streaming: Boolean = false,
    models: List<PromptOption> = emptyList(),
    model: String? = null,
    attachments: List<PromptAttachment> = emptyList(),
    submitLabel: String = LocalLabels.current.send,
    stopLabel: String = LocalLabels.current.stop,
    attachLabel: String = LocalLabels.current.attach,
    onValueChange: ((String) -> Unit)? = null,
    onSubmit: ((String) -> Unit)? = null,
    onStop: (() -> Unit)? = null,
    onModelChange: ((String) -> Unit)? = null,
    onAttach: (() -> Unit)? = null,
    onRemoveAttachment: ((String) -> Unit)? = null,
    onTrigger: ((String, String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val shape = RoundedCornerShape(Radius.md)
    val canSubmit = enabled && !streaming && onSubmit != null && value.isNotBlank()
    var composing by remember { mutableStateOf(false) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape)
            .padding(Space.s3),
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        if (attachments.isNotEmpty()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                for (item in attachments) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(Radius.full))
                            .background(colors.backgroundBase)
                            .border(Border.widthThin, colors.borderDefault, RoundedCornerShape(Radius.full))
                            .padding(start = Space.s2, end = Space.s1, top = Space.s1, bottom = Space.s1),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Space.s1),
                    ) {
                        BasicText(
                            text = item.label,
                            modifier = Modifier.weight(1f, fill = false),
                            overflow = TextOverflow.Ellipsis,
                            maxLines = 1,
                            style = Typography.footnote.copy(color = colors.textPrimary),
                        )
                        if (onRemoveAttachment != null) {
                            IconButton(
                                icon = IconName.X,
                                label = formatRemoveItemLabel(labels.removeItem, item.label),
                                onClick = { onRemoveAttachment(item.id) },
                                variant = ButtonVariant.Ghost,
                                size = ControlSize.Sm,
                                enabled = enabled,
                            )
                        }
                    }
                }
            }
        }

        FieldFrame(
            label = label,
            value = value,
            onValueChange = { onValueChange?.invoke(it) },
            modifier = Modifier,
            labelShown = true,
            shape = shape,
            description = null,
            error = null,
            placeholder = placeholder,
            enabled = enabled,
            secure = false,
            keyboardOptions = KeyboardOptions.Default,
            onSubmit = null,
            leading = null,
            trailing = null,
            multiline = true,
            rows = 2,
            maxRows = 8,
            maxLength = null,
            inputModifier = if (LocalInput.current == Input.Pointer) {
                Modifier.onPreviewKeyEvent { event ->
                    // Enter that ends an input method's composition is the input method's.
                    val submits = event.key in EnterKeys && !composing && !event.isShiftPressed &&
                        !event.isCtrlPressed && !event.isAltPressed && !event.isMetaPressed
                    if (submits && event.type == KeyEventType.KeyDown && canSubmit) onSubmit(value)
                    submits
                }
            } else {
                Modifier
            },
            onEdited = { edit ->
                composing = edit.composition != null
                val word = Trigger.find(edit.text.take(edit.selection.end))
                if (word != null) onTrigger?.invoke(word.groupValues[1], word.groupValues[2])
            },
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            if (onAttach != null) {
                IconButton(
                    icon = IconName.Paperclip,
                    label = attachLabel,
                    onClick = onAttach,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                    enabled = enabled,
                )
            }

            if (models.isNotEmpty()) {
                val chosen = models.firstOrNull { it.value == model }
                Menu(
                    label = labels.model,
                    items = models.map { option ->
                        MenuItem.Action(
                            label = option.label,
                            onSelect = { onModelChange?.invoke(option.value) },
                            selected = option.value == model,
                        )
                    },
                    modifier = Modifier.weight(1f),
                ) { open ->
                    Button(
                        label = chosen?.label ?: labels.model,
                        onClick = open,
                        // The model alone does not say what it is a choice of.
                        modifier = if (chosen == null) {
                            Modifier
                        } else {
                            Modifier.semantics { desktopAccessibleDescription(labels.model, state = chosen.label) }
                        },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        iconEnd = IconName.ChevronDown,
                        enabled = enabled && onModelChange != null,
                    )
                }
            } else {
                Spacer(Modifier.weight(1f))
            }

            if (streaming) {
                Button(
                    label = stopLabel,
                    onClick = { onStop?.invoke() },
                    variant = ButtonVariant.Danger,
                    size = ControlSize.Sm,
                    iconStart = IconName.Square,
                    enabled = onStop != null,
                )
            } else {
                Button(
                    label = submitLabel,
                    onClick = { onSubmit?.invoke(value) },
                    variant = ButtonVariant.Primary,
                    size = ControlSize.Sm,
                    iconStart = IconName.Send,
                    enabled = canSubmit,
                )
            }
        }
    }
}

private val EnterKeys = setOf(Key.Enter, Key.NumPadEnter)
