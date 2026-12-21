package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip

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

        TextField(
            label = label,
            value = value,
            onValueChange = { next ->
                onValueChange?.invoke(next)
                if (onTrigger != null) {
                    val token = next.substringAfterLast(' ')
                    if (token.startsWith("/") || token.startsWith("@")) {
                        onTrigger(token.take(1), token.drop(1))
                    }
                }
            },
            placeholder = placeholder,
            enabled = enabled,
            multiline = true,
            rows = 2,
            onSubmit = if (!streaming && enabled && value.isNotBlank()) {
                { onSubmit?.invoke(value) }
            } else {
                null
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
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(Space.s1),
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                ) {
                    for (option in models) {
                        Chip(
                            label = option.label,
                            onClick = { onModelChange?.invoke(option.value) },
                            variant = ChipVariant.Standard,
                            selected = option.value == model,
                            enabled = enabled,
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1f))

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
                    enabled = enabled && value.isNotBlank() && onSubmit != null,
                )
            }
        }
    }
}
