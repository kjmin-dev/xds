package acme.ui

import acme.tokens.Border
import acme.tokens.Focus
import acme.tokens.Font
import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.ResolvedTextDirection
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import kotlin.math.roundToInt

enum class MessageRole { User, Assistant, System }

enum class MessageFeedback { Up, Down }

/**
 * One message of a [Conversation], headed by its [author], or by its role in the app's language.
 *
 * @param markdown Draws [content] as Markdown: headings, lists, quotes, code, tables, links and
 *   emphasis. HTML in it stays text, a picture is a link to it, and only `http`, `https` and
 *   `mailto` addresses open.
 * @param streaming More of the message is coming: a cursor pulses at its end, and a screen reader
 *   is told of the message only once it is whole.
 * @param onLinkPress Opens a link of a message in Markdown. Without it [LocalUriHandler] does.
 */
@Composable
fun Message(
    role: MessageRole,
    content: String,
    modifier: Modifier = Modifier,
    markdown: Boolean = false,
    author: String? = null,
    timestamp: String? = null,
    streaming: Boolean = false,
    branchIndex: Int? = null,
    branchCount: Int? = null,
    feedback: MessageFeedback? = null,
    onBranchChange: ((Int) -> Unit)? = null,
    onLinkPress: ((String) -> Unit)? = null,
    onCopy: (() -> Unit)? = null,
    onRegenerate: (() -> Unit)? = null,
    onFeedback: ((MessageFeedback) -> Unit)? = null,
) {
    MessageFrame(
        role = role,
        modifier = modifier,
        author = author,
        timestamp = timestamp,
        streaming = streaming,
        branchIndex = branchIndex,
        branchCount = branchCount,
        feedback = feedback,
        onBranchChange = onBranchChange,
        onCopy = onCopy,
        onRegenerate = onRegenerate,
        onFeedback = onFeedback,
    ) { textColor ->
        if (markdown) {
            MessageMarkdown(content, textColor, streaming, onLinkPress)
        } else {
            MessageText(content, textColor, streaming)
        }
    }
}

/** A message whose [content] the app draws. While [streaming] the cursor is under it. */
@Composable
fun Message(
    role: MessageRole,
    modifier: Modifier = Modifier,
    author: String? = null,
    timestamp: String? = null,
    streaming: Boolean = false,
    branchIndex: Int? = null,
    branchCount: Int? = null,
    feedback: MessageFeedback? = null,
    onBranchChange: ((Int) -> Unit)? = null,
    onCopy: (() -> Unit)? = null,
    onRegenerate: (() -> Unit)? = null,
    onFeedback: ((MessageFeedback) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    MessageFrame(
        role = role,
        modifier = modifier,
        author = author,
        timestamp = timestamp,
        streaming = streaming,
        branchIndex = branchIndex,
        branchCount = branchCount,
        feedback = feedback,
        onBranchChange = onBranchChange,
        onCopy = onCopy,
        onRegenerate = onRegenerate,
        onFeedback = onFeedback,
    ) { textColor ->
        content()
        if (streaming) MessageText("", textColor, streaming = true)
    }
}

@Composable
private fun MessageFrame(
    role: MessageRole,
    modifier: Modifier,
    author: String?,
    timestamp: String?,
    streaming: Boolean,
    branchIndex: Int?,
    branchCount: Int?,
    feedback: MessageFeedback?,
    onBranchChange: ((Int) -> Unit)?,
    onCopy: (() -> Unit)?,
    onRegenerate: (() -> Unit)?,
    onFeedback: ((MessageFeedback) -> Unit)?,
    body: @Composable (Color) -> Unit,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val shape = RoundedCornerShape(Radius.md)
    val bgColor = when (role) {
        MessageRole.User -> colors.messageUserBg
        MessageRole.Assistant -> colors.messageAssistantBg
        MessageRole.System -> colors.backgroundBase
    }
    val textColor = when (role) {
        MessageRole.User -> colors.messageUserText
        MessageRole.Assistant -> colors.messageAssistantText
        MessageRole.System -> colors.textSecondary
    }
    val arrival = LocalArrival.current
    val isNew = remember { arrival() }
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val hasBranches = branchIndex != null && branchCount != null && branchCount > 1
    val hasActions = hasBranches || onCopy != null || onRegenerate != null || onFeedback != null

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bgColor)
            .border(Border.widthThin, colors.borderDefault, shape)
            .padding(Space.s3),
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            BasicText(
                text = author?.takeIf { it.isNotBlank() } ?: when (role) {
                    MessageRole.User -> labels.user
                    MessageRole.Assistant -> labels.assistant
                    MessageRole.System -> labels.system
                },
                modifier = Modifier.weight(1f).semantics { heading() },
                style = Typography.label.resolved(textColor),
            )
            if (!timestamp.isNullOrBlank()) {
                BasicText(timestamp, style = Typography.footnote.resolved(textColor))
            }
        }

        Column(
            modifier = Modifier.semantics {
                // Once it is whole: a screen reader would start over with every word.
                if (isNew && !streaming) liveRegion = LiveRegionMode.Polite
            },
            verticalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            body(textColor)
        }

        if (hasActions) {
            FlowRow(
                itemVerticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s1),
                verticalArrangement = Arrangement.spacedBy(Space.s1),
            ) {
                if (hasBranches && onBranchChange != null) {
                    IconButton(
                        icon = if (rtl) IconName.ChevronRight else IconName.ChevronLeft,
                        label = labels.previousBranch,
                        onClick = { onBranchChange((branchIndex - 1).coerceAtLeast(0)) },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        enabled = branchIndex > 0,
                    )
                    BasicText(
                        text = "${branchIndex + 1}/$branchCount",
                        style = Typography.footnote.resolved(textColor),
                    )
                    IconButton(
                        icon = if (rtl) IconName.ChevronLeft else IconName.ChevronRight,
                        label = labels.nextBranch,
                        onClick = { onBranchChange((branchIndex + 1).coerceAtMost(branchCount - 1)) },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        enabled = branchIndex < branchCount - 1,
                    )
                }
                if (onCopy != null) {
                    IconButton(
                        icon = IconName.Copy,
                        label = labels.copy,
                        onClick = onCopy,
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                    )
                }
                if (onRegenerate != null) {
                    IconButton(
                        icon = IconName.RotateCcw,
                        label = labels.regenerate,
                        onClick = onRegenerate,
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                    )
                }
                if (onFeedback != null) {
                    IconButton(
                        icon = IconName.ThumbsUp,
                        label = labels.helpful,
                        onClick = { onFeedback(MessageFeedback.Up) },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        selected = feedback == MessageFeedback.Up,
                    )
                    IconButton(
                        icon = IconName.ThumbsDown,
                        label = labels.notHelpful,
                        onClick = { onFeedback(MessageFeedback.Down) },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        selected = feedback == MessageFeedback.Down,
                    )
                }
            }
        }
    }
}

