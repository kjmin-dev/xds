// The names the components give their own parts, in the app's language: a banner's dismiss
// button, a top bar's back button, a calendar's month buttons. The web libraries', React
// Native's, Flutter's and GPUI's `Labels` take the same keys, with the same English defaults.

package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf

/**
 * The labels the components inside [Labels] give their own parts, by key. A label left null
 * keeps the one of the [Labels] around this one, or else the English one.
 */
@Immutable
class ComponentLabels(
    val close: String? = null,
    val back: String? = null,
    val dismiss: String? = null,
    val clear: String? = null,
    val previousMonth: String? = null,
    val nextMonth: String? = null,
    val start: String? = null,
    val end: String? = null,
    val done: String? = null,
    val breadcrumb: String? = null,
    val pagination: String? = null,
    val previousPage: String? = null,
    val nextPage: String? = null,
    val noMatches: String? = null,
    val sortedAscending: String? = null,
    val sortedDescending: String? = null,
)

/**
 * The labels in effect, every one of them given. `labels` in design/components.json lists the
 * same keys and the English ones; `LabelsContractTest` holds [English] to it.
 */
@Immutable
internal class ResolvedLabels(
    val close: String,
    val back: String,
    val dismiss: String,
    val clear: String,
    val previousMonth: String,
    val nextMonth: String,
    val start: String,
    val end: String,
    val done: String,
    val breadcrumb: String,
    val pagination: String,
    val previousPage: String,
    val nextPage: String,
    val noMatches: String,
    val sortedAscending: String,
    val sortedDescending: String,
) {
    /** These labels with every one [inner] gives in place of this one's. */
    fun with(inner: ComponentLabels) = ResolvedLabels(
        close = inner.close ?: close,
        back = inner.back ?: back,
        dismiss = inner.dismiss ?: dismiss,
        clear = inner.clear ?: clear,
        previousMonth = inner.previousMonth ?: previousMonth,
        nextMonth = inner.nextMonth ?: nextMonth,
        start = inner.start ?: start,
        end = inner.end ?: end,
        done = inner.done ?: done,
        breadcrumb = inner.breadcrumb ?: breadcrumb,
        pagination = inner.pagination ?: pagination,
        previousPage = inner.previousPage ?: previousPage,
        nextPage = inner.nextPage ?: nextPage,
        noMatches = inner.noMatches ?: noMatches,
        sortedAscending = inner.sortedAscending ?: sortedAscending,
        sortedDescending = inner.sortedDescending ?: sortedDescending,
    )

    companion object {
        val English = ResolvedLabels(
            close = "Close",
            back = "Back",
            dismiss = "Dismiss",
            clear = "Clear",
            previousMonth = "Previous month",
            nextMonth = "Next month",
            start = "Start",
            end = "End",
            done = "Done",
            breadcrumb = "Breadcrumb",
            pagination = "Pagination",
            previousPage = "Previous page",
            nextPage = "Next page",
            noMatches = "No matches",
            sortedAscending = "Sorted ascending",
            sortedDescending = "Sorted descending",
        )
    }
}

/** The labels in effect. The components read it in their parameters' default values. */
internal val LocalLabels = staticCompositionLocalOf { ResolvedLabels.English }

/**
 * Gives the components inside it the names of their own parts:
 * `Labels(ComponentLabels(close = "닫기", back = "뒤로")) { ... }`. A label passed to a component
 * wins. One inside another replaces only the labels it names.
 */
@Composable
fun Labels(value: ComponentLabels, content: @Composable () -> Unit) {
    val outer = LocalLabels.current
    val merged = remember(outer, value) { outer.with(value) }
    CompositionLocalProvider(LocalLabels provides merged, content = content)
}
