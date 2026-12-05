package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics

/** A page, by its number from 1, or a gap that stands for the pages left out. */
internal sealed interface PaginationEntry {
    data class Page(val number: Int) : PaginationEntry
    data object Gap : PaginationEntry
}

/**
 * The pages a [Pagination] shows between its steps: the first, the last, and the one shown, with
 * a gap for each run of pages left out. Never more than five, so the row keeps its width from page
 * to page and fits a phone held upright with the steps beside it. Near either end the three pages
 * there are shown, so a gap never stands for a single page beside the one shown. The same as the
 * web's (`paginationEntries`).
 */
internal fun paginationEntries(value: Int, count: Int): List<PaginationEntry> {
    val last = maxOf(0, count)
    if (last <= 5) return (1..last).map { PaginationEntry.Page(it) }
    val page = clampPage(value, last)
    val pages = when {
        page <= 3 -> listOf(1, 2, 3, null, last)
        page >= last - 2 -> listOf(1, null, last - 2, last - 1, last)
        else -> listOf(1, null, page, null, last)
    }
    return pages.map { if (it == null) PaginationEntry.Gap else PaginationEntry.Page(it) }
}

/** The page shown, kept between the first and the last: an app may give one past the end. */
internal fun clampPage(value: Int, count: Int): Int = value.coerceIn(1, maxOf(1, count))

/**
 * Moves through a list split into pages: a step back, the first and the last pages, the page shown
 * with an ellipsis for those left out, and a step on. The page shown is outlined as well as
 * tinted, so it does not depend on color, and is reported as selected. A step with no page to go
 * to is reported unavailable and ignores presses, but keeps the focus, so the keyboard is not
 * thrown out of the row at either end.
 *
 * @param count How many pages there are.
 * @param value The page shown, from 1.
 * @param onValueChange Called with the page to show.
 * @param label Names the pagination for accessibility services: `pagination` from the closest
 *   [Labels] unless it is given.
 * @param previousLabel Names the step back: `previousPage` from the closest [Labels].
 * @param nextLabel Names the step on: `nextPage` from the closest [Labels].
 */
@Composable
fun Pagination(
    count: Int,
    value: Int,
    onValueChange: (Int) -> Unit,
    modifier: Modifier = Modifier,
    label: String = LocalLabels.current.pagination,
    previousLabel: String = LocalLabels.current.previousPage,
    nextLabel: String = LocalLabels.current.nextPage,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val page = clampPage(value, count)
    val last = maxOf(1, count)
    Row(
        modifier = modifier.semantics {
            contentDescription = label
            isTraversalGroup = true
        },
        horizontalArrangement = Arrangement.spacedBy(Space.s1),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PaginationCell(
            name = previousLabel,
            target = if (page > 1) page - 1 else null,
            current = false,
            onValueChange = onValueChange,
        ) { color -> Icon(IconName.ChevronLeft, size = IconSize.Sm, color = color, directional = true) }
        for (entry in paginationEntries(page, count)) {
            when (entry) {
                PaginationEntry.Gap -> Box(
                    Modifier
                        .defaultMinSize(minWidth = sizes.controlSm)
                        .height(sizes.controlSm)
                        .clearAndSetSemantics {},
                    contentAlignment = Alignment.Center,
                ) {
                    BasicText("…", style = Typography.label.resolved(colors.paginationGap))
                }
                is PaginationEntry.Page -> {
                    val current = entry.number == page
                    PaginationCell(
                        name = entry.number.toString(),
                        target = if (current) null else entry.number,
                        current = current,
                        onValueChange = onValueChange,
                    ) { color ->
                        BasicText(
                            entry.number.toString(),
                            // Every number as wide as the others, so the row does not shift.
                            style = Typography.label.copy(fontFeatureSettings = "tnum").resolved(color),
                        )
                    }
                }
            }
        }
        PaginationCell(
            name = nextLabel,
            target = if (page < last) page + 1 else null,
            current = false,
            onValueChange = onValueChange,
        ) { color -> Icon(IconName.ChevronRight, size = IconSize.Sm, color = color, directional = true) }
    }
}

/**
 * A page or a step: a button at least as wide as it is tall. [target] is the page it shows, and
 * `null` for one that goes nowhere: the page shown, or a step at either end.
 */
@Composable
private fun PaginationCell(
    name: String,
    target: Int?,
    current: Boolean,
    onValueChange: (Int) -> Unit,
    content: @Composable (Color) -> Unit,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val shape = RoundedCornerShape(Radius.md)
    val step = !current && target == null
    val fill = when {
        current -> colors.paginationBackgroundCurrent
        step -> Color.Transparent
        pressed -> colors.paginationBackgroundPressed
        hovered -> colors.paginationBackgroundHover
        else -> Color.Transparent
    }
    val text = when {
        current -> colors.paginationTextCurrent
        step -> colors.paginationTextDisabled
        else -> colors.paginationText
    }
    Box(
        modifier = Modifier
            .defaultMinSize(minWidth = sizes.controlSm)
            .height(sizes.controlSm)
            .focusRing(shape)
            // Present on every cell, and transparent until it is the page shown, so the outline
            // never changes its size.
            .border(Border.widthThin, if (current) colors.paginationBorderCurrent else Color.Transparent, shape)
            .background(fill, shape)
            // Always enabled, so a step that goes nowhere keeps the focus; it only does nothing.
            .clickable(interactionSource = interactions, indication = null, role = Role.Button) {
                if (target != null) onValueChange(target)
            }
            // Clear child BasicText so page numbers are not announced twice (as both label and text).
            .clearAndSetSemantics {
                contentDescription = name
                if (current) selected = true
                if (step) disabled()
            }
            .padding(horizontal = Space.s2),
        contentAlignment = Alignment.Center,
    ) {
        content(text)
    }
}