/** The text of a message, with a cursor at its end while more of it is coming. */
@Composable
private fun MessageText(text: String, color: Color, streaming: Boolean) {
    if (text.isEmpty() && !streaming) return
    SelectionContainer {
        MessageLine(AnnotatedString(text), Typography.body.resolved(color), streaming)
    }
}

/** One text, with a cursor at its end while more of it is coming. */
@Composable
private fun MessageLine(
    text: AnnotatedString,
    style: TextStyle,
    streaming: Boolean,
    modifier: Modifier = Modifier,
    onTextLayout: (TextLayoutResult) -> Unit = {},
) {
    var laidOut by remember { mutableStateOf<TextLayoutResult?>(null) }
    val gap = Space.s0_5
    val width = Space.s1_5
    val height = Space.s4
    Box {
        BasicText(
            text,
            modifier,
            style = style,
            onTextLayout = {
                laidOut = it
                onTextLayout(it)
            },
        )
        if (streaming) {
            // Beside the text and no part of it: it is not read out, and does not move a word to
            // the next line. The message's padding has room for one at the end of a full line.
            StreamingCursor(
                style.color,
                Modifier
                    // Text is measured from the left, whichever side reading starts at.
                    .align(AbsoluteAlignment.TopLeft)
                    .absoluteOffset {
                        val layout = laidOut ?: return@absoluteOffset IntOffset.Zero
                        val last = layout.layoutInput.text.length
                        val end = layout.getCursorRect(last)
                        val leftward = layout.getParagraphDirection(last) == ResolvedTextDirection.Rtl
                        val x = if (leftward) end.left - (gap + width).toPx() else end.left + gap.toPx()
                        IntOffset(x.roundToInt(), (end.center.y - height.toPx() / 2).roundToInt())
                    }
                    .size(width, height),
            )
        }
    }
}

/**
 * What marks the link of a text that has the focus, and draws nothing: a text tells of its links
 * no more than how it draws them, and the line draws the focus ring where it finds this.
 */
private val Focused = Color.Blue.copy(alpha = 0f)

/** What the lines of a message in Markdown have in common. */
@Immutable
private class MarkdownLook(val color: Color, val links: TextLinkStyles, val open: (String) -> Unit)

/** The blocks of a message in Markdown, of which only those that change are drawn again. */
@Composable
private fun MessageMarkdown(content: String, color: Color, streaming: Boolean, onLinkPress: ((String) -> Unit)?) {
    val blocks = remember(content) { markdownBlocks(content) }
    val colors = LocalColors.current
    val uriHandler = LocalUriHandler.current
    val press by rememberUpdatedState(onLinkPress)
    val look = remember(color, colors, uriHandler) {
        val underlined = SpanStyle(colors.linkText, textDecoration = TextDecoration.Underline)
        MarkdownLook(
            color,
            TextLinkStyles(
                style = underlined,
                focusedStyle = underlined.copy(background = Focused),
                hoveredStyle = underlined.copy(color = colors.linkTextHover),
                pressedStyle = underlined.copy(color = colors.linkTextPressed),
            ),
            open = { href ->
                // An address that nothing on the device opens does nothing, as a dead link does in
                // a browser: the platforms throw for one, and an agent wrote it.
                press?.invoke(href) ?: runCatching { uriHandler.openUri(href) }
            },
        )
    }
    SelectionContainer {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            MarkdownBlocks(blocks, streaming, look)
        }
    }
}

