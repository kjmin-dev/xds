package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

/** Visual tone of a [SwipeAction]. */
enum class SwipeActionTone { Accent, Danger }

/** One leading or trailing action revealed by a [SwipeableRow]. */
@Immutable
data class SwipeAction(
    val id: String,
    val label: String,
    val icon: IconName? = null,
    val tone: SwipeActionTone = SwipeActionTone.Accent,
)

private enum class SwipeReveal { None, Leading, Trailing }

/**
 * Touch list row revealing leading and trailing swipe actions with haptic threshold feedback.
 */
@Composable
fun SwipeableRow(
    label: String,
    modifier: Modifier = Modifier,
    leadingActions: List<SwipeAction> = emptyList(),
    trailingActions: List<SwipeAction> = emptyList(),
    onAction: ((String) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val haptic = LocalHapticFeedback.current
    var reveal by remember { mutableStateOf(SwipeReveal.None) }
    var dragAccum by remember { mutableStateOf(0f) }
    val shape = RoundedCornerShape(Radius.md)

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape)
            .pointerInput(leadingActions, trailingActions) {
                detectHorizontalDragGestures(
                    onDragEnd = {
                        when {
                            dragAccum > 48f && leadingActions.isNotEmpty() -> {
                                performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                                reveal = SwipeReveal.Leading
                            }
                            dragAccum < -48f && trailingActions.isNotEmpty() -> {
                                performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                                reveal = SwipeReveal.Trailing
                            }
                            else -> reveal = SwipeReveal.None
                        }
                        dragAccum = 0f
                    },
                    onDragCancel = { dragAccum = 0f },
                    onHorizontalDrag = { _, dragAmount -> dragAccum += dragAmount },
                )
            }
            .semantics { contentDescription = label },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (reveal == SwipeReveal.Leading && leadingActions.isNotEmpty()) {
            for (action in leadingActions) {
                val bg = if (action.tone == SwipeActionTone.Danger) colors.swipeDangerBg else colors.swipeAccentBg
                val fg = if (action.tone == SwipeActionTone.Danger) colors.swipeDangerText else colors.swipeAccentText
                Row(
                    modifier = Modifier
                        .background(bg)
                        .clickable {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            onAction?.invoke(action.id)
                            reveal = SwipeReveal.None
                        }
                        .padding(horizontal = Space.s3, vertical = Space.s3)
                        .semantics {
                            role = Role.Button
                            contentDescription = action.label
                        },
                    horizontalArrangement = Arrangement.spacedBy(Space.s1),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (action.icon != null) {
                        Icon(action.icon, size = IconSize.Sm, color = fg)
                    }
                    BasicText(action.label, style = Typography.label.copy(color = fg))
                }
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = Space.s3, vertical = Space.s3),
        ) {
            content()
        }

        if (reveal == SwipeReveal.Trailing && trailingActions.isNotEmpty()) {
            for (action in trailingActions) {
                val bg = if (action.tone == SwipeActionTone.Danger) colors.swipeDangerBg else colors.swipeAccentBg
                val fg = if (action.tone == SwipeActionTone.Danger) colors.swipeDangerText else colors.swipeAccentText
                Row(
                    modifier = Modifier
                        .background(bg)
                        .clickable {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            onAction?.invoke(action.id)
                            reveal = SwipeReveal.None
                        }
                        .padding(horizontal = Space.s3, vertical = Space.s3)
                        .semantics {
                            role = Role.Button
                            contentDescription = action.label
                        },
                    horizontalArrangement = Arrangement.spacedBy(Space.s1),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (action.icon != null) {
                        Icon(action.icon, size = IconSize.Sm, color = fg)
                    }
                    BasicText(action.label, style = Typography.label.copy(color = fg))
                }
            }
        }
    }
}
