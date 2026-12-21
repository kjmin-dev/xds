// The names the components give their own parts, in the app's language: a banner's dismiss
// button, a top bar's back button, a calendar's month buttons. The web libraries', React
// Native's, Flutter's and GPUI's `Labels` take the same keys, with the same English defaults.

package acme.ui

import acme.tokens.LabelLocale
import acme.tokens.LabelPreset
import acme.tokens.LocaleDirection
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection

/**
 * The labels the components inside [Labels] give their own parts, by key. A label left null
 * keeps the one of the [Labels] around this one, or else the English one.
 */
@Immutable
class ComponentLabels(
    // keep-sorted start
    val back: String? = null,
    val breadcrumb: String? = null,
    val browseFiles: String? = null,
    val cancel: String? = null,
    val clear: String? = null,
    val close: String? = null,
    val collapse: String? = null,
    val collapseRow: String? = null,
    val colorArea: String? = null,
    val columns: String? = null,
    val confirm: String? = null,
    val copied: String? = null,
    val copy: String? = null,
    val decrement: String? = null,
    val dismiss: String? = null,
    val done: String? = null,
    val dropFiles: String? = null,
    val editCell: String? = null,
    val end: String? = null,
    val expand: String? = null,
    val expandRow: String? = null,
    val filterColumn: String? = null,
    val hexColor: String? = null,
    val hue: String? = null,
    val increment: String? = null,
    val moreActions: String? = null,
    val nextMonth: String? = null,
    val nextPage: String? = null,
    val nextSlide: String? = null,
    val noMatches: String? = null,
    val pagination: String? = null,
    val pinDigit: String? = null,
    val previousMonth: String? = null,
    val previousPage: String? = null,
    val previousSlide: String? = null,
    val removeItem: String? = null,
    val resizeColumn: String? = null,
    val resizePane: String? = null,
    val selectAll: String? = null,
    val selectRow: String? = null,
    val sortedAscending: String? = null,
    val sortedDescending: String? = null,
    val start: String? = null,
    val stepCompleted: String? = null,
    // keep-sorted end
) {
    companion object {
        /** Builds [ComponentLabels] from a generated [LabelPreset]. */
        fun fromPreset(preset: LabelPreset) = ComponentLabels(
            // keep-sorted start
            back = preset.back,
            breadcrumb = preset.breadcrumb,
            browseFiles = preset.browseFiles,
            cancel = preset.cancel,
            clear = preset.clear,
            close = preset.close,
            collapse = preset.collapse,
            collapseRow = preset.collapseRow,
            colorArea = preset.colorArea,
            columns = preset.columns,
            confirm = preset.confirm,
            copied = preset.copied,
            copy = preset.copy,
            decrement = preset.decrement,
            dismiss = preset.dismiss,
            done = preset.done,
            dropFiles = preset.dropFiles,
            editCell = preset.editCell,
            end = preset.end,
            expand = preset.expand,
            expandRow = preset.expandRow,
            filterColumn = preset.filterColumn,
            hexColor = preset.hexColor,
            hue = preset.hue,
            increment = preset.increment,
            moreActions = preset.moreActions,
            nextMonth = preset.nextMonth,
            nextPage = preset.nextPage,
            nextSlide = preset.nextSlide,
            noMatches = preset.noMatches,
            pagination = preset.pagination,
            pinDigit = preset.pinDigit,
            previousMonth = preset.previousMonth,
            previousPage = preset.previousPage,
            previousSlide = preset.previousSlide,
            removeItem = preset.removeItem,
            resizeColumn = preset.resizeColumn,
            resizePane = preset.resizePane,
            selectAll = preset.selectAll,
            selectRow = preset.selectRow,
            sortedAscending = preset.sortedAscending,
            sortedDescending = preset.sortedDescending,
            start = preset.start,
            stepCompleted = preset.stepCompleted,
            // keep-sorted end
        )

        /** Returns the built-in component labels for [locale]. */
        fun forLocale(locale: LabelLocale): ComponentLabels = fromPreset(locale.preset)

        /** Resolves a BCP-47 locale tag (such as `"ko-KR"` or `"zh-CN"`) to built-in labels. */
        fun forLocale(tag: String): ComponentLabels = forLocale(LabelLocale.fromTag(tag))
    }
}