/** The blocks one under another, with the cursor at the end of the last while more is coming. */
@Composable
private fun MarkdownBlocks(blocks: List<MarkdownBlock>, streaming: Boolean, look: MarkdownLook) {
    val holdsCursor = blocks.lastOrNull()?.holdsCursor == true
    blocks.forEachIndexed { index, block ->
        key(index) {
            MarkdownPart(block, streaming && holdsCursor && index == blocks.lastIndex, look)
        }
    }
    if (streaming && !holdsCursor) MessageLine(AnnotatedString(""), Typography.body.resolved(look.color), streaming)
}

@Composable
private fun MarkdownPart(block: MarkdownBlock, streaming: Boolean, look: MarkdownLook) {
    val colors = LocalColors.current
    when (block) {
        is MarkdownBlock.Paragraph -> MarkdownLine(block.runs, Typography.body, streaming, look)
        is MarkdownBlock.Heading -> MarkdownLine(
            block.runs,
            if (block.level == 1) Typography.heading else Typography.bodyStrong,
            streaming,
            look,
            Modifier.semantics { heading() },
        )
        is MarkdownBlock.Code -> CodeBlock(block.text, language = block.language)
        is MarkdownBlock.Quote -> {
            val edge = Border.widthThick
            val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
            Column(
                Modifier
                    .drawBehind {
                        val x = if (rtl) size.width - edge.toPx() else 0f
                        drawRect(colors.borderStrong, Offset(x, 0f), Size(edge.toPx(), size.height))
                    }
                    .padding(start = edge + Space.s3),
                verticalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                MarkdownBlocks(block.blocks, streaming, look)
            }
        }
        is MarkdownBlock.Items -> MarkdownList(block, streaming, look)
        MarkdownBlock.Rule -> Box(Modifier.fillMaxWidth().height(Border.widthThin).background(colors.borderStrong))
        is MarkdownBlock.Grid -> Table(
            label = block.header.joinToString(", "),
            columns = block.header.mapIndexed { index, label ->
                TableColumn(index.toString(), label, end = block.ends.getOrElse(index) { false })
            },
            rows = block.rows.mapIndexed { index, cells -> TableRow(index.toString(), cells) },
        )
    }
}

@Composable
private fun MarkdownList(list: MarkdownBlock.Items, streaming: Boolean, look: MarkdownLook) {
    val style = Typography.body.resolved(look.color)
    // The numbers take the room of the last, so that the items start on one line.
    val measurer = rememberTextMeasurer()
    val last = list.start?.let { "${it + list.items.lastIndex}." }
    val widest = if (last == null) 0 else measurer.measure(last, style).size.width
    val room = with(LocalDensity.current) { widest.toDp() } + Space.s2
    Column(
        Modifier.semantics { collectionInfo = CollectionInfo(rowCount = list.items.size, columnCount = 1) },
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        list.items.forEachIndexed { index, blocks ->
            key(index) {
                Row(Modifier.semantics { collectionItemInfo = CollectionItemInfo(index, 1, 0, 1) }) {
                    // A mark is no part of what the item says, and is not copied with it.
                    DisableSelection {
                        Box(
                            Modifier
                                .widthIn(min = maxOf(room, Space.s6))
                                .padding(end = Space.s2)
                                // A number says where the item is; a dot says nothing.
                                .then(if (list.start == null) Modifier.clearAndSetSemantics {} else Modifier),
                            contentAlignment = Alignment.TopEnd,
                        ) {
                            BasicText(list.start?.let { "${it + index}." } ?: "•", style = style)
                        }
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
                        MarkdownBlocks(blocks, streaming && index == list.items.lastIndex, look)
                    }
                }
            }
        }
    }
}

