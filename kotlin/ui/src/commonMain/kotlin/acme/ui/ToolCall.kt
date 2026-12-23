package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextDirection

enum class ToolCallStatus { Pending, Running, Success, Error }

@Composable
fun ToolCall(
    name: String,
    status: ToolCallStatus,
    modifier: Modifier = Modifier,
    input: String? = null,
    output: String? = null,
    durationMs: Long? = null,
    open: Boolean? = null,
    defaultOpen: Boolean = false,
    onOpenChange: ((Boolean) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val shape = RoundedCornerShape(Radius.md)
    var uncontrolledOpen by remember { mutableStateOf(defaultOpen) }
    val isOpen = open ?: uncontrolledOpen
    val hasPayload = !input.isNullOrBlank() || !output.isNullOrBlank()

    val canToggle = hasPayload || onOpenChange != null
    val toggle = {
        val next = !isOpen
        if (open == null) uncontrolledOpen = next
        onOpenChange?.invoke(next)
        true
    }

    val statusLabel = when (status) {
        ToolCallStatus.Pending -> labels.statusPending
        ToolCallStatus.Running -> labels.statusRunning
        ToolCallStatus.Success -> labels.statusSuccess
        ToolCallStatus.Error -> labels.statusError
    }
    val badgeTone = when (status) {
        ToolCallStatus.Pending -> BadgeTone.Neutral
        ToolCallStatus.Running -> BadgeTone.Accent
        ToolCallStatus.Success -> BadgeTone.Success
        ToolCallStatus.Error -> BadgeTone.Danger
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                // A screen reader hears whether the details are shown, and can change it.
                .semantics { if (canToggle) if (isOpen) collapse { toggle() } else expand { toggle() } }
                .focusRing(shape)
                .clickable(enabled = canToggle, role = Role.Button) { toggle() }
                .padding(horizontal = Space.s3, vertical = Space.s3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                when (status) {
                    ToolCallStatus.Running -> Spinner(size = SpinnerSize.Sm)
                    ToolCallStatus.Success -> Icon(
                        name = IconName.CircleCheck,
                        size = IconSize.Sm,
                        color = colors.statusSuccess,
                    )
                    ToolCallStatus.Error -> Icon(
                        name = IconName.CircleX,
                        size = IconSize.Sm,
                        color = colors.statusDanger,
                    )
                    ToolCallStatus.Pending -> Icon(
                        name = IconName.Clock,
                        size = IconSize.Sm,
                        color = colors.textSecondary,
                    )
                }
                BasicText(
                    text = name,
                    style = Typography.bodyStrong.copy(
                        color = colors.textPrimary,
                        fontFamily = FontFamily.Monospace,
                    ),
                )
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                if (durationMs != null) {
                    BasicText(
                        text = formatDurationMs(durationMs),
                        style = Typography.footnote.copy(color = colors.textSecondary),
                    )
                }
                Badge(
                    label = statusLabel,
                    tone = badgeTone,
                )
                if (hasPayload) {
                    Icon(
                        name = if (isOpen) IconName.ChevronUp else IconName.ChevronDown,
                        size = IconSize.Sm,
                        color = colors.textSecondary,
                    )
                }
            }
        }

        if (isOpen && hasPayload) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Border.widthThin)
                    .background(colors.borderDefault),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(Space.s3),
                verticalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                if (!input.isNullOrBlank()) {
                    PayloadBlock(heading = labels.toolInput, body = input)
                }
                if (!output.isNullOrBlank()) {
                    PayloadBlock(heading = labels.toolOutput, body = output)
                }
            }
        }
    }
}

@Composable
private fun PayloadBlock(heading: String, body: String) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.sm)
    Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        BasicText(
            text = heading,
            style = Typography.footnote.copy(color = colors.textSecondary),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(shape)
                .background(colors.backgroundBase)
                .border(Border.widthThin, colors.borderDefault, shape)
                .padding(Space.s2),
        ) {
            BasicText(
                text = body,
                style = Typography.detail.copy(
                    color = colors.textPrimary,
                    fontFamily = FontFamily.Monospace,
                    // Code reads from the left in every language.
                    textDirection = TextDirection.Ltr,
                ),
            )
        }
    }
}
