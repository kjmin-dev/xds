package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp

enum class DiffViewLayout { Unified, Split }

enum class DiffLineType { Context, Added, Removed }

@Immutable
data class DiffLine(
    val type: DiffLineType,
    val content: String,
    val oldLine: Int? = null,
    val newLine: Int? = null,
)

@Composable
fun DiffView(
    label: String,
    lines: List<DiffLine>,
    modifier: Modifier = Modifier,
    filename: String? = null,
    layout: DiffViewLayout = LocalComponentDefaults.current.diffView.layout ?: DiffViewLayout.Unified,
    showLineNumbers: Boolean = true,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val mono = Typography.detail.copy(fontFamily = FontFamily.Monospace)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = label }
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape),
    ) {
        if (!filename.isNullOrBlank()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(colors.backgroundBase)
                    .padding(horizontal = Space.s3, vertical = Space.s2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BasicText(
                    text = filename,
                    style = Typography.label.copy(
                        color = colors.textPrimary,
                        fontFamily = FontFamily.Monospace,
                    ),
                )
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Border.widthThin)
                    .background(colors.borderDefault),
            )
        }

        if (layout == DiffViewLayout.Unified) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
            ) {
                for (line in lines) {
                    val rowBg = when (line.type) {
                        DiffLineType.Added -> colors.diffAddedBg
                        DiffLineType.Removed -> colors.diffRemovedBg
                        DiffLineType.Context -> colors.backgroundSurface
                    }
                    val textColor = when (line.type) {
                        DiffLineType.Added -> colors.diffAddedText
                        DiffLineType.Removed -> colors.diffRemovedText
                        DiffLineType.Context -> colors.textPrimary
                    }
                    val prefix = when (line.type) {
                        DiffLineType.Added -> "+"
                        DiffLineType.Removed -> "-"
                        DiffLineType.Context -> " "
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(rowBg)
                            .padding(horizontal = Space.s3, vertical = Space.s1),
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (showLineNumbers) {
                            BasicText(
                                text = line.oldLine?.toString() ?: "",
                                modifier = Modifier.widthIn(min = 24.dp),
                                style = mono.copy(color = colors.diffGutter),
                            )
                            BasicText(
                                text = line.newLine?.toString() ?: "",
                                modifier = Modifier.widthIn(min = 24.dp),
                                style = mono.copy(color = colors.diffGutter),
                            )
                        }
                        BasicText(
                            text = prefix,
                            style = mono.copy(color = textColor),
                        )
                        BasicText(
                            text = line.content.ifEmpty { " " },
                            style = mono.copy(color = textColor),
                        )
                    }
                }
            }
        } else {
            val splitRows = buildSplitRows(lines)
            Column(modifier = Modifier.fillMaxWidth()) {
                for ((left, right) in splitRows) {
                    Row(modifier = Modifier.fillMaxWidth()) {
                        SplitDiffCell(
                            line = left,
                            showLineNumbers = showLineNumbers,
                            isLeft = true,
                            modifier = Modifier.weight(1f),
                        )
                        Box(
                            modifier = Modifier
                                .width(Border.widthThin)
                                .background(colors.borderDefault),
                        )
                        SplitDiffCell(
                            line = right,
                            showLineNumbers = showLineNumbers,
                            isLeft = false,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SplitDiffCell(
    line: DiffLine?,
    showLineNumbers: Boolean,
    isLeft: Boolean,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val mono = Typography.detail.copy(fontFamily = FontFamily.Monospace)
    val bg = when (line?.type) {
        DiffLineType.Added -> colors.diffAddedBg
        DiffLineType.Removed -> colors.diffRemovedBg
        else -> colors.backgroundSurface
    }
    val fg = when (line?.type) {
        DiffLineType.Added -> colors.diffAddedText
        DiffLineType.Removed -> colors.diffRemovedText
        else -> colors.textPrimary
    }
    val prefix = when (line?.type) {
        DiffLineType.Added -> "+"
        DiffLineType.Removed -> "-"
        DiffLineType.Context -> " "
        null -> " "
    }
    val num = if (isLeft) line?.oldLine else line?.newLine

    Row(
        modifier = modifier
            .background(bg)
            .padding(horizontal = Space.s2, vertical = Space.s1),
        horizontalArrangement = Arrangement.spacedBy(Space.s2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (showLineNumbers) {
            BasicText(
                text = num?.toString() ?: "",
                modifier = Modifier.widthIn(min = 20.dp),
                style = mono.copy(color = colors.diffGutter),
            )
        }
        BasicText(text = prefix, style = mono.copy(color = fg))
        BasicText(text = line?.content?.ifEmpty { " " } ?: " ", style = mono.copy(color = fg))
    }
}

private fun buildSplitRows(lines: List<DiffLine>): List<Pair<DiffLine?, DiffLine?>> {
    val result = mutableListOf<Pair<DiffLine?, DiffLine?>>()
    var i = 0
    while (i < lines.size) {
        val line = lines[i]
        if (line.type == DiffLineType.Context) {
            result.add(line to line)
            i++
        } else {
            val removed = mutableListOf<DiffLine>()
            val added = mutableListOf<DiffLine>()
            while (i < lines.size && lines[i].type != DiffLineType.Context) {
                if (lines[i].type == DiffLineType.Removed) removed.add(lines[i])
                else added.add(lines[i])
                i++
            }
            val count = maxOf(removed.size, added.size)
            for (k in 0 until count) {
                result.add(removed.getOrNull(k) to added.getOrNull(k))
            }
        }
    }
    return result
}