/** A paragraph or a heading: one text, which wraps and is selected as one. */
@Composable
private fun MarkdownLine(
    runs: List<MarkdownRun>,
    type: TextStyle,
    streaming: Boolean,
    look: MarkdownLook,
    modifier: Modifier = Modifier,
) {
    val strong = Typography.bodyStrong.fontWeight
    // As much smaller than its line as code is than a text of its own.
    val codeSize = (Typography.detail.fontSize.value / Typography.body.fontSize.value).em
    val text = remember(runs, look, strong, codeSize) {
        buildAnnotatedString {
            for (run in runs) {
                val piece = SpanStyle(
                    fontWeight = if (run.bold) strong else null,
                    fontStyle = if (run.italic) FontStyle.Italic else null,
                    fontFamily = if (run.code) FontFamily.Monospace else null,
                    fontSize = if (run.code) codeSize else TextUnit.Unspecified,
                    // One decoration takes the place of another, also of the link around it.
                    textDecoration = when {
                        !run.strike -> null
                        run.href == null -> TextDecoration.LineThrough
                        else -> TextDecoration.combine(listOf(TextDecoration.LineThrough, TextDecoration.Underline))
                    },
                )
                withStyle(piece) { append(run.text) }
            }
            // One link is one element, however many pieces its text has.
            forEachPart(runs, { it.href }) { href, start, end ->
                addLink(LinkAnnotation.Url(href, look.links) { look.open(href) }, start, end)
            }
        }
    }
    val codes = remember(runs) {
        buildList { forEachPart(runs, { if (it.code) it else null }) { _, start, end -> add(TextRange(start, end)) } }
    }
    val colors = LocalColors.current
    val focus = Focus
    val (thin, beside, radius) = Triple(Border.widthThin, Space.s0_5, Radius.sm)
    val tight = Font.lineHeightTight
    var laidOut by remember { mutableStateOf<TextLayoutResult?>(null) }
    // A press focuses a link too, where there is a mouse, and shows no ring.
    var pressed by remember { mutableStateOf(false) }
    MessageLine(
        text,
        type.resolved(look.color),
        streaming,
        modifier
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                    pressed = true
                }
            }
            .drawWithContent {
                drawContent()
                val layout = laidOut?.takeIf { it.layoutInput.text.text == text.text } ?: return@drawWithContent
                fun edge(part: TextRange, outset: DpSize, width: Dp, color: Color) {
                    val out = outset.toSize()
                    for (area in layout.areas(part, tight * density * fontScale)) {
                        drawRoundRect(
                            color,
                            area.topLeft - Offset(out.width, out.height),
                            Size(area.width + 2 * out.width, area.height + 2 * out.height),
                            CornerRadius(radius.toPx()),
                            Stroke(width.toPx()),
                        )
                    }
                }
                // The edge takes a part of the space beside the letters, as a text has no room of
                // its own for one.
                for (code in codes) edge(code, DpSize(beside, 0.dp), thin, colors.borderDefault)
                val focused = layout.focusedLink()
                if (focused != null && !pressed) edge(focused, DpSize(focus.offset, focus.offset), focus.width, colors.borderFocus)
            },
        onTextLayout = {
            laidOut = it
            if (it.focusedLink() == null) pressed = false
        },
    )
}

private fun TextLayoutResult.focusedLink(): TextRange? =
    layoutInput.text.spanStyles.firstOrNull { it.item.background == Focused }?.let { TextRange(it.start, it.end) }

/** Goes over the pieces that follow each other with the same [key], but for those without one. */
private fun <T : Any> forEachPart(runs: List<MarkdownRun>, key: (MarkdownRun) -> T?, action: (T, Int, Int) -> Unit) {
    var at = 0
    var start = 0
    runs.forEachIndexed { index, run ->
        if (index == 0 || key(run) != key(runs[index - 1])) start = at
        at += run.text.length
        val part = key(run)
        if (part != null && key(runs.getOrNull(index + 1) ?: MarkdownRun("")) != part) action(part, start, at)
    }
}

/** Where a part of a text is drawn: a box on each of its lines, as high as [scale] makes the letters. */
private fun TextLayoutResult.areas(part: TextRange, scale: Float): List<Rect> =
    (getLineForOffset(part.start)..getLineForOffset(part.end - 1)).map { line ->
        val first = getBoundingBox(maxOf(part.start, getLineStart(line)))
        val last = getBoundingBox(minOf(part.end, getLineEnd(line)) - 1)
        val middle = (getLineTop(line) + getLineBottom(line)) / 2
        val half = layoutInput.style.fontSize.value * scale / 2
        Rect(minOf(first.left, last.left), middle - half, maxOf(first.right, last.right), middle + half)
    }

/** Shows that more of the message is coming. It pulses, and stays still when less motion was asked for. */
@Composable
private fun StreamingCursor(color: Color, modifier: Modifier) {
    val pulse = if (LocalReducedMotion.current) {
        null
    } else {
        rememberInfiniteTransition().animateFloat(
            initialValue = 1f,
            targetValue = 0.2f,
            animationSpec = infiniteRepeatable(tween(Motion.durationPulse), RepeatMode.Reverse),
        )
    }
    Box(
        modifier
            .graphicsLayer { alpha = pulse?.value ?: 1f }
            .background(color, RoundedCornerShape(Border.widthThick)),
    )
}

/** A piece of a line and how it is drawn. */
@Immutable
internal data class MarkdownRun(
    val text: String,
    val bold: Boolean = false,
    val italic: Boolean = false,
    val strike: Boolean = false,
    val code: Boolean = false,
    /** Where the text leads: an address with `http`, `https` or `mailto`, and no other. */
    val href: String? = null,
)

