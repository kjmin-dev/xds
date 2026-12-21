package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** Size of a [Fab]. */
enum class FabSize { Md, Lg }

/** Visual tone of a [Fab]. */
enum class FabTone { Accent, Neutral }

/** A secondary action item in a [Fab] SpeedDial menu. */
@Immutable
data class FabAction(
    val id: String,
    val label: String,
    val icon: IconName,
)

/**
 * Floating action button with optional SpeedDial expandable secondary actions for primary
 * touch workflows.
 */
@Composable
fun Fab(
    icon: IconName,
    label: String,
    modifier: Modifier = Modifier,
    size: FabSize = LocalComponentDefaults.current.fab.size ?: FabSize.Md,
    tone: FabTone = LocalComponentDefaults.current.fab.tone ?: FabTone.Accent,
    actions: List<FabAction> = emptyList(),
    open: Boolean = false,
    onClick: (() -> Unit)? = null,
    onOpenChange: ((Boolean) -> Unit)? = null,
    onAction: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val haptic = LocalHapticFeedback.current
    val bg = when (tone) {
        FabTone.Accent -> colors.fabBackground
        FabTone.Neutral -> colors.fabNeutralBackground
    }
    val fg = when (tone) {
        FabTone.Accent -> colors.fabText
        FabTone.Neutral -> colors.fabNeutralText
    }
    val diameter = when (size) {
        FabSize.Md -> 56.dp
        FabSize.Lg -> 64.dp
    }
    val iconSize = when (size) {
        FabSize.Md -> IconSize.Md
        FabSize.Lg -> IconSize.Lg
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.End,
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        if (open && actions.isNotEmpty()) {
            for (action in actions) {
                Row(
                    modifier = Modifier
                        .shadow(4.dp, RoundedCornerShape(Radius.full))
                        .clip(RoundedCornerShape(Radius.full))
                        .background(colors.fabNeutralBackground)
                        .clickable {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            onAction?.invoke(action.id)
                            onOpenChange?.invoke(false)
                        }
                        .padding(horizontal = Space.s3, vertical = Space.s2)
                        .semantics {
                            role = Role.Button
                            contentDescription = action.label
                        },
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(action.icon, size = IconSize.Sm, color = colors.fabNeutralText)
                    Text(action.label, style = Typography.label, tone = TextTone.Primary)
                }
            }
        }

        Box(
            modifier = Modifier
                .size(diameter)
                .shadow(6.dp, CircleShape)
                .clip(CircleShape)
                .background(bg)
                .clickable {
                    performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                    if (actions.isNotEmpty() && onOpenChange != null) {
                        onOpenChange(!open)
                    } else {
                        onClick?.invoke()
                    }
                }
                .semantics {
                    role = Role.Button
                    contentDescription = label
                },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                name = if (open && actions.isNotEmpty()) IconName.X else icon,
                size = iconSize,
                color = fg,
            )
        }
    }
}
