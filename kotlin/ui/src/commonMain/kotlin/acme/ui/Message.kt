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
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip

enum class MessageRole { User, Assistant, System }

enum class MessageFeedback { Up, Down }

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
        BasicText(
            text = content,
            style = Typography.body.copy(color = textColor),
        )
    }
}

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
    ) {
        content()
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
    body: @Composable (androidx.compose.ui.graphics.Color) -> Unit,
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
        if (!author.isNullOrBlank() || !timestamp.isNullOrBlank() || streaming) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                ) {
                    if (!author.isNullOrBlank()) {
                        BasicText(
                            text = author,
                            style = Typography.label.copy(color = textColor),
                        )
                    }
                    if (streaming) {
                        StatusDot(tone = StatusDotTone.Accent, size = StatusDotSize.Sm, pulse = true)
                    }
                }
                if (!timestamp.isNullOrBlank()) {
                    BasicText(
                        text = timestamp,
                        style = Typography.footnote.copy(color = colors.textSecondary),
                    )
                }
            }
        }

        body(textColor)

        if (hasActions) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s1),
            ) {
                if (hasBranches && onBranchChange != null) {
                    IconButton(
                        icon = IconName.ChevronLeft,
                        label = labels.previousBranch,
                        onClick = { onBranchChange((branchIndex - 1).coerceAtLeast(0)) },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        enabled = branchIndex > 0,
                    )
                    BasicText(
                        text = "${branchIndex + 1}/$branchCount",
                        style = Typography.footnote.copy(color = colors.textSecondary),
                    )
                    IconButton(
                        icon = IconName.ChevronRight,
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
