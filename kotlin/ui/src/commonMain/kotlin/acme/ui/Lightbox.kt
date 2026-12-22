package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.window.Dialog as PlatformDialog
import androidx.compose.ui.window.DialogProperties
import coil3.compose.AsyncImage

/** One media item displayed in a [Lightbox]. */
@Immutable
data class LightboxItem(
    val id: String,
    val src: String,
    val alt: String,
    val caption: String? = null,
)

/**
 * Fullscreen media viewer overlay supporting item navigation, zoom toggle, captions,
 * and keyboard dismissal.
 */
@Composable
fun Lightbox(
    open: Boolean,
    items: List<LightboxItem>,
    modifier: Modifier = Modifier,
    index: Int = 0,
    closeLabel: String? = null,
    previousLabel: String? = null,
    nextLabel: String? = null,
    onIndexChange: ((Int) -> Unit)? = null,
    onOpenChange: ((Boolean) -> Unit)? = null,
) {
    if (!open || items.isEmpty()) return
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val safeIndex = index.coerceIn(0, items.lastIndex)
    val item = items[safeIndex]
    var zoomed by remember(safeIndex) { mutableStateOf(false) }

    val closeText = closeLabel ?: labels.close
    val prevText = previousLabel ?: labels.previousSlide
    val nextText = nextLabel ?: labels.nextSlide

    PlatformDialog(
        onDismissRequest = { onOpenChange?.invoke(false) },
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = modifier
                .fillMaxSize()
                .background(colors.scrim)
                .padding(Space.s4),
        ) {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "${safeIndex + 1} / ${items.size}",
                        style = Typography.label,
                        tone = TextTone.Primary,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
                        Button(
                            label = labels.zoom,
                            onClick = { zoomed = !zoomed },
                            variant = ButtonVariant.Secondary,
                            size = ControlSize.Sm,
                        )
                        IconButton(
                            icon = IconName.X,
                            label = closeText,
                            onClick = { onOpenChange?.invoke(false) },
                            variant = ButtonVariant.Secondary,
                            size = ControlSize.Sm,
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(vertical = Space.s4),
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(Radius.lg))
                            .background(colors.backgroundSurface)
                            .graphicsLayer {
                                val s = if (zoomed) 1.5f else 1f
                                scaleX = s
                                scaleY = s
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (item.src.isNotBlank()) {
                            AsyncImage(
                                model = item.src,
                                contentDescription = item.alt,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        } else {
                            Box(modifier = Modifier.padding(Space.s8)) {
                                Icon(IconName.Image, size = IconSize.Lg, color = colors.textSecondary)
                            }
                        }
                    }
                }

                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(Space.s3),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    if (item.caption != null) {
                        Text(item.caption, style = Typography.body, tone = TextTone.Primary)
                    }
                    if (items.size > 1) {
                        Row(horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
                            Button(
                                label = prevText,
                                onClick = {
                                    val prev = if (safeIndex == 0) items.lastIndex else safeIndex - 1
                                    onIndexChange?.invoke(prev)
                                },
                                variant = ButtonVariant.Secondary,
                                size = ControlSize.Sm,
                            )
                            Button(
                                label = nextText,
                                onClick = {
                                    val next = if (safeIndex == items.lastIndex) 0 else safeIndex + 1
                                    onIndexChange?.invoke(next)
                                },
                                variant = ButtonVariant.Secondary,
                                size = ControlSize.Sm,
                            )
                        }
                    }
                }
            }
        }
    }
}
