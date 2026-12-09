package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha

@Composable
fun FormField(
    label: String,
    description: String? = null,
    error: String? = null,
    required: Boolean = false,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit = {},
) {
    val colors = LocalColors.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (!enabled) 0.6f else 1f),
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Space.s1),
        ) {
            BasicText(
                text = label,
                style = Typography.label.copy(color = colors.textPrimary),
            )
            if (required) {
                BasicText(
                    text = "*",
                    style = Typography.label.copy(color = colors.statusDanger),
                )
            }
        }
        content()
        if (description != null && error == null) {
            BasicText(
                text = description,
                style = Typography.detail.copy(color = colors.textSecondary),
            )
        }
        if (error != null) {
            BasicText(
                text = error,
                style = Typography.detail.copy(color = colors.statusDanger),
            )
        }
    }
}
