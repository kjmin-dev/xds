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
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.max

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
    val longest = lines.maxOfOrNull { max(it.oldLine ?: 0, it.newLine ?: 0) } ?: 0
    val measurer = rememberTextMeasurer()
    // As wide as the longest number, so that none wraps and the code lines up.
    val gutter = if (showLineNumbers) {
        with(LocalDensity.current) { measurer.measure("$longest", mono).size.width.toDp() }
    } else {
        null
    }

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

        // Code reads from the left in every language, and its numbers and marks with it.
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            if (layout == DiffViewLayout.Unified) {
                // A changed line is marked across the whole width, however short it is.
                BoxWithConstraints(Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier
                            .horizontalScroll(rememberScrollState())
                            .width(IntrinsicSize.Max)
                            .widthIn(min = maxWidth),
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
                                if (gutter != null) {
                                    LineNumber(line.oldLine, gutter, mono)
                                    LineNumber(line.newLine, gutter, mono)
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
                }
            } else {
                val splitRows = buildSplitRows(lines)
                Column(modifier = Modifier.fillMaxWidth()) {
                    for ((left, right) in splitRows) {
                        Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
                            SplitDiffCell(
                                line = left,
                                gutter = gutter,
                                isLeft = true,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                            )
                            Box(
                                modifier = Modifier
                                    .width(Border.widthThin)
                                    .fillMaxHeight()
                                    .background(colors.borderDefault),
                            )
                            SplitDiffCell(
                                line = right,
                                gutter = gutter,
                                isLeft = false,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SplitDiffCell(
    line: DiffLine?,
    gutter: Dp?,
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
        if (gutter != null) LineNumber(num, gutter, mono)
        BasicText(text = prefix, style = mono.copy(color = fg))
        BasicText(text = line?.content?.ifEmpty { " " } ?: " ", style = mono.copy(color = fg))
    }
}

@Composable
private fun LineNumber(number: Int?, width: Dp, style: TextStyle) {
    BasicText(
        text = number?.toString() ?: "",
        modifier = Modifier.width(width),
        style = style.copy(color = LocalColors.current.diffGutter, textAlign = TextAlign.End),
        softWrap = false,
        maxLines = 1,
    )
}

/** The rows of the split view: removals with the additions after them beside, and what did not change on both sides. */
internal fun buildSplitRows(lines: List<DiffLine>): List<Pair<DiffLine?, DiffLine?>> {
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
            while (i < lines.size && lines[i].type == DiffLineType.Removed) removed.add(lines[i++])
            while (i < lines.size && lines[i].type == DiffLineType.Added) added.add(lines[i++])
            val count = maxOf(removed.size, added.size)
            for (k in 0 until count) {
                result.add(removed.getOrNull(k) to added.getOrNull(k))
            }
        }
    }
    return result
}
