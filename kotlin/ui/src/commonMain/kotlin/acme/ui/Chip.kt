package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow

/**
 * A choice that filters what is shown: a category, a status. Unlike a [Badge] it is pressed.
 * Several usually sit in a [ChipBar].
 *
 * @param onClick Called when the chip is pressed. The chip does not flip `selected` itself.
 * @param selected Tints and outlines the chip and puts a check before its label, in the place
 *   of `iconStart`, so the state does not depend on color. A screen reader says it as well.
 * @param iconStart Drawn before the label, in the label's color.
 */
@Composable
fun Chip(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    variant: ChipVariantStyle = LocalComponentDefaults.current.chip.variant ?: ChipVariant.Standard,
    selected: Boolean = false,
    iconStart: IconName? = null,
    enabled: Boolean = true,
) {
    val theme = acme.tokens.LocalTheme.current
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val mode = LocalMode.current
    val contrast = LocalContrast.current
    val resolved = resolveChipAppearance(variant, theme, colors, mode, contrast)
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    // Disabled is recolored, not faded, and wins over selected, as on a button.
    val fill = when {
        !enabled -> resolved.disabledBackground
        selected && pressed -> resolved.selectedPressedBackground
        selected && hovered -> resolved.selectedHoverBackground
        selected -> resolved.selectedBackground
        pressed -> resolved.pressedBackground
        hovered -> resolved.hoverBackground
        else -> resolved.background
    }
    val text = when {
        !enabled -> resolved.disabledForeground
        selected -> resolved.selectedForeground
        else -> resolved.foreground
    }
    val borderColor = when {
        !enabled -> resolved.disabledBorderColor
        selected -> resolved.selectedBorderColor
        pressed -> resolved.pressedBorderColor
        hovered -> resolved.hoverBorderColor
        else -> resolved.borderColor
    }
    val shape = RoundedCornerShape(resolved.radius)
    val icon = if (selected) IconName.Check else iconStart

    Row(
        modifier = modifier
            // A minimum, not a height: the label may grow with the system's text size. Where the
            // chip is lower than the minimum target, a touch anywhere in the target around it
            // still reaches it, which the theme's view configuration takes care of.
            .defaultMinSize(minHeight = sizes.chip)
            .focusRing(shape)
            .background(fill, shape)
            // Drawn inside the chip's bounds, so selecting a chip does not move its neighbours.
            .then(
                if (borderColor != null) {
                    Modifier.border(resolved.borderWidth, borderColor, shape)
                } else {
                    Modifier
                },
            )
            .toggleable(
                value = selected,
                interactionSource = interactions,
                // No ripple or overlay: the pressed and hover colors are tokens.
                indication = null,
                enabled = enabled,
                role = Role.Button,
                // The caller owns the value, so a press only asks for the change.
                onValueChange = { onClick() },
            )
            .padding(horizontal = Space.s3),
        horizontalArrangement = Arrangement.spacedBy(Space.s1_5),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, size = IconSize.Sm, color = text)
        BasicText(
            text = label,
            style = Typography.label.resolved(text),
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
        )
    }
}