/** A block of a message in Markdown. One that says the same is equal, and is not drawn again. */
@Immutable
internal sealed interface MarkdownBlock {
    @Immutable
    data class Paragraph(val runs: List<MarkdownRun>) : MarkdownBlock

    @Immutable
    data class Heading(val level: Int, val runs: List<MarkdownRun>) : MarkdownBlock

    @Immutable
    data class Code(val language: String?, val text: String) : MarkdownBlock

    @Immutable
    data class Quote(val blocks: List<MarkdownBlock>) : MarkdownBlock

    /** [start] is the number of the first item, in a list that is numbered. */
    @Immutable
    data class Items(val start: Int?, val items: List<List<MarkdownBlock>>) : MarkdownBlock

    data object Rule : MarkdownBlock

    /** [ends] says of each column whether its cells are at the end of it. */
    @Immutable
    data class Grid(val ends: List<Boolean>, val header: List<String>, val rows: List<List<String>>) : MarkdownBlock

    /** Whether the cursor of a message that streams in goes on after the text of this block. */
    val holdsCursor: Boolean
        get() = when (this) {
            is Paragraph, is Heading -> true
            is Quote -> blocks.isNotEmpty()
            is Items -> !items.lastOrNull().isNullOrEmpty()
            is Code, Rule, is Grid -> false
        }
}

/** How deep quotes, lists and marks may go in each other. */
private const val MaxDepth = 8
private const val MaxAddress = 2048

/** A row has every column of its table, so few characters ask for as many cells as they like. */
private const val MaxColumns = 64

/** The white space of the web's reader, which is not quite Kotlin's. */
private fun Char.isSpace(): Boolean = when (this) {
    in '\t'..'\r', ' ', '\u00a0', '\u1680', in '\u2000'..'\u200a', '\u2028', '\u2029', '\u202f', '\u205f',
    '\u3000', '\ufeff',
    -> true
    else -> false
}

private fun Char?.isPartOfWord(): Boolean = this != null &&
    (
        this == '_' || isLetter() || category == CharCategory.DECIMAL_DIGIT_NUMBER ||
            category == CharCategory.LETTER_NUMBER || category == CharCategory.OTHER_NUMBER
        )

private fun Char.isMark() = this in '!'..'/' || this in ':'..'@' || this in '['..'`' || this in '{'..'~'

private fun String.stripped() = trim { it.isSpace() }

/** How many times [char] is repeated from [at]. */
private fun String.runLength(at: Int, char: Char): Int {
    var end = at
    while (end < length && this[end] == char) end++
    return end - at
}

private fun String.skipSpace(from: Int): Int {
    var end = from
    while (end < length && this[end].isSpace()) end++
    return end
}

/** Where the address from [from] ends: at a space or at an angle bracket. */
private fun String.addressEnd(from: Int): Int {
    var end = from
    while (end < length && !this[end].isSpace() && this[end] != '<' && this[end] != '>') end++
    return end
}

/** How long the part before the address is that starts at [at], for one of the web. */
private fun String.webScheme(at: Int): Int? =
    listOf("https://", "http://").firstOrNull { startsWith(it, at, ignoreCase = true) }?.length

private fun String.isSafeAddress(): Boolean {
    val start = webScheme(0) ?: if (startsWith("mailto:", ignoreCase = true)) "mailto:".length else return false
    return length > start && addressEnd(0) == length
}

/** Where the code that opens with [length] backticks at [at] closes, or null. */
private fun String.codeEnd(at: Int, length: Int): Int? {
    var i = at + length
    while (i < this.length) {
        val run = runLength(i, '`')
        if (run == length) return i
        i += run.coerceAtLeast(1)
    }
    return null
}

/** Where what opens with [length] of [mark] before [from] closes, or null. */
private fun String.emphasisEnd(from: Int, mark: Char, length: Int): Int? {
    var i = from
    while (i < this.length) {
        when (this[i]) {
            '\\' -> i += 2
            '`' -> {
                val run = runLength(i, '`')
                i = (codeEnd(i, run) ?: i) + run
            }
            mark -> {
                val run = runLength(i, mark)
                val closes = !this[i - 1].isSpace() && (mark != '_' || !getOrNull(i + run).isPartOfWord())
                // Of a longer run the inner emphasis takes the first ones: `**a *b***`.
                if (closes && run >= length && i + run - length > from) return i + run - length
                i += run
            }
            else -> i++
        }
    }
    return null
}

private class FoundLink(val label: String, val href: String, val end: Int)

