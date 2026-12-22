package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

/** Size of a [Fab]. */
enum class FabSize { Md, Lg }

/** Visual tone of a [Fab]. */
enum class FabTone { Accent, Neutral }

/** A secondary action item in a [Fab] SpeedDial menu. */
@Immutable
data class FabAction(
    val id: String,
    val label: String,
    val icon: IconName? = null,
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
        FabSize.Md -> Space.s12 + Space.s2
        FabSize.Lg -> Space.s16
    }
    val iconSize = when (size) {
        FabSize.Md -> IconSize.Md
        FabSize.Lg -> IconSize.Lg
    }

    val between = Space.s2
    val pill = RoundedCornerShape(Radius.full)
    val expands = actions.isNotEmpty() && onOpenChange != null
    val expanded = open && actions.isNotEmpty()
    val button = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }
    fun close() {
        // The action that has the focus goes away.
        if (focused) button.requestFocus()
        onOpenChange?.invoke(false)
    }
    val toggle = {
        performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
        if (expands) onOpenChange(!open) else onClick?.invoke()
    }

    Layout(
        modifier = modifier
            .onFocusChanged { focused = it.hasFocus }
            .onPreviewKeyEvent { event ->
                val closes = expanded && event.type == KeyEventType.KeyDown && event.key == Key.Escape
                if (closes) close()
                closes
            },
        // Before the actions it opens, so that the keys and a screen reader go on to them from it,
        // and still drawn under them.
        content = {
            Box(
                modifier = Modifier
                    .size(diameter)
                    .focusRing(CircleShape)
                    .shadow(Shadow.overlay, CircleShape)
                    .clip(CircleShape)
                    .background(bg)
                    .semantics {
                        contentDescription = label
                        if (expands) if (open) collapse { toggle(); true } else expand { toggle(); true }
                    }
                    .focusRequester(button)
                    .clickable(role = Role.Button) { toggle() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(name = if (expanded) IconName.X else icon, size = iconSize, color = fg)
            }
            if (expanded) {
                for (action in actions) {
                    Row(
                        modifier = Modifier
                            .heightIn(min = LocalSizes.current.targetMin)
                            .focusRing(pill)
                            .shadow(Shadow.raised, pill)
                            .clip(pill)
                            .background(colors.fabNeutralBackground)
                            .clickable(role = Role.Button) {
                                performAcmeHaptic(haptic, AcmeHaptic.Selection)
                                onAction?.invoke(action.id)
                                close()
                            }
                            .padding(horizontal = Space.s4, vertical = Space.s2),
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (action.icon != null) Icon(action.icon, size = IconSize.Sm, color = colors.fabNeutralText)
                        BasicText(action.label, style = Typography.label.resolved(colors.fabNeutralText))
                    }
                }
            }
        },
    ) { measurables, constraints ->
        val gap = between.roundToPx()
        val placeables = measurables.map { it.measure(constraints.copy(minWidth = 0, minHeight = 0)) }
        val width = placeables.maxOf { it.width }
        val height = placeables.sumOf { it.height } + gap * (placeables.size - 1)
        layout(width, height) {
            var y = 0
            for (placeable in placeables.drop(1) + placeables.first()) {
                placeable.placeRelative(width - placeable.width, y)
                y += placeable.height + gap
            }
        }
    }
}
