package acme.ui

import acme.tokens.Motion
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type

/**
 * What an [AppShell]'s drawer, a [Lightbox] and a [Tour] share: a [WindowLayer] that comes in and
 * goes with the motion tokens and keeps the focus while it is open.
 *
 * @param duration How long it takes to come in and to go, in milliseconds.
 * @param content Given how far the panel has come in, from 0 to 1, to read while drawing, and the
 *   requester to put on the part that takes the focus: as the panel opens, and again whenever the
 *   control that had it goes away or turns itself off.
 */
@Composable
internal fun ModalPanel(
    open: Boolean,
    onDismiss: () -> Unit,
    duration: Int = Motion.durationNormal,
    content: @Composable (shown: () -> Float, focus: FocusRequester) -> Unit,
) {
    val shown = remember { Animatable(0f) }
    val time = if (LocalReducedMotion.current) 0 else duration
    val motion = Motion
    // The layer outlives `open` by the time the panel takes to go.
    var present by remember { mutableStateOf(false) }
    LaunchedEffect(open) {
        if (open) {
            present = true
            shown.animateTo(1f, tween(time, easing = motion.easingEnter))
        } else if (present) {
            shown.animateTo(0f, tween(time, easing = motion.easingExit))
            present = false
        }
    }
    if (!present) return

    val requestDismiss by rememberUpdatedState(onDismiss)
    WindowLayer(onDismiss = { requestDismiss() }) {
        val focus = remember { FocusRequester() }
        var holdsFocus by remember { mutableStateOf(false) }
        Box(
            Modifier
                .fillMaxSize()
                .onFocusChanged { holdsFocus = it.hasFocus }
                .onKeyEvent { event ->
                    val dismisses = open && event.type == KeyEventType.KeyDown && event.key == Key.Escape
                    if (dismisses) requestDismiss()
                    dismisses
                },
        ) {
            content({ shown.value }, focus)
        }
        LaunchedEffect(open, holdsFocus) {
            withFrameNanos {}
            if (open && !holdsFocus) focus.requestFocus()
        }
    }
}