/** The text and the address of a link whose text opens at [at] with `[`, and where it ends. */
private fun String.linkAt(at: Int): FoundLink? {
    var depth = 0
    var close = at
    while (close < length) {
        when (this[close]) {
            '\\' -> close++
            '[' -> if (++depth > MaxDepth) return null
            ']' -> if (--depth == 0) break
        }
        close++
    }
    if (getOrNull(close + 1) != '(') return null
    val start = close + 2 + runLength(close + 2, ' ')
    // An address may hold brackets of its own: `…/Rust_(language)`.
    var open = 0
    var end = start
    while (end < length && !this[end].isSpace()) {
        // No address goes on for this long, and looking for its end would for each that does not end.
        if (open > MaxDepth || end - start > MaxAddress) return null
        if (this[end] == '(') open++ else if (this[end] == ')' && --open < 0) break
        end++
    }
    var after = skipSpace(end)
    val quote = getOrNull(after)
    if (after > end && (quote == '"' || quote == '\'')) {
        val title = indexOf(quote, after + 1)
        if (title < 0) return null
        after = skipSpace(title + 1)
    }
    if (getOrNull(after) != ')') return null
    val href = substring(start, end)
    val bare = if (href.length > 1 && href.startsWith('<') && href.endsWith('>')) href.substring(1, href.length - 1) else href
    return FoundLink(substring(at + 1, close), bare, after + 1)
}

/** The address of the web that starts at [at], which ends before the punctuation of its sentence. */
private fun String.bareAddress(at: Int): String? {
    val start = at + (webScheme(at) ?: return null)
    var end = addressEnd(start)
    while (end > start && this[end - 1] in ".,:;!?'\")]*_~`") end--
    return if (end > start) substring(at, end) else null
}

/**
 * The pieces of a [text], drawn as [style] is. What is further than [MaxDepth] marks deep stays
 * text, so that no message can ask for more than the reader can hold.
 */
private fun markdownRuns(text: String, style: MarkdownRun = MarkdownRun(""), depth: Int = 0): List<MarkdownRun> {
    if (depth > MaxDepth) return if (text.isEmpty()) emptyList() else listOf(style.copy(text = text))
    // The marks that nothing closes from here on, which are not looked for again.
    val unclosed = mutableSetOf<Pair<Char, Int>>()
    val runs = mutableListOf<MarkdownRun>()
    val plain = StringBuilder()
    fun flush() {
        if (plain.isNotEmpty()) runs += style.copy(text = plain.toString())
        plain.clear()
    }
    fun closing(mark: Char, length: Int, find: () -> Int?): Int? {
        if (mark to length in unclosed) return null
        return find().also { if (it == null) unclosed += mark to length }
    }
    var at = 0
    while (at < text.length) {
        val char = text[at]
        val next = text.getOrNull(at + 1)
        val before = text.getOrNull(at - 1)
        if (char == '\\' && next != null && next.isMark()) {
            plain.append(next)
            at += 2
            continue
        }
        if (char == '`') {
            val length = text.runLength(at, '`')
            val end = closing('`', length) { text.codeEnd(at, length) }
            if (end == null) {
                plain.append(text, at, at + length)
                at += length
                continue
            }
            flush()
            val code = text.substring(at + length, end).replace('\n', ' ')
            // A space on both sides is there to keep a backtick of the code from the quotes.
            val padded = code.startsWith(' ') && code.endsWith(' ') && code.any { it != ' ' }
            val inner = if (padded) code.substring(1, code.length - 1) else code
            if (inner.isNotEmpty()) runs += style.copy(text = inner, code = true)
            at = end + length
            continue
        }
        // A picture is not loaded, which would tell its server that the message was read: its
        // text is a link to it.
        val bracket = if (char == '!' && next == '[') at + 1 else if (char == '[') at else null
        val link = bracket?.let(text::linkAt)
        if (link != null) {
            flush()
            val inner = if (link.href.isSafeAddress()) style.copy(href = link.href) else style
            runs += markdownRuns(link.label.ifEmpty { link.href }, inner, depth + 1)
            at = link.end
            continue
        }
        if (char == '<') {
            val end = text.addressEnd(at + 1)
            val address = text.substring(at + 1, end)
            if (text.getOrNull(end) == '>' && address.isSafeAddress()) {
                flush()
                val shown = if (address.startsWith("mailto:", ignoreCase = true)) address.drop("mailto:".length) else address
                runs += style.copy(text = shown, href = address)
                at = end + 1
                continue
            }
        }
        if ((char == 'h' || char == 'H') && style.href == null && !before.isPartOfWord()) {
            val address = text.bareAddress(at)
            if (address != null) {
                flush()
                runs += style.copy(text = address, href = address)
                at += address.length
                continue
            }
        }
        if (char == '*' || char == '_' || char == '~') {
            val length = text.runLength(at, char)
            val opens = text.getOrNull(at + length)?.isSpace() == false && (char != '_' || !before.isPartOfWord())
            val taken = if (char != '~') length.coerceAtMost(3) else if (length == 2) 2 else 0
            val end = if (opens && taken > 0) {
                closing(char, taken) { text.emphasisEnd(at + taken, char, taken) }
            } else {
                null
            }
            if (end == null) {
                plain.append(text, at, at + length)
                at += length
                continue
            }
            flush()
            val inner = style.copy(
                strike = style.strike || char == '~',
                bold = style.bold || char != '~' && taken != 1,
                italic = style.italic || char != '~' && taken != 2,
            )
            runs += markdownRuns(text.substring(at + taken, end), inner, depth + 1)
            at = end + taken
            continue
        }
        plain.append(char)
        at++
    }
    flush()
    return runs
}

