package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Space
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.LayoutDirection
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

/**
 * Where a [Carousel]'s pager is asked to be: the page of the selected slide, how the pages are
 * numbered (a loop has a copy of the last slide before the first), how many slides there are,
 * and a count that every choice raises, so that one the parent does not take is undone.
 */
private data class Placement(val page: Int, val offset: Int, val size: Int, val revision: Int)

/** The placement the pager was last brought to, or was left to a finger on the way to. */
private class Shown(var placement: Placement)

@Immutable
class CarouselItem(val id: String, val label: String, val content: @Composable () -> Unit)

@Composable
fun Carousel(
    label: String,
    items: List<CarouselItem>,
    modifier: Modifier = Modifier,
    index: Int? = null,
    loop: Boolean = false,
    showControls: Boolean = true,
    showIndicators: Boolean = true,
    onIndexChange: (Int) -> Unit = {},
) {
    var own by remember { mutableIntStateOf(0) }
    val last = items.lastIndex.coerceAtLeast(0)
    val selected = (index ?: own).coerceIn(0, last)
    val circular = loop && items.size > 1
    val offset = if (circular) 1 else 0
    fun logical(page: Int) =
        if (circular) (page - 1 + items.size) % items.size else page.coerceIn(0, last)
    val pager = rememberPagerState(initialPage = selected + offset) { items.size + 2 * offset }
    val reduced = LocalReducedMotion.current
    var revision by remember { mutableIntStateOf(0) }
    val report by rememberUpdatedState(onIndexChange)
    fun choose(next: Int) {
        if (items.isEmpty() || next == selected) return
        if (index == null) own = next
        report(next)
        revision++
    }
    val wanted = Placement(selected + offset, offset, items.size, revision)
    val latest by rememberUpdatedState(wanted)
    val shown = remember { Shown(wanted) }
    val settled by rememberUpdatedState<(Int) -> Unit> { page -> choose(logical(page)) }
    // Started once: started again, it would be handed the page the pager already rests on as if
    // someone had just brought it there.
    LaunchedEffect(pager) {
        snapshotFlow { pager.settledPage }
            .collect { page ->
                // Only where the pager comes to rest once it is where it was asked to be is the
                // person's doing. On its way there, or stopped short by another request, it is not.
                if (shown.placement == latest && pager.currentPage == page) settled(page)
            }
    }
    SideEffect {
        // Slides arrived, or the loop's extra page came or went, so the selected slide is on
        // another page than the pager holds. Asked for before the pager is measured again, so
        // that no other slide is drawn in between.
        val before = shown.placement
        val page = selected + offset
        if (items.isNotEmpty() && (before.offset != offset || before.size == 0) && pager.currentPage != page) {
            pager.requestScrollToPage(page)
        }
    }
    LaunchedEffect(pager, wanted) {
        val page = wanted.page
        if (items.isNotEmpty() && (pager.currentPage != page || pager.currentPageOffsetFraction != 0f)) {
            try {
                // One of a loop's copies at the ends shows the selected slide already: its own
                // page takes the copy's place unseen.
                if (reduced || logical(pager.currentPage) == selected) pager.scrollToPage(page)
                else pager.animateScrollToPage(page)
            } catch (interrupted: CancellationException) {
                // Stopped for a newer placement, which starts over from here. Otherwise a finger
                // took the pager, and where it leaves it is a choice to report.
                currentCoroutineContext().ensureActive()
            }
        }
        shown.placement = wanted
    }
    val labels = LocalLabels.current
    val c = LocalColors.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    Column(modifier.semantics { contentDescription = label }) {
        if (items.isNotEmpty())
            HorizontalPager(pager, modifier = Modifier.fillMaxWidth()) { page ->
                val slide = items[logical(page)]
                Box(Modifier.semantics { contentDescription = slide.label }) { slide.content() }
            }
        if (showControls)
            Row(Modifier.align(Alignment.CenterHorizontally)) {
                IconButton(
                    if (rtl) IconName.ChevronRight else IconName.ChevronLeft,
                    labels.previousSlide,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                    enabled = circular || selected > 0,
                    onClick = { choose(if (selected == 0) last else selected - 1) },
                )
                IconButton(
                    if (rtl) IconName.ChevronLeft else IconName.ChevronRight,
                    labels.nextSlide,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                    enabled = circular || selected < last,
                    onClick = { choose(if (selected == last) 0 else selected + 1) },
                )
            }
        if (showIndicators)
            Row(Modifier.align(Alignment.CenterHorizontally)) {
                items.forEachIndexed { i, slide ->
                    Box(
                        Modifier.size(LocalSizes.current.targetMin)
                            .semantics {
                                contentDescription = slide.label
                                this.selected = selected == i
                            }
                            .clickable(role = Role.Button) { choose(i) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            Modifier.size(Space.s2)
                                .border(Border.widthThin, c.carouselInactive, CircleShape)
                                .then(
                                    if (selected == i)
                                        Modifier.background(c.carouselActive, CircleShape)
                                    else Modifier
                                )
                        )
                    }
                }
            }
    }
}
