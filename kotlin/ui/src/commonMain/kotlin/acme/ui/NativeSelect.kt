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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

/** One option in a [NativeSelect]. */
@Immutable
data class NativeSelectOption(
    val value: String,
    val label: String,
    val disabled: Boolean = false,
)

/**
 * Lightweight platform-native single-option picker wrapping a compact sheet/list picker on
 * Compose targets.
 */
@Composable
fun NativeSelect(
    label: String,
    options: List<NativeSelectOption>,
    modifier: Modifier = Modifier,
    value: String? = null,
    placeholder: String? = null,
    size: ControlSize = LocalComponentDefaults.current.nativeSelect.size ?: ControlSize.Md,
    enabled: Boolean = true,
    error: String? = null,
    onValueChange: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val haptic = LocalHapticFeedback.current
    var expanded by remember { mutableStateOf(false) }

    val selected = options.firstOrNull { it.value == value }
    val displayText = selected?.label ?: placeholder ?: ""
    val minHeight = when (size) {
        ControlSize.Sm -> sizes.controlSm
        ControlSize.Md -> sizes.controlMd
        ControlSize.Lg -> sizes.controlLg
    }
    val shape = RoundedCornerShape(Radius.md)
    val borderColor = if (error != null) colors.statusDanger else colors.fieldBorder

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        Text(label, style = Typography.label, tone = TextTone.Primary)

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = minHeight)
                .alpha(if (enabled) 1f else 0.5f)
                .clip(shape)
                .background(colors.fieldBackground)
                .border(Border.widthThin, borderColor, shape)
                .clickable(enabled = enabled) { expanded = !expanded }
                .padding(horizontal = Space.s3, vertical = Space.s2)
                .semantics {
                    role = Role.DropdownList
                    contentDescription = label
                },
            contentAlignment = Alignment.CenterStart,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = displayText,
                    style = Typography.body,
                    tone = if (selected != null) TextTone.Primary else TextTone.Secondary,
                )
                Icon(
                    name = if (expanded) IconName.ChevronUp else IconName.ChevronDown,
                    size = IconSize.Sm,
                    color = colors.textSecondary,
                )
            }
        }

        if (expanded && enabled) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(colors.backgroundSurface)
                    .border(Border.widthThin, colors.borderDefault, shape)
                    .padding(vertical = Space.s1),
            ) {
                for (option in options) {
                    val isSelected = option.value == value
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .alpha(if (option.disabled) 0.5f else 1f)
                            .background(if (isSelected) colors.accentSubtle else colors.backgroundSurface)
                            .clickable(enabled = !option.disabled) {
                                performAcmeHaptic(haptic, AcmeHaptic.Selection)
                                onValueChange?.invoke(option.value)
                                expanded = false
                            }
                            .padding(horizontal = Space.s3, vertical = Space.s2),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(option.label, style = Typography.body, tone = TextTone.Primary)
                        if (isSelected) {
                            Icon(IconName.Check, size = IconSize.Sm, color = colors.accentDefault)
                        }
                    }
                }
            }
        }

        if (error != null) {
            Text(error, style = Typography.footnote, tone = TextTone.Danger)
        }
    }
}