/** The line after the spaces that a mark may have before it, which are three, or null. */
private fun String.unindented(): String? = runLength(0, ' ').let { if (it > 3) null else substring(it) }

private class Fence(val mark: Char, val length: Int, val language: String?)

private fun String.fence(): Fence? {
    val line = unindented() ?: return null
    val mark = line.firstOrNull()?.takeIf { it == '`' || it == '~' } ?: return null
    val length = line.runLength(0, mark)
    val info = line.substring(length)
    if (length < 3 || '`' in info) return null
    return Fence(mark, length, info.stripped().takeWhile { !it.isSpace() }.ifEmpty { null })
}

private fun String.closes(fence: Fence): Boolean {
    val line = unindented() ?: return false
    val length = line.runLength(0, fence.mark)
    return length >= fence.length && line.skipSpace(length) == line.length
}

/** The level of a heading and its text, which may be closed by as many marks as one likes. */
private fun String.heading(): Pair<Int, String>? {
    val line = unindented() ?: return null
    val level = line.runLength(0, '#')
    if (level !in 1..6 || (line.length > level && line[level] != ' ')) return null
    val text = line.substring(level).stripped()
    val open = text.trimEnd('#')
    val closed = open.isEmpty() || (open.length < text.length && open.endsWith(' '))
    return level to if (closed) open.stripped() else text
}

private fun String.isRule(): Boolean {
    val line = unindented() ?: return false
    val mark = line.firstOrNull()?.takeIf { it in "-*_" } ?: return false
    return line.all { it == mark || it.isSpace() } && line.count { it == mark } >= 3
}

/** What a line quotes, or null for one that quotes nothing. */
private fun String.quoted(): String? = unindented()?.takeIf { it.startsWith('>') }?.drop(1)?.removePrefix(" ")

/** The mark that starts an item: a [bullet], or a [number] of a list that has them. */
private class ItemMark(val bullet: Char?, val number: String, val length: Int, val spaced: Boolean)

private fun String.itemMark(): ItemMark? {
    val line = unindented() ?: return null
    val number = line.takeWhile { it in '0'..'9' }
    val bullet = line.firstOrNull()?.takeIf { it in "-*+" }
    val mark = when {
        bullet != null -> 1
        number.length in 1..9 && line.getOrNull(number.length).let { it == '.' || it == ')' } -> number.length + 1
        else -> return null
    }
    val spaces = line.runLength(mark, ' ')
    if (spaces == 0 && line.length > mark) return null
    return ItemMark(bullet, number, length - line.length + mark + spaces, spaces > 0)
}

/** Whether the line parts the names of the columns of a table from its rows. */
private fun String.isDivider(): Boolean = stripped().removePrefix("|").removeSuffix("|").split('|').all { cell ->
    val dashes = cell.stripped().removePrefix(":").removeSuffix(":")
    dashes.isNotEmpty() && dashes.all { it == '-' }
}

/** The cells of a row of a table: between the bars that are not escaped. */
private fun String.cells(): List<String> {
    val text = stripped().removePrefix("|")
    val found = mutableListOf<String>()
    val cell = StringBuilder()
    var i = 0
    while (i < text.length) {
        if (text[i] == '\\' && text.getOrNull(i + 1) == '|') {
            cell.append('|')
            i++
        } else if (text[i] == '|') {
            found += cell.toString()
            cell.clear()
        } else {
            cell.append(text[i])
        }
        i++
    }
    if (cell.toString().stripped().isNotEmpty() || !text.endsWith('|')) found += cell.toString()
    // A cell is text, as everywhere in a table.
    return found.map { one -> markdownRuns(one.stripped()).said() }
}

/**
 * The blocks of a message written in Markdown: what agents write of CommonMark and of GitHub's
 * tables. HTML stays text, and so does whatever is not closed yet while the message streams in.
 * The other clients read the same, which `design/markdown-cases.json` holds them to.
 */
internal fun markdownBlocks(content: String): List<MarkdownBlock> =
    MarkdownLines(content.replace("\r\n", "\n").replace('\r', '\n').replace("\t", "    ").split('\n'), 0).blocks()

/** Reads [lines] from the first to the last, [depth] quotes and lists deep. */
private class MarkdownLines(private val lines: List<String>, private val depth: Int) {
    private var at = 0

    private fun isBlank(index: Int) = lines.getOrNull(index).let { it == null || it.skipSpace(0) == it.length }

