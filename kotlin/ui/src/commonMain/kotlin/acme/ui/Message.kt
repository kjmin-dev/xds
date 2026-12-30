package acme.ui

import acme.tokens.Border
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
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.style.ResolvedTextDirection
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.roundToInt

enum class MessageRole { User, Assistant, System }

enum class MessageFeedback { Up, Down }

/**
 * One message of a [Conversation], headed by its [author], or by its role in the app's language.
 *
 * @param streaming More of the message is coming: a cursor pulses at its end, and a screen reader
 *   is told of the message only once it is whole.
 */
@Composable
fun Message(
    role: MessageRole,
    content: String,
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
        MessageText(content, textColor, streaming)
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
    var laidOut by remember { mutableStateOf<TextLayoutResult?>(null) }
    val gap = Space.s0_5
    val width = Space.s1_5
    val height = Space.s4
    Box {
        SelectionContainer {
            BasicText(text, style = Typography.body.resolved(color), onTextLayout = { laidOut = it })
        }
        if (streaming) {
            // Beside the text and no part of it: it is not read out, and does not move a word to
            // the next line. The message's padding has room for one at the end of a full line.
            StreamingCursor(
                color,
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
