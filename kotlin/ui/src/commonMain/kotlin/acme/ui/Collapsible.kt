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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

@Composable
fun Collapsible(
    title: String,
    open: Boolean? = null,
    defaultOpen: Boolean = false,
    enabled: Boolean = true,
    onOpenChange: ((Boolean) -> Unit)? = null,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit = {},
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    var uncontrolledOpen by remember { mutableStateOf(defaultOpen) }
    val isOpen = open ?: uncontrolledOpen

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.accordionBorder, shape),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .alpha(if (!enabled) 0.5f else 1f)
                .clickable(enabled = enabled) {
                    val next = !isOpen
                    if (open == null) uncontrolledOpen = next
                    onOpenChange?.invoke(next)
                }
                .semantics { role = Role.Button }
                .padding(horizontal = Space.s3, vertical = Space.s3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            BasicText(
                text = title,
                style = Typography.bodyStrong.copy(color = colors.textPrimary),
            )
            Icon(
                name = if (isOpen) IconName.ChevronUp else IconName.ChevronDown,
                size = IconSize.Sm,
                color = colors.accordionIcon,
            )
        }
        if (isOpen) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Border.widthThin)
                    .background(colors.accordionBorder),
            )
            Box(modifier = Modifier.fillMaxWidth().padding(Space.s3)) {
                content()
            }
        }
    }
}