    fun blocks(): List<MarkdownBlock> {
        val blocks = mutableListOf<MarkdownBlock>()
        val paragraph = mutableListOf<String>()
        fun flush() {
            // A line of its own stays one: people and agents end one where they mean it.
            if (paragraph.isNotEmpty()) blocks += MarkdownBlock.Paragraph(markdownRuns(paragraph.joinToString("\n")))
            paragraph.clear()
        }
        while (at < lines.size) {
            if (isBlank(at)) {
                flush()
                at++
                continue
            }
            val block = blockHere(inParagraph = paragraph.isNotEmpty())
            if (block == null) {
                paragraph += lines[at++].stripped()
            } else {
                flush()
                blocks += block
            }
        }
        flush()
        return blocks
    }

    /** The block that the next line starts, which is then read to its end, or null for a line of text. */
    private fun blockHere(inParagraph: Boolean): MarkdownBlock? {
        val line = lines[at]
        line.fence()?.let { return code(it) }
        line.heading()?.let { (level, text) ->
            at++
            return MarkdownBlock.Heading(level, markdownRuns(text))
        }
        if (line.isRule()) {
            at++
            return MarkdownBlock.Rule
        }
        if (depth < MaxDepth) {
            if (line.quoted() != null) return quote()
            val item = line.itemMark()
            // Within a paragraph a number starts a list only at one, so that a year does not.
            if (item != null && (!inParagraph || item.spaced && (item.bullet != null || item.number == "1"))) {
                return list(item)
            }
        }
        return if (inParagraph) null else table()
    }

    private fun code(fence: Fence): MarkdownBlock {
        val inside = mutableListOf<String>()
        at++
        while (at < lines.size && !lines[at].closes(fence)) inside += lines[at++]
        at++
        return MarkdownBlock.Code(fence.language, inside.joinToString("\n"))
    }

    private fun quote(): MarkdownBlock {
        val inside = mutableListOf<String>()
        while (true) {
            inside += lines.getOrNull(at)?.quoted() ?: break
            at++
        }
        return MarkdownBlock.Quote(MarkdownLines(inside, depth + 1).blocks())
    }

    private fun list(first: ItemMark): MarkdownBlock {
        val items = mutableListOf<List<MarkdownBlock>>()
        while (at < lines.size) {
            val mark = lines[at].itemMark()
            if (mark == null || mark.bullet != first.bullet || lines[at].isRule()) break
            items += MarkdownLines(itemLines(mark), depth + 1).blocks()
            while (at < lines.size && isBlank(at)) at++
        }
        // At most nine digits, which an Int holds.
        return MarkdownBlock.Items(first.number.toIntOrNull(), items)
    }

    /** The lines of the item that starts here, without what they are moved in by. */
    private fun itemLines(mark: ItemMark): List<String> {
        val indent = mark.length + if (mark.spaced) 0 else 1
        val inside = mutableListOf(lines[at++].substring(mark.length))
        while (at < lines.size) {
            val next = lines[at]
            val room = next.skipSpace(0)
            when {
                // A line between items, or in one that goes on after it.
                isBlank(at) -> if (isBlank(at + 1)) return inside else inside += ""
                room >= minOf(indent, 2) || (room > 0 && next.substring(room).itemMark() != null) ->
                    inside += next.substring(minOf(room, indent))
                next.itemMark() != null || isBlank(at - 1) -> return inside
                next.fence() != null || next.heading() != null || next.quoted() != null || next.isRule() -> return inside
                else -> inside += next
            }
            at++
        }
        return inside
    }

    private fun table(): MarkdownBlock? {
        val divider = lines.getOrNull(at + 1)
        if ('|' !in lines[at] || divider == null || !divider.isDivider()) return null
        val header = lines[at].cells()
        val ends = divider.cells().map { it.endsWith(':') }
        if (header.size != ends.size || header.size > MaxColumns) return null
        at += 2
        val rows = mutableListOf<List<String>>()
        while (at < lines.size && '|' in lines[at]) {
            val row = lines[at++].cells()
            rows += header.indices.map { row.getOrElse(it) { "" } }
        }
        return MarkdownBlock.Grid(ends, header, rows)
    }
}

private fun List<MarkdownRun>.said() = joinToString("") { it.text }

/** What a message in Markdown says, without its marks: for a screen reader, or to copy. */
internal fun markdownText(blocks: List<MarkdownBlock>): String = blocks.flatMap { block ->
    when (block) {
        is MarkdownBlock.Paragraph -> listOf(block.runs.said())
        is MarkdownBlock.Heading -> listOf(block.runs.said())
        is MarkdownBlock.Code -> listOf(block.text)
        is MarkdownBlock.Quote -> listOf(markdownText(block.blocks))
        is MarkdownBlock.Items -> block.items.map(::markdownText)
        is MarkdownBlock.Grid -> (listOf(block.header) + block.rows).map { it.joinToString(" ") }
        // A rule says nothing.
        MarkdownBlock.Rule -> emptyList()
    }
}.joinToString("\n")
