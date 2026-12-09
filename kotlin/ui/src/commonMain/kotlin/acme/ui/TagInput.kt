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
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.SolidColor

enum class TagInputSize { Sm, Md }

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
    val current = values ?: uncontrolled
    val atLimit = maxTags != null && current.size >= maxTags
    val borderColor = if (error != null) colors.fieldBorderInvalid else colors.fieldBorder
    val paddingV = if (size == TagInputSize.Sm) Space.s1 else Space.s2

    fun commit(raw: String) {
        val nextTag = raw.trim()
        if (nextTag.isEmpty() || atLimit) return
        if (!allowDuplicates && current.any { it.equals(nextTag, ignoreCase = true) }) return
        val next = current + nextTag
        if (values == null) uncontrolled = next
        onValuesChange?.invoke(next)
        draft = ""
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
        FlowRow(
            modifier = Modifier
                .fillMaxWidth()
                .alpha(if (!enabled) 0.5f else 1f)
                .background(colors.fieldBackground, shape)
                .border(Border.widthThin, borderColor, shape)
                .padding(horizontal = Space.s2, vertical = paddingV),
            horizontalArrangement = Arrangement.spacedBy(Space.s1),
            verticalArrangement = Arrangement.spacedBy(Space.s1, Alignment.CenterVertically),
        ) {
            current.forEachIndexed { index, tag ->
                val _a11y = removeLabel.replace("{name}", tag)
                Chip(
                    label = tag,
                    variant = ChipVariant.Standard,
                    iconStart = IconName.X,
                    enabled = enabled,
                    onClick = { removeAt(index) },
                )
            }
            BasicTextField(
                value = draft,
                onValueChange = { text ->
                    if (text.endsWith(",") || text.endsWith("\n")) {
                        commit(text.dropLast(1))
                    } else {
                        draft = text
                    }
                },
                enabled = enabled && !atLimit,
                singleLine = true,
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
