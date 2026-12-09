package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp

@Composable
fun CodeBlock(
    code: String,
    language: String? = null,
    title: String? = null,
    showLineNumbers: Boolean = false,
    copyable: Boolean = true,
    copyLabel: String = LocalLabels.current.copy,
    copiedLabel: String = LocalLabels.current.copied,
    onCopy: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val lines = code.replace("\r\n", "\n").split("\n")
    val showHeader = title != null || language != null || copyable

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.kbdBackground)
            .border(Border.widthThin, colors.borderDefault, shape),
    ) {
        if (showHeader) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(colors.backgroundSurface)
                    .padding(horizontal = Space.s3, vertical = Space.s2),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                ) {
                    if (title != null) {
                        BasicText(
                            text = title,
                            style = Typography.label.copy(color = colors.textPrimary),
                        )
                    }
                    if (language != null) {
                        BasicText(
                            text = language.uppercase(),
                            style = Typography.footnote.copy(
                                color = colors.textSecondary,
                                fontFamily = FontFamily.Monospace,
                            ),
                        )
                    }
                }
                if (copyable) {
                    CopyButton(
                        value = code,
                        label = copyLabel,
                        copiedLabel = copiedLabel,
                        variant = CopyButtonVariant.Ghost,
                        size = CopyButtonSize.Sm,
                        onCopy = onCopy,
                    )
                }
            }
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(Space.s3),
        ) {
            if (showLineNumbers) {
                lines.forEachIndexed { index, line ->
                    Row(horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
                        BasicText(
                            text = "${index + 1}",
                            modifier = Modifier.widthIn(min = 20.dp),
                            style = Typography.detail.copy(
                                color = colors.textSecondary,
                                fontFamily = FontFamily.Monospace,
                            ),
                        )
                        BasicText(
                            text = line.ifEmpty { " " },
                            style = Typography.detail.copy(
                                color = colors.textPrimary,
                                fontFamily = FontFamily.Monospace,
                            ),
                        )
                    }
                }
            } else {
                BasicText(
                    text = code,
                    style = Typography.detail.copy(
                        color = colors.textPrimary,
                        fontFamily = FontFamily.Monospace,
                    ),
                )
            }
        }
    }
}
