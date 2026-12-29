package acme.ui

import acme.tokens.Motion
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import kotlinx.coroutines.delay

/**
 * A toast in a [ToastQueue]: what a [Toast] shows, with the id the queue reports it by.
 *
 * @param id Names the toast to the app, in the queue's `onClose`.
 * @param duration How long it stays once it shows, in milliseconds: `motion.duration.toast` of
 *   the theme in effect when none is given. 0 keeps it until the app takes it out.
 * @param tone What it reports, as [Toast]'s `tone`.
 */
@Immutable
class QueuedToast(
    val id: Any,
    val message: String,
    val action: ToastAction? = null,
    val duration: Int? = null,
    val tone: ToastTone = ToastTone.Neutral,
)

/**
 * How many toasts wait behind the one shown. A toast says what just happened, and one that has
 * waited behind three others, for several seconds each, no longer does: [queueToast] lets the
 * oldest that waits make way for a new one.
 */
const val TOAST_QUEUE_WAITING = 3

/**
 * `toasts` with `toast` added at the end. The one shown, the first, stays; one that says what the
 * last to wait says takes that one's place, so a save repeated five times leaves one "Saved"
 * waiting, not five; and no more than [TOAST_QUEUE_WAITING] wait, the oldest making way. The
 * same as the web's.
 */
fun queueToast(toasts: List<QueuedToast>, toast: QueuedToast): List<QueuedToast> {
    val shown = toasts.firstOrNull() ?: return listOf(toast)
    val waiting = toasts.drop(1)
    val next = if (waiting.lastOrNull()?.message == toast.message) waiting.dropLast(1) + toast else waiting + toast
    return listOf(shown) + next.takeLast(TOAST_QUEUE_WAITING)
}

/** What a queue does next: keep the toast on screen, close it, wait to show the next, or nothing. */
internal enum class ToastQueueStep { Keep, Close, Wait, Idle }

/**
 * What a queue does next, given its toasts and the id of the one on screen. A queue shows the
 * first toast; when the app takes that one out it closes, and the next comes
 * `motion.duration.normal` later, not at once: the time a toast takes to slide away, so the two
 * are never on screen together or read as one, a screen reader reads the next out as a message
 * of its own, and the next one's time starts afresh.
 */
internal fun toastQueueStep(toasts: List<QueuedToast>, visible: Any?): ToastQueueStep {
    val first = toasts.firstOrNull()
    return when {
        visible != null -> if (first?.id == visible) ToastQueueStep.Keep else ToastQueueStep.Close
        first == null -> ToastQueueStep.Idle
        else -> ToastQueueStep.Wait
    }
}

/**
 * Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for
 * its own `duration` or until its action is chosen, and then the next, `motion.duration.normal`
 * after the one before has gone. Add a toast with [queueToast], which keeps at most three
 * waiting, and take one out in `onClose`. Put it where a single [Toast] would go.
 *
 * @param onClose Called with a toast's id when its time is up or its action was chosen. Take it
 *   out of `toasts` in it.
 * @param modifier Put on the surface of the toast shown, as [Toast] takes it.
 */
@Composable
fun ToastQueue(
    toasts: List<QueuedToast>,
    onClose: (id: Any) -> Unit,
    modifier: Modifier = Modifier,
) {
    var visible by remember { mutableStateOf<Any?>(null) }
    // The toast drawn, kept while it slides away after it has left the queue, so that it does
    // not go blank on its way out.
    var drawn by remember { mutableStateOf<QueuedToast?>(null) }
    val step = toastQueueStep(toasts, visible)
    val first = toasts.firstOrNull()
    val gap = Motion.durationNormal
    LaunchedEffect(step, first?.id) {
        when (step) {
            ToastQueueStep.Close -> visible = null
            ToastQueueStep.Wait -> if (first != null) {
                delay(gap.toLong())
                drawn = first
                visible = first.id
            }
            else -> {}
        }
    }
    val open = step == ToastQueueStep.Keep
    // While it is shown, the app's latest copy of it, should the app change its message.
    val toast = if (open) first else drawn
    Toast(
        open = open,
        onClose = { if (open && first != null) onClose(first.id) },
        message = toast?.message.orEmpty(),
        modifier = modifier,
        action = toast?.action,
        duration = toast?.duration ?: Motion.durationToast,
        tone = toast?.tone ?: ToastTone.Neutral,
    )
}