/**
 * The labels in effect, every one of them given. `labels` in design/components.json lists the
 * same keys and the English ones; `LabelsContractTest` holds [English] to it.
 */
@Immutable
internal class ResolvedLabels(
    // keep-sorted start
    val back: String,
    val breadcrumb: String,
    val browseFiles: String,
    val cancel: String,
    val clear: String,
    val close: String,
    val collapse: String,
    val collapseRow: String,
    val colorArea: String,
    val columns: String,
    val confirm: String,
    val copied: String,
    val copy: String,
    val decrement: String,
    val dismiss: String,
    val done: String,
    val dropFiles: String,
    val editCell: String,
    val end: String,
    val expand: String,
    val expandRow: String,
    val filterColumn: String,
    val hexColor: String,
    val hue: String,
    val increment: String,
    val moreActions: String,
    val nextMonth: String,
    val nextPage: String,
    val nextSlide: String,
    val noMatches: String,
    val pagination: String,
    val pinDigit: String,
    val previousMonth: String,
    val previousPage: String,
    val previousSlide: String,
    val removeItem: String,
    val resizeColumn: String,
    val resizePane: String,
    val selectAll: String,
    val selectRow: String,
    val sortedAscending: String,
    val sortedDescending: String,
    val start: String,
    val stepCompleted: String,
    // keep-sorted end
) {
    /** These labels with every one [inner] gives in place of this one's. */
    fun with(inner: ComponentLabels) = ResolvedLabels(
        // keep-sorted start
        back = inner.back ?: back,
        breadcrumb = inner.breadcrumb ?: breadcrumb,
        browseFiles = inner.browseFiles ?: browseFiles,
        cancel = inner.cancel ?: cancel,
        clear = inner.clear ?: clear,
        close = inner.close ?: close,
        collapse = inner.collapse ?: collapse,
        collapseRow = inner.collapseRow ?: collapseRow,
        colorArea = inner.colorArea ?: colorArea,
        columns = inner.columns ?: columns,
        confirm = inner.confirm ?: confirm,
        copied = inner.copied ?: copied,
        copy = inner.copy ?: copy,
        decrement = inner.decrement ?: decrement,
        dismiss = inner.dismiss ?: dismiss,
        done = inner.done ?: done,
        dropFiles = inner.dropFiles ?: dropFiles,
        editCell = inner.editCell ?: editCell,
        end = inner.end ?: end,
        expand = inner.expand ?: expand,
        expandRow = inner.expandRow ?: expandRow,
        filterColumn = inner.filterColumn ?: filterColumn,
        hexColor = inner.hexColor ?: hexColor,
        hue = inner.hue ?: hue,
        increment = inner.increment ?: increment,
        moreActions = inner.moreActions ?: moreActions,
        nextMonth = inner.nextMonth ?: nextMonth,
        nextPage = inner.nextPage ?: nextPage,
        nextSlide = inner.nextSlide ?: nextSlide,
        noMatches = inner.noMatches ?: noMatches,
        pagination = inner.pagination ?: pagination,
        pinDigit = inner.pinDigit ?: pinDigit,
        previousMonth = inner.previousMonth ?: previousMonth,
        previousPage = inner.previousPage ?: previousPage,
        previousSlide = inner.previousSlide ?: previousSlide,
        removeItem = inner.removeItem ?: removeItem,
        resizeColumn = inner.resizeColumn ?: resizeColumn,
        resizePane = inner.resizePane ?: resizePane,
        selectAll = inner.selectAll ?: selectAll,
        selectRow = inner.selectRow ?: selectRow,
        sortedAscending = inner.sortedAscending ?: sortedAscending,
        sortedDescending = inner.sortedDescending ?: sortedDescending,
        start = inner.start ?: start,
        stepCompleted = inner.stepCompleted ?: stepCompleted,
        // keep-sorted end
    )

    companion object {
        internal fun fromPreset(preset: LabelPreset) = ResolvedLabels(
            // keep-sorted start
            back = preset.back,
            breadcrumb = preset.breadcrumb,
            browseFiles = preset.browseFiles,
            cancel = preset.cancel,
            clear = preset.clear,
            close = preset.close,
            collapse = preset.collapse,
            collapseRow = preset.collapseRow,
            colorArea = preset.colorArea,
            columns = preset.columns,
            confirm = preset.confirm,
            copied = preset.copied,
            copy = preset.copy,
            decrement = preset.decrement,
            dismiss = preset.dismiss,
            done = preset.done,
            dropFiles = preset.dropFiles,
            editCell = preset.editCell,
            end = preset.end,
            expand = preset.expand,
            expandRow = preset.expandRow,
            filterColumn = preset.filterColumn,
            hexColor = preset.hexColor,
            hue = preset.hue,
            increment = preset.increment,
            moreActions = preset.moreActions,
            nextMonth = preset.nextMonth,
            nextPage = preset.nextPage,
            nextSlide = preset.nextSlide,
            noMatches = preset.noMatches,
            pagination = preset.pagination,
            pinDigit = preset.pinDigit,
            previousMonth = preset.previousMonth,
            previousPage = preset.previousPage,
            previousSlide = preset.previousSlide,
            removeItem = preset.removeItem,
            resizeColumn = preset.resizeColumn,
            resizePane = preset.resizePane,
            selectAll = preset.selectAll,
            selectRow = preset.selectRow,
            sortedAscending = preset.sortedAscending,
            sortedDescending = preset.sortedDescending,
            start = preset.start,
            stepCompleted = preset.stepCompleted,
            // keep-sorted end
        )

        val English = ResolvedLabels(
            // keep-sorted start
            back = "Back",
            breadcrumb = "Breadcrumb",
            browseFiles = "Choose files",
            cancel = "Cancel",
            clear = "Clear",
            close = "Close",
            collapse = "Collapse",
            collapseRow = "Collapse row",
            colorArea = "Color area",
            columns = "Columns",
            confirm = "Confirm",
            copied = "Copied",
            copy = "Copy",
            decrement = "Decrease",
            dismiss = "Dismiss",
            done = "Done",
            dropFiles = "Drop files here",
            editCell = "Edit cell",
            end = "End",
            expand = "Expand",
            expandRow = "Expand row",
            filterColumn = "Filter column",
            hexColor = "Hex color",
            hue = "Hue",
            increment = "Increase",
            moreActions = "More actions",
            nextMonth = "Next month",
            nextPage = "Next page",
            nextSlide = "Next slide",
            noMatches = "No matches",
            pagination = "Pagination",
            pinDigit = "Digit {index} of {length}",
            previousMonth = "Previous month",
            previousPage = "Previous page",
            previousSlide = "Previous slide",
            removeItem = "Remove {name}",
            resizeColumn = "Resize column",
            resizePane = "Resize pane",
            selectAll = "Select all",
            selectRow = "Select row",
            sortedAscending = "Sorted ascending",
            sortedDescending = "Sorted descending",
            start = "Start",
            stepCompleted = "Completed",
            // keep-sorted end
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

/**
 * Gives the components inside it the built-in labels for [locale], with any fields in [value]
 * overriding the preset. When [applyDirection] is true, also provides [LocalLayoutDirection]
 * matching [locale]'s writing direction (`Rtl` for Arabic, `Ltr` otherwise).
 */
@Composable
fun Labels(
    locale: LabelLocale,
    value: ComponentLabels = ComponentLabels(),
    applyDirection: Boolean = false,
    content: @Composable () -> Unit,
) {
    val merged = remember(locale, value) { ResolvedLabels.fromPreset(locale.preset).with(value) }
    if (applyDirection) {
        val dir = if (locale.direction == LocaleDirection.Rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
        CompositionLocalProvider(
            LocalLabels provides merged,
            LocalLayoutDirection provides dir,
            content = content,
        )
    } else {
        CompositionLocalProvider(LocalLabels provides merged, content = content)
    }
}

/**
 * Gives the components inside it the built-in labels for a BCP-47 [locale] tag (such as
 * `"ko-KR"` or `"ar-SA"`), with any fields in [value] overriding the preset.
 */
@Composable
fun Labels(
    locale: String,
    value: ComponentLabels = ComponentLabels(),
    applyDirection: Boolean = false,
    content: @Composable () -> Unit,
) {
    Labels(
        locale = LabelLocale.fromTag(locale),
        value = value,
        applyDirection = applyDirection,
        content = content,
    )
}

/** Substitutes `{name}` in a `removeItem` label template with the item's label. */
internal fun formatRemoveItemLabel(template: String, name: String): String =
    template.replace("{name}", name)
