package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** Direction in which [ButtonGroup] arranges its buttons. */
enum class ButtonGroupOrientation {
    Horizontal,
    Vertical,
}

/**
 * Groups related buttons in a row or column with shared spacing or joined borders.
 *
 * @param label Optional accessible group name announced by assistive technology.
 * @param orientation Lays buttons out horizontally or vertically.
 * @param attached Removes the gap between buttons and frames them inside one bordered shape.
 * @param content The buttons grouped together.
 */
@Composable
fun ButtonGroup(
    modifier: Modifier = Modifier,
    label: String? = null,
    orientation: ButtonGroupOrientation = ButtonGroupOrientation.Horizontal,
    attached: Boolean = false,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val groupModifier = modifier
        .then(
            if (attached) {
                Modifier
                    .clip(shape)
                    .border(Border.widthThin, colors.borderControl, shape)
            } else {
                Modifier
            },
        )
        .then(
            if (label != null) {
                Modifier.semantics { contentDescription = label }
            } else {
                Modifier
            },
        )
    val spacing = if (attached) 0.dp else Space.s2

    if (orientation == ButtonGroupOrientation.Vertical) {
        Column(
            modifier = groupModifier,
            verticalArrangement = Arrangement.spacedBy(spacing),
            horizontalAlignment = Alignment.Start,
        ) {
            content()
        }
    } else {
        Row(
            modifier = groupModifier,
            horizontalArrangement = Arrangement.spacedBy(spacing),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            content()
        }
    }
}
