package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha

@Composable
fun Fieldset(
    legend: String,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit = {},
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val borderColor = if (error != null) colors.fieldBorderInvalid else colors.borderDefault

    Column(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (!enabled) 0.6f else 1f)
            .border(Border.widthThin, borderColor, shape)
            .padding(Space.s4),
        verticalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        BasicText(
            text = legend,
            style = Typography.bodyStrong.copy(color = colors.textPrimary),
        )
        if (description != null) {
            BasicText(
                text = description,
                style = Typography.detail.copy(color = colors.textSecondary),
            )
        }
        Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            content()
        }
        if (error != null) {
            BasicText(
                text = error,
                style = Typography.detail.copy(color = colors.statusDanger),
            )
        }
    }
}
