package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily

enum class AgentApprovalTone { Low, Medium, High }

enum class AgentApprovalStatus { Pending, Approved, Rejected, Edited }

@Composable
fun AgentApproval(
    title: String,
    modifier: Modifier = Modifier,
    description: String? = null,
    tone: AgentApprovalTone = LocalComponentDefaults.current.agentApproval.tone ?: AgentApprovalTone.Medium,
    status: AgentApprovalStatus = AgentApprovalStatus.Pending,
    details: String? = null,
    approveLabel: String = LocalLabels.current.approve,
    rejectLabel: String = LocalLabels.current.reject,
    editLabel: String = LocalLabels.current.edit,
    onApprove: (() -> Unit)? = null,
    onReject: (() -> Unit)? = null,
    onEdit: (() -> Unit)? = null,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val accentColor = when (tone) {
        AgentApprovalTone.Low -> colors.approvalLow
        AgentApprovalTone.Medium -> colors.approvalMedium
        AgentApprovalTone.High -> colors.approvalHigh
    }
    val statusBadgeTone = when (status) {
        AgentApprovalStatus.Pending -> when (tone) {
            AgentApprovalTone.Low -> BadgeTone.Accent
            AgentApprovalTone.Medium -> BadgeTone.Warning
            AgentApprovalTone.High -> BadgeTone.Danger
        }
        AgentApprovalStatus.Approved -> BadgeTone.Success
        AgentApprovalStatus.Rejected -> BadgeTone.Danger
        AgentApprovalStatus.Edited -> BadgeTone.Accent
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = title }
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape)
            .padding(Space.s4),
        verticalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                Box(
                    modifier = Modifier
                        .size(Space.s2)
                        .clip(CircleShape)
                        .background(accentColor),
                )
                BasicText(
                    text = title,
                    style = Typography.bodyStrong.copy(color = colors.textPrimary),
                )
            }
            Badge(
                label = status.name.lowercase().replaceFirstChar { it.uppercase() },
                tone = statusBadgeTone,
            )
        }

        if (!description.isNullOrBlank()) {
            BasicText(
                text = description,
                style = Typography.body.copy(color = colors.textSecondary),
            )
        }

        if (!details.isNullOrBlank()) {
            val detailShape = RoundedCornerShape(Radius.sm)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(detailShape)
                    .background(colors.backgroundBase)
                    .border(Border.widthThin, colors.borderDefault, detailShape)
                    .padding(Space.s3),
            ) {
                BasicText(
                    text = details,
                    style = Typography.detail.copy(
                        color = colors.textPrimary,
                        fontFamily = FontFamily.Monospace,
                    ),
                )
            }
        }

        if (status == AgentApprovalStatus.Pending) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                if (onApprove != null) {
                    Button(
                        label = approveLabel,
                        onClick = onApprove,
                        variant = ButtonVariant.Primary,
                        size = ControlSize.Sm,
                    )
                }
                if (onEdit != null) {
                    Button(
                        label = editLabel,
                        onClick = onEdit,
                        variant = ButtonVariant.Secondary,
                        size = ControlSize.Sm,
                    )
                }
                if (onReject != null) {
                    Button(
                        label = rejectLabel,
                        onClick = onReject,
                        variant = if (tone == AgentApprovalTone.High) ButtonVariant.Danger else ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                    )
                }
            }
        }
    }
}
