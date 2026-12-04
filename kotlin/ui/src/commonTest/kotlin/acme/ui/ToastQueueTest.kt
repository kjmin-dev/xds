package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals

class ToastQueueTest {
    private fun add(vararg messages: String): List<QueuedToast> =
        messages.fold(emptyList()) { queue, message -> queueToast(queue, QueuedToast("${queue.size}$message", message)) }

    @Test
    fun aToastJoinsTheEndBehindTheOneShown() {
        assertEquals(listOf("Archived", "Moved"), add("Archived", "Moved").map { it.message })
    }

    @Test
    fun theSameMessageAsTheLastToWaitTakesItsPlaceButNotTheOneShown() {
        val toasts = add("Saved", "Saved", "Saved", "Saved")
        assertEquals(listOf("Saved", "Saved"), toasts.map { it.message })
        assertEquals("2Saved", toasts[1].id)
    }

    @Test
    fun noMoreThanAFewWaitAndTheOldestMakesWay() {
        val toasts = add("One", "Two", "Three", "Four", "Five")
        assertEquals(1 + TOAST_QUEUE_WAITING, toasts.size)
        assertEquals(listOf("One", "Three", "Four", "Five"), toasts.map { it.message })
    }

    @Test
    fun aQueueClosesTheToastTheAppTookOutThenWaitsBeforeTheNext() {
        val toasts = add("Archived", "Moved")
        assertEquals(ToastQueueStep.Idle, toastQueueStep(emptyList(), null))
        assertEquals(ToastQueueStep.Wait, toastQueueStep(toasts, null))
        assertEquals(ToastQueueStep.Keep, toastQueueStep(toasts, toasts[0].id))
        assertEquals(ToastQueueStep.Close, toastQueueStep(toasts.drop(1), toasts[0].id))
        assertEquals(ToastQueueStep.Close, toastQueueStep(emptyList(), toasts[0].id))
    }
}
