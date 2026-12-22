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
    val approve: String? = null,
    val attach: String? = null,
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
    val complete: String? = null,
    val confirm: String? = null,
    val copied: String? = null,
    val copy: String? = null,
    val decrement: String? = null,
    val dismiss: String? = null,
    val done: String? = null,
    val dropFiles: String? = null,
    val edit: String? = null,
    val editCell: String? = null,
    val end: String? = null,
    val expand: String? = null,
    val expandRow: String? = null,
    val filterColumn: String? = null,
    val finish: String? = null,
    val helpful: String? = null,
    val hexColor: String? = null,
    val hue: String? = null,
    val increment: String? = null,
    val jumpToLatest: String? = null,
    val moreActions: String? = null,
    val moveDown: String? = null,
    val moveUp: String? = null,
    val nextBranch: String? = null,
    val nextMonth: String? = null,
    val nextPage: String? = null,
    val nextSlide: String? = null,
    val noMatches: String? = null,
    val notHelpful: String? = null,
    val pagination: String? = null,
    val pinDigit: String? = null,
    val previousBranch: String? = null,
    val previousMonth: String? = null,
    val previousPage: String? = null,
    val previousSlide: String? = null,
    val reasoning: String? = null,
    val refresh: String? = null,
    val regenerate: String? = null,
    val reject: String? = null,
    val removeItem: String? = null,
    val resizeColumn: String? = null,
    val resizePane: String? = null,
    val selectAll: String? = null,
    val selectRow: String? = null,
    val send: String? = null,
    val showLess: String? = null,
    val showMore: String? = null,
    val skip: String? = null,
    val sortedAscending: String? = null,
    val sortedDescending: String? = null,
    val sources: String? = null,
    val start: String? = null,
    val stepCompleted: String? = null,
    val stop: String? = null,
    val zoom: String? = null,
    // keep-sorted end
) {
    companion object {
        /** Builds [ComponentLabels] from a generated [LabelPreset]. */
        fun fromPreset(preset: LabelPreset) = ComponentLabels(
            // keep-sorted start
            approve = preset.approve,
            attach = preset.attach,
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
            complete = preset.complete,
            confirm = preset.confirm,
            copied = preset.copied,
            copy = preset.copy,
            decrement = preset.decrement,
            dismiss = preset.dismiss,
            done = preset.done,
            dropFiles = preset.dropFiles,
            edit = preset.edit,
            editCell = preset.editCell,
            end = preset.end,
            expand = preset.expand,
            expandRow = preset.expandRow,
            filterColumn = preset.filterColumn,
            finish = preset.finish,
            helpful = preset.helpful,
            hexColor = preset.hexColor,
            hue = preset.hue,
            increment = preset.increment,
            jumpToLatest = preset.jumpToLatest,
            moreActions = preset.moreActions,
            moveDown = preset.moveDown,
            moveUp = preset.moveUp,
            nextBranch = preset.nextBranch,
            nextMonth = preset.nextMonth,
            nextPage = preset.nextPage,
            nextSlide = preset.nextSlide,
            noMatches = preset.noMatches,
            notHelpful = preset.notHelpful,
            pagination = preset.pagination,
            pinDigit = preset.pinDigit,
            previousBranch = preset.previousBranch,
            previousMonth = preset.previousMonth,
            previousPage = preset.previousPage,
            previousSlide = preset.previousSlide,
            reasoning = preset.reasoning,
            refresh = preset.refresh,
            regenerate = preset.regenerate,
            reject = preset.reject,
            removeItem = preset.removeItem,
            resizeColumn = preset.resizeColumn,
            resizePane = preset.resizePane,
            selectAll = preset.selectAll,
            selectRow = preset.selectRow,
            send = preset.send,
            showLess = preset.showLess,
            showMore = preset.showMore,
            skip = preset.skip,
            sortedAscending = preset.sortedAscending,
            sortedDescending = preset.sortedDescending,
            sources = preset.sources,
            start = preset.start,
            stepCompleted = preset.stepCompleted,
            stop = preset.stop,
            zoom = preset.zoom,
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
    val approve: String,
    val attach: String,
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
    val complete: String,
    val confirm: String,
    val copied: String,
    val copy: String,
    val decrement: String,
    val dismiss: String,
    val done: String,
    val dropFiles: String,
    val edit: String,
    val editCell: String,
    val end: String,
    val expand: String,
    val expandRow: String,
    val filterColumn: String,
    val finish: String,
    val helpful: String,
    val hexColor: String,
    val hue: String,
    val increment: String,
    val jumpToLatest: String,
    val moreActions: String,
    val moveDown: String,
    val moveUp: String,
    val nextBranch: String,
    val nextMonth: String,
    val nextPage: String,
    val nextSlide: String,
    val noMatches: String,
    val notHelpful: String,
    val pagination: String,
    val pinDigit: String,
    val previousBranch: String,
    val previousMonth: String,
    val previousPage: String,
    val previousSlide: String,
    val reasoning: String,
    val refresh: String,
    val regenerate: String,
    val reject: String,
    val removeItem: String,
    val resizeColumn: String,
    val resizePane: String,
    val selectAll: String,
    val selectRow: String,
    val send: String,
    val showLess: String,
    val showMore: String,
    val skip: String,
    val sortedAscending: String,
    val sortedDescending: String,
    val sources: String,
    val start: String,
    val stepCompleted: String,
    val stop: String,
    val zoom: String,
    // keep-sorted end
) {
    /** These labels with every one [inner] gives in place of this one's. */
    fun with(inner: ComponentLabels) = ResolvedLabels(
        // keep-sorted start
        approve = inner.approve ?: approve,
        attach = inner.attach ?: attach,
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
        complete = inner.complete ?: complete,
        confirm = inner.confirm ?: confirm,
        copied = inner.copied ?: copied,
        copy = inner.copy ?: copy,
        decrement = inner.decrement ?: decrement,
        dismiss = inner.dismiss ?: dismiss,
        done = inner.done ?: done,
        dropFiles = inner.dropFiles ?: dropFiles,
        edit = inner.edit ?: edit,
        editCell = inner.editCell ?: editCell,
        end = inner.end ?: end,
        expand = inner.expand ?: expand,
        expandRow = inner.expandRow ?: expandRow,
        filterColumn = inner.filterColumn ?: filterColumn,
        finish = inner.finish ?: finish,
        helpful = inner.helpful ?: helpful,
        hexColor = inner.hexColor ?: hexColor,
        hue = inner.hue ?: hue,
        increment = inner.increment ?: increment,
        jumpToLatest = inner.jumpToLatest ?: jumpToLatest,
        moreActions = inner.moreActions ?: moreActions,
        moveDown = inner.moveDown ?: moveDown,
        moveUp = inner.moveUp ?: moveUp,
        nextBranch = inner.nextBranch ?: nextBranch,
        nextMonth = inner.nextMonth ?: nextMonth,
        nextPage = inner.nextPage ?: nextPage,
        nextSlide = inner.nextSlide ?: nextSlide,
        noMatches = inner.noMatches ?: noMatches,
        notHelpful = inner.notHelpful ?: notHelpful,
        pagination = inner.pagination ?: pagination,
        pinDigit = inner.pinDigit ?: pinDigit,
        previousBranch = inner.previousBranch ?: previousBranch,
        previousMonth = inner.previousMonth ?: previousMonth,
        previousPage = inner.previousPage ?: previousPage,
        previousSlide = inner.previousSlide ?: previousSlide,
        reasoning = inner.reasoning ?: reasoning,
        refresh = inner.refresh ?: refresh,
        regenerate = inner.regenerate ?: regenerate,
        reject = inner.reject ?: reject,
        removeItem = inner.removeItem ?: removeItem,
        resizeColumn = inner.resizeColumn ?: resizeColumn,
        resizePane = inner.resizePane ?: resizePane,
        selectAll = inner.selectAll ?: selectAll,
        selectRow = inner.selectRow ?: selectRow,
        send = inner.send ?: send,
        showLess = inner.showLess ?: showLess,
        showMore = inner.showMore ?: showMore,
        skip = inner.skip ?: skip,
        sortedAscending = inner.sortedAscending ?: sortedAscending,
        sortedDescending = inner.sortedDescending ?: sortedDescending,
        sources = inner.sources ?: sources,
        start = inner.start ?: start,
        stepCompleted = inner.stepCompleted ?: stepCompleted,
        stop = inner.stop ?: stop,
        zoom = inner.zoom ?: zoom,
        // keep-sorted end
    )

    companion object {
        internal fun fromPreset(preset: LabelPreset) = ResolvedLabels(
            // keep-sorted start
            approve = preset.approve,
            attach = preset.attach,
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
            complete = preset.complete,
            confirm = preset.confirm,
            copied = preset.copied,
            copy = preset.copy,
            decrement = preset.decrement,
            dismiss = preset.dismiss,
            done = preset.done,
            dropFiles = preset.dropFiles,
            edit = preset.edit,
            editCell = preset.editCell,
            end = preset.end,
            expand = preset.expand,
            expandRow = preset.expandRow,
            filterColumn = preset.filterColumn,
            finish = preset.finish,
            helpful = preset.helpful,
            hexColor = preset.hexColor,
            hue = preset.hue,
            increment = preset.increment,
            jumpToLatest = preset.jumpToLatest,
            moreActions = preset.moreActions,
            moveDown = preset.moveDown,
            moveUp = preset.moveUp,
            nextBranch = preset.nextBranch,
            nextMonth = preset.nextMonth,
            nextPage = preset.nextPage,
            nextSlide = preset.nextSlide,
            noMatches = preset.noMatches,
            notHelpful = preset.notHelpful,
            pagination = preset.pagination,
            pinDigit = preset.pinDigit,
            previousBranch = preset.previousBranch,
            previousMonth = preset.previousMonth,
            previousPage = preset.previousPage,
            previousSlide = preset.previousSlide,
            reasoning = preset.reasoning,
            refresh = preset.refresh,
            regenerate = preset.regenerate,
            reject = preset.reject,
            removeItem = preset.removeItem,
            resizeColumn = preset.resizeColumn,
            resizePane = preset.resizePane,
            selectAll = preset.selectAll,
            selectRow = preset.selectRow,
            send = preset.send,
            showLess = preset.showLess,
            showMore = preset.showMore,
            skip = preset.skip,
            sortedAscending = preset.sortedAscending,
            sortedDescending = preset.sortedDescending,
            sources = preset.sources,
            start = preset.start,
            stepCompleted = preset.stepCompleted,
            stop = preset.stop,
            zoom = preset.zoom,
            // keep-sorted end
        )

        val English = ResolvedLabels(
            // keep-sorted start
            approve = "Approve",
            attach = "Attach",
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
            complete = "Complete",
            confirm = "Confirm",
            copied = "Copied",
            copy = "Copy",
            decrement = "Decrease",
            dismiss = "Dismiss",
            done = "Done",
            dropFiles = "Drop files here",
            edit = "Edit",
            editCell = "Edit cell",
            end = "End",
            expand = "Expand",
            expandRow = "Expand row",
            filterColumn = "Filter column",
            finish = "Finish",
            helpful = "Helpful",
            hexColor = "Hex color",
            hue = "Hue",
            increment = "Increase",
            jumpToLatest = "Jump to latest",
            moreActions = "More actions",
            moveDown = "Move down",
            moveUp = "Move up",
            nextBranch = "Next branch",
            nextMonth = "Next month",
            nextPage = "Next page",
            nextSlide = "Next slide",
            noMatches = "No matches",
            notHelpful = "Not helpful",
            pagination = "Pagination",
            pinDigit = "Digit {index} of {length}",
            previousBranch = "Previous branch",
            previousMonth = "Previous month",
            previousPage = "Previous page",
            previousSlide = "Previous slide",
            reasoning = "Reasoning",
            refresh = "Refresh",
            regenerate = "Regenerate",
            reject = "Reject",
            removeItem = "Remove {name}",
            resizeColumn = "Resize column",
            resizePane = "Resize pane",
            selectAll = "Select all",
            selectRow = "Select row",
            send = "Send",
            showLess = "Show less",
            showMore = "Show more",
            skip = "Skip",
            sortedAscending = "Sorted ascending",
            sortedDescending = "Sorted descending",
            sources = "Sources",
            start = "Start",
            stepCompleted = "Completed",
            stop = "Stop",
            zoom = "Zoom",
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
