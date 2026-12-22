package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics

@Composable
fun Conversation(
    label: String,
    modifier: Modifier = Modifier,
    empty: String? = null,
    streaming: Boolean = false,
    atBottom: Boolean = true,
    jumpToLatestLabel: String = LocalLabels.current.jumpToLatest,
    onJumpToLatest: (() -> Unit)? = null,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .semantics {
                contentDescription = label
                liveRegion = LiveRegionMode.Polite
            }
            .clip(shape)
            .background(colors.backgroundBase)
            .border(Border.widthThin, colors.borderDefault, shape),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s3),
        ) {
            if (content != null) {
                content()
            } else if (!empty.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = Space.s6),
                    contentAlignment = Alignment.Center,
                ) {
                    BasicText(
                        text = empty,
                        style = Typography.body.copy(color = colors.textSecondary),
                    )
                }
            }
            if (streaming) {
                Spinner(size = SpinnerSize.Sm)
            }
        }

        if (!atBottom && onJumpToLatest != null) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = Space.s3),
            ) {
                Button(
                    label = jumpToLatestLabel,
                    onClick = onJumpToLatest,
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Sm,
                    iconStart = IconName.ArrowDown,
                )
            }
        }
    }
}
