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
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

enum class ReasoningStepStatus { Pending, Running, Done }

@Immutable
data class ReasoningStep(
    val id: String,
    val label: String,
    val detail: String? = null,
    val status: ReasoningStepStatus = ReasoningStepStatus.Done,
)

@Composable
fun Reasoning(
    steps: List<ReasoningStep>,
    modifier: Modifier = Modifier,
    title: String = LocalLabels.current.reasoning,
    summary: String? = null,
    streaming: Boolean = false,
    durationMs: Long? = null,
    open: Boolean? = null,
    defaultOpen: Boolean = false,
    onOpenChange: ((Boolean) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    var uncontrolledOpen by remember { mutableStateOf(defaultOpen) }
    val isOpen = open ?: uncontrolledOpen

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
                .clickable {
                    val next = !isOpen
                    if (open == null) uncontrolledOpen = next
                    onOpenChange?.invoke(next)
                }
                .semantics { role = Role.Button }
                .padding(horizontal = Space.s3, vertical = Space.s3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                if (streaming) {
                    Spinner(size = SpinnerSize.Sm)
                } else {
                    Icon(
                        name = IconName.Sparkles,
                        size = IconSize.Sm,
                        color = colors.accentDefault,
                    )
                }
                Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
                    BasicText(
                        text = title,
                        style = Typography.bodyStrong.copy(color = colors.textPrimary),
                    )
                    if (!summary.isNullOrBlank()) {
                        BasicText(
                            text = summary,
                            style = Typography.footnote.copy(color = colors.textSecondary),
                        )
                    }
                }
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
                Icon(
                    name = if (isOpen) IconName.ChevronUp else IconName.ChevronDown,
                    size = IconSize.Sm,
                    color = colors.textSecondary,
                )
            }
        }

        if (isOpen && steps.isNotEmpty()) {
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
                for (step in steps) {
                    val dotTone = when (step.status) {
                        ReasoningStepStatus.Pending -> StatusDotTone.Neutral
                        ReasoningStepStatus.Running -> StatusDotTone.Accent
                        ReasoningStepStatus.Done -> StatusDotTone.Success
                    }
                    Row(
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                    ) {
                        Box(modifier = Modifier.padding(top = Space.s1)) {
                            StatusDot(
                                tone = dotTone,
                                size = StatusDotSize.Sm,
                                pulse = step.status == ReasoningStepStatus.Running,
                            )
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
                            BasicText(
                                text = step.label,
                                style = Typography.body.copy(color = colors.textPrimary),
                            )
                            if (!step.detail.isNullOrBlank()) {
                                BasicText(
                                    text = step.detail,
                                    style = Typography.footnote.copy(color = colors.textSecondary),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

internal fun formatDurationMs(durationMs: Long): String =
    if (durationMs >= 1000L) {
        val tenths = (durationMs + 50L) / 100L
        "${tenths / 10}.${tenths % 10}s"
    } else {
        "${durationMs}ms"
    }
