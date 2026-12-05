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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.LayoutDirection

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
    val settled by rememberUpdatedState<(Int) -> Unit> { page -> choose(logical(page)) }
    LaunchedEffect(pager, items.size, circular) {
        snapshotFlow { pager.settledPage }
            .collect { page ->
                if (items.isNotEmpty() && pager.currentPage == page) {
                    settled(page)
                    if (circular && (page == 0 || page == items.size + 1))
                        pager.scrollToPage(logical(page) + offset)
                }
            }
    }
    LaunchedEffect(selected, offset, items.size, revision) {
        if (items.isNotEmpty() && logical(pager.currentPage) != selected) {
            if (reduced) pager.scrollToPage(selected + offset)
            else pager.animateScrollToPage(selected + offset)
        }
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
