package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.LocalTheme
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/** Visual variant of a [SplitButton]. */
enum class SplitButtonVariant {
    Primary,
    Secondary,
}

/** One secondary action in a [SplitButton]'s dropdown menu. */
@Immutable
data class SplitButtonItem(
    val id: String,
    val label: String,
    val disabled: Boolean = false,
    val danger: Boolean = false,
)

/**
 * Pairs a primary action button with an attached dropdown menu of secondary actions.
 *
 * @param label Visible label of the primary action button.
 * @param items Secondary actions shown when the menu trigger button is pressed.
 * @param onClick Called when the primary action button is pressed.
 * @param onSelect Called with the chosen [SplitButtonItem.id] when a secondary action is selected.
 * @param variant Visual style of both halves, defaulting to [ComponentDefaults.splitButton] or [SplitButtonVariant.Primary].
 * @param size Control height, defaulting to [ComponentDefaults.splitButton] or [ControlSize.Md].
 * @param enabled False disables both the primary button and the menu trigger.
 * @param menuLabel Accessible label for the menu trigger button, defaulting to [Labels]'s `moreActions`.
 */
@Composable
fun SplitButton(
    label: String,
    items: List<SplitButtonItem>,
    onClick: () -> Unit,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
    variant: SplitButtonVariant = LocalComponentDefaults.current.splitButton.variant ?: SplitButtonVariant.Primary,
    size: ControlSize = LocalComponentDefaults.current.splitButton.size ?: ControlSize.Md,
    enabled: Boolean = true,
    menuLabel: String = LocalLabels.current.moreActions,
) {
    val theme = LocalTheme.current
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val mode = LocalMode.current
    val contrast = LocalContrast.current
    val buttonVariant = when (variant) {
        SplitButtonVariant.Primary -> ButtonVariant.Primary
        SplitButtonVariant.Secondary -> ButtonVariant.Secondary
    }
    val appearance = resolveButtonAppearance(buttonVariant, theme, colors, sizes, mode, contrast)

    val height = when (size) {
        ControlSize.Sm -> sizes.controlSm
        ControlSize.Md -> sizes.controlMd
        ControlSize.Lg -> sizes.controlLg
    }
    val horizontalPadding = when (size) {
        ControlSize.Sm -> Space.s3
        ControlSize.Md -> Space.s4
        ControlSize.Lg -> Space.s6
    }
    val iconSize = if (size == ControlSize.Lg) IconSize.Md else IconSize.Sm
    val radius = appearance.radius
    val startShape = RoundedCornerShape(topStart = radius, bottomStart = radius)
    val endShape = RoundedCornerShape(topEnd = radius, bottomEnd = radius)
    val outlineWidth = if (appearance.borderWidth > 0.dp) appearance.borderWidth else Border.widthThin

    val mainInteractions = remember { MutableInteractionSource() }
    val mainHovered by mainInteractions.collectIsHoveredAsState()
    val mainPressed by mainInteractions.collectIsPressedAsState()
    val mainFill = when {
        !enabled -> appearance.disabledBackground
        mainPressed -> appearance.pressed.background
        mainHovered -> appearance.hover.background
        else -> appearance.background
    }
    val mainForeground = when {
        !enabled -> appearance.disabledForeground
        mainPressed -> appearance.pressed.foreground
        mainHovered -> appearance.hover.foreground
        else -> appearance.foreground
    }
    val mainBorder = when {
        !enabled -> appearance.disabledBorderColor
        mainPressed -> appearance.pressed.borderColor
        mainHovered -> appearance.hover.borderColor
        else -> appearance.borderColor
    }

    val dividerColor = when {
        !enabled -> colors.borderDefault
        variant == SplitButtonVariant.Primary -> appearance.foreground.copy(alpha = 0.25f)
        else -> appearance.borderColor ?: colors.borderControl
    }

    val menuItems = remember(items, onSelect) {
        items.map { item ->
            MenuItem.Action(
                label = item.label,
                onSelect = { onSelect(item.id) },
                danger = item.danger,
                enabled = !item.disabled,
            )
        }
    }

    Row(
        modifier = modifier.height(IntrinsicSize.Min),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier
                .defaultMinSize(minHeight = height)
                .fillMaxHeight()
                .focusRing(startShape)
                .background(mainFill, startShape)
                .then(if (mainBorder != null) Modifier.border(outlineWidth, mainBorder, startShape) else Modifier)
                .clickable(
                    interactionSource = mainInteractions,
                    indication = null,
                    enabled = enabled,
                    role = Role.Button,
                    onClick = onClick,
                )
                .padding(horizontal = horizontalPadding),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BasicText(
                text = label,
                style = (if (size == ControlSize.Lg) Typography.bodyStrong else Typography.label).resolved(mainForeground),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }

        Box(
            Modifier
                .fillMaxHeight()
                .width(Border.widthThin)
                .background(dividerColor),
        )

        Menu(
            label = menuLabel,
            items = menuItems,
            align = MenuAlign.End,
        ) { openMenu ->
            val triggerInteractions = remember { MutableInteractionSource() }
            val triggerHovered by triggerInteractions.collectIsHoveredAsState()
            val triggerPressed by triggerInteractions.collectIsPressedAsState()
            val triggerFill = when {
                !enabled -> appearance.disabledBackground
                triggerPressed -> appearance.pressed.background
                triggerHovered -> appearance.hover.background
                else -> appearance.background
            }
            val triggerForeground = when {
                !enabled -> appearance.disabledForeground
                triggerPressed -> appearance.pressed.foreground
                triggerHovered -> appearance.hover.foreground
                else -> appearance.foreground
            }
            val triggerBorder = when {
                !enabled -> appearance.disabledBorderColor
                triggerPressed -> appearance.pressed.borderColor
                triggerHovered -> appearance.hover.borderColor
                else -> appearance.borderColor
            }

            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = height, minHeight = height)
                    .fillMaxHeight()
                    .focusRing(endShape)
                    .background(triggerFill, endShape)
                    .then(if (triggerBorder != null) Modifier.border(outlineWidth, triggerBorder, endShape) else Modifier)
                    .semantics { contentDescription = menuLabel }
                    .clickable(
                        interactionSource = triggerInteractions,
                        indication = null,
                        enabled = enabled,
                        role = Role.Button,
                        onClick = openMenu,
                    )
                    .padding(horizontal = Space.s2),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    name = IconName.ChevronDown,
                    size = iconSize,
                    color = triggerForeground,
                )
            }
        }
    }
}
