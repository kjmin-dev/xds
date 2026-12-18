package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics

/**
 * Combines an input control with leading or trailing text addons inside one bordered frame and
 * focus ring.
 *
 * @param startAddon Optional text displayed before the input control.
 * @param endAddon Optional text displayed after the input control.
 * @param enabled False renders the group with disabled surfaces and text tokens.
 * @param invalid True highlights the outer frame with the invalid field border token.
 * @param content The input control inside the group.
 */
@Composable
fun InputGroup(
    modifier: Modifier = Modifier,
    startAddon: String? = null,
    endAddon: String? = null,
    enabled: Boolean = true,
    invalid: Boolean = false,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var focused by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(Radius.md)
    val borderColor = when {
        !enabled -> colors.borderDefault
        invalid -> colors.fieldBorderInvalid
        focused -> colors.fieldBorderFocus
        else -> colors.fieldBorder
    }
    val frameBackground = if (enabled) colors.fieldBackground else colors.backgroundDisabled
    val addonBackground = if (enabled) colors.backgroundBase else colors.backgroundDisabled
    val addonTextColor = if (enabled) colors.textSecondary else colors.textDisabled

    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .heightIn(min = sizes.controlMd)
            .onFocusChanged { focused = it.hasFocus }
            .clip(shape)
            .background(frameBackground, shape)
            .border(
                width = if (focused && enabled) Border.widthThick else Border.widthThin,
                color = borderColor,
                shape = shape,
            )
            .then(if (!enabled) Modifier.semantics { disabled() } else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (startAddon != null) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .background(addonBackground)
                    .padding(horizontal = Space.s3),
                contentAlignment = Alignment.Center,
            ) {
                BasicText(
                    text = startAddon,
                    style = Typography.detail.resolved(addonTextColor),
                    maxLines = 1,
                )
            }
            Box(
                Modifier
                    .fillMaxHeight()
                    .width(Border.widthThin)
                    .background(colors.borderDefault),
            )
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight(),
            contentAlignment = Alignment.CenterStart,
        ) {
            content()
        }

        if (endAddon != null) {
            Box(
                Modifier
                    .fillMaxHeight()
                    .width(Border.widthThin)
                    .background(colors.borderDefault),
            )
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .background(addonBackground)
                    .padding(horizontal = Space.s3),
                contentAlignment = Alignment.Center,
            ) {
                BasicText(
                    text = endAddon,
                    style = Typography.detail.resolved(addonTextColor),
                    maxLines = 1,
                )
            }
        }
    }
}
