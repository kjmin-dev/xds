package acme.ui

import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import coil3.compose.AsyncImagePainter
import kotlin.math.abs
import kotlin.math.sign
import kotlinx.coroutines.launch

/** One media item displayed in a [Lightbox]. */
@Immutable
data class LightboxItem(
    val id: String,
    /** The URL of the picture. Without one, and until it has loaded, a picture mark holds its place. */
    val src: String? = null,
    val alt: String,
    val caption: String? = null,
)

/**
 * Fullscreen media viewer. The previous and next controls, the arrow keys and a swipe go through
 * the items and stop at the first and the last. The zoom control or a pinch enlarges the picture,
 * which then moves under the finger. Escape and Back ask to close it.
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
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val spring = motionSpec<Float>(Motion.springDefaultDamping, Motion.springDefaultStiffness)
    val close = { onOpenChange?.invoke(false) ?: Unit }

    ModalPanel(open && items.isNotEmpty(), onDismiss = close) { shown, focus ->
        // The app may take the items away as it closes.
        if (items.isEmpty()) return@ModalPanel
        val at = index.coerceIn(0, items.lastIndex)
        val item = items[at]
        val scope = rememberCoroutineScope()
        // Each item starts whole and in the middle.
        val view = remember(item.id) { LightboxView() }
        fun step(by: Int): Boolean {
            val next = at + by
            if (next !in items.indices) return false
            onIndexChange?.invoke(next)
            return true
        }

        Column(
            modifier = modifier
                .fillMaxSize()
                .graphicsLayer { alpha = shown() }
                .background(colors.backgroundBase)
                .semantics { desktopPaneTitle(item.alt) }
                .onKeyEvent { event ->
                    if (event.type != KeyEventType.KeyDown) return@onKeyEvent false
                    when (event.key) {
                        Key.DirectionRight -> step(if (rtl) -1 else 1)
                        Key.DirectionLeft -> step(if (rtl) 1 else -1)
                        else -> return@onKeyEvent false
                    }
                    true
                }
                .focusRequester(focus)
                .focusable()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s3),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("${at + 1} / ${items.size}", Modifier.weight(1f), Typography.label, TextTone.Secondary)
                Button(
                    label = labels.zoom,
                    onClick = { scope.launch { view.zoomTo(if (view.zoomed) 1f else 2f, spring) } },
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Sm,
                    selected = view.zoomed,
                )
                IconButton(
                    icon = IconName.X,
                    label = closeLabel ?: labels.close,
                    onClick = close,
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Sm,
                )
            }

            BoxWithConstraints(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .clipToBounds()
                    .lightboxGestures(view, item.id, rtl, spring, ::step),
                contentAlignment = Alignment.Center,
            ) {
                val room = IntSize(constraints.maxWidth, constraints.maxHeight)
                SideEffect { view.room = room }
                LightboxPicture(
                    item,
                    Modifier.fillMaxSize().graphicsLayer {
                        scaleX = view.zoom.value
                        scaleY = view.zoom.value
                        translationX = view.pan.x + view.swipe.value
                        translationY = view.pan.y
                    },
                )
            }

            if (item.caption != null) {
                Text(
                    item.caption,
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .semantics { liveRegion = LiveRegionMode.Polite },
                    style = Typography.body,
                    tone = TextTone.Primary,
                )
            }
            if (items.size > 1) {
                Row(
                    modifier = Modifier.align(Alignment.CenterHorizontally),
                    horizontalArrangement = Arrangement.spacedBy(Space.s3),
                ) {
                    IconButton(
                        icon = if (rtl) IconName.ChevronRight else IconName.ChevronLeft,
                        label = previousLabel ?: labels.previousSlide,
                        onClick = { step(-1) },
                        variant = ButtonVariant.Secondary,
                        enabled = at > 0,
                    )
                    IconButton(
                        icon = if (rtl) IconName.ChevronLeft else IconName.ChevronRight,
                        label = nextLabel ?: labels.nextSlide,
                        onClick = { step(1) },
                        variant = ButtonVariant.Secondary,
                        enabled = at < items.lastIndex,
                    )
                }
            }
        }
    }
}

// How far a picture can be enlarged.
private const val MostZoom = 4f

// How fast (in dp per second) a finger leaves to have meant the next picture.
private val LightboxFlick = 365.dp

/** How one picture of a [Lightbox] is looked at. */
private class LightboxView {
    val zoom = Animatable(1f)
    val swipe = Animatable(0f)
    var pan by mutableStateOf(Offset.Zero)
        private set
    var room = IntSize.Zero

    val zoomed: Boolean get() = zoom.targetValue > 1f

    /** Moves the enlarged picture, whose edges do not come inside those of the viewer. */
    fun panBy(by: Offset) {
        val x = room.width * (zoom.value - 1) / 2
        val y = room.height * (zoom.value - 1) / 2
        pan = Offset((pan.x + by.x).coerceIn(-x, x), (pan.y + by.y).coerceIn(-y, y))
    }

    suspend fun zoomTo(next: Float, spec: AnimationSpec<Float>?) {
        val wanted = next.coerceIn(1f, MostZoom)
        if (spec == null) zoom.snapTo(wanted) else zoom.animateTo(wanted, spec) { panBy(Offset.Zero) }
        panBy(Offset.Zero)
    }
}

@Composable
private fun Modifier.lightboxGestures(
    view: LightboxView,
    id: String,
    rtl: Boolean,
    spring: AnimationSpec<Float>,
    step: (Int) -> Boolean,
): Modifier {
    val scope = rememberCoroutineScope()
    val flick = with(LocalDensity.current) { LightboxFlick.toPx() }
    val transform = rememberTransformableState { _, zoom, pan, _ ->
        scope.launch { view.zoomTo(view.zoom.value * zoom, null) }
        view.panBy(pan)
    }
    return this
        .transformable(transform, canPan = { view.zoomed })
        .draggable(
            orientation = Orientation.Horizontal,
            enabled = !view.zoomed,
            state = rememberDraggableState { delta -> scope.launch { view.swipe.snapTo(view.swipe.value + delta) } },
            onDragStopped = { velocity ->
                val at = view.swipe.value
                val far = abs(at) > view.room.width / 4f
                val flicked = abs(velocity) > flick && velocity.sign == at.sign
                // The picture that comes next is on the side the finger comes from.
                if (far || flicked) step(if ((at < 0) != rtl) 1 else -1)
                // Back in the middle: this one if there is no next.
                scope.launch { view.swipe.animateTo(0f, spring) }
            },
        )
}

@Composable
private fun LightboxPicture(item: LightboxItem, modifier: Modifier) {
    var loaded by remember(item.src) { mutableStateOf(false) }
    Box(
        modifier.semantics {
            contentDescription = item.alt
            role = Role.Image
        },
        contentAlignment = Alignment.Center,
    ) {
        if (!loaded) Icon(IconName.Image, size = IconSize.Xl, color = LocalColors.current.textSecondary)
        if (!item.src.isNullOrBlank()) {
            AsyncImage(
                model = item.src,
                contentDescription = null,
                modifier = Modifier.matchParentSize(),
                contentScale = ContentScale.Fit,
                onState = { loaded = it is AsyncImagePainter.State.Success },
            )
        }
    }
}
