package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** One selectable option in a [WheelPicker]. */
@Immutable
data class WheelOption(
    val value: String,
    val label: String,
)

/**
 * Touch-oriented vertical drum selector for choosing one value from an ordered list of options.
 */
@Composable
fun WheelPicker(
    label: String,
    options: List<WheelOption>,
    value: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onValueChange: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val haptic = LocalHapticFeedback.current
    val shape = RoundedCornerShape(Radius.md)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (enabled) 1f else 0.5f)
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        Text(label, style = Typography.label, tone = TextTone.Primary)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 180.dp)
                .clip(shape)
                .background(colors.backgroundSurface)
                .border(Border.widthThin, colors.borderDefault, shape)
                .verticalScroll(rememberScrollState())
                .padding(vertical = Space.s1),
        ) {
            for (option in options) {
                val isSelected = option.value == value
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(if (isSelected) colors.accentSubtle else colors.backgroundSurface)
                        .clickable(enabled = enabled) {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            onValueChange?.invoke(option.value)
                        }
                        .padding(horizontal = Space.s3, vertical = Space.s2)
                        .semantics {
                            role = Role.RadioButton
                            selected = isSelected
                            contentDescription = option.label
                        },
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    BasicText(
                        text = option.label,
                        style = (if (isSelected) Typography.label else Typography.body).copy(
                            color = if (isSelected) colors.accentDefault else colors.textSecondary,
                        ),
                    )
                }
            }
        }
    }
}
