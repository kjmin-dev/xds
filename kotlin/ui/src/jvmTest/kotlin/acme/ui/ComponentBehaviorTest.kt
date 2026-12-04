package acme.ui

import acme.tokens.Colors
import acme.tokens.Contrast
import acme.tokens.DefaultTheme
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.Typography
import acme.tokens.sizes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ComponentBehaviorTest {
    private fun render(
        width: Int = 600,
        height: Int = 400,
        density: Density = Density(1f),
        content: @androidx.compose.runtime.Composable () -> Unit,
    ): ImageComposeScene {
        val scene = ImageComposeScene(width, height, density, content = content)
        scene.render().close()
        return scene
    }

    @Test
    fun moreContrastDrawsTheThemeSColorsAtMoreContrastAndNestedThemesKeepIt() {
        var standard: Colors? = null
        var more: Colors? = null
        var nested: Colors? = null
        render {
            AcmeTheme(Mode.Light, Input.Pointer) { standard = LocalColors.current }
            AcmeTheme(Mode.Dark, Input.Pointer, contrast = Contrast.More) {
                more = LocalColors.current
                AcmeTheme(mode = Mode.Light) { nested = LocalColors.current }
            }
        }.close()
        assertTrue(standard === DefaultTheme.light)
        assertTrue(more === DefaultTheme.darkMore)
        assertTrue(nested === DefaultTheme.lightMore)
        assertTrue(DefaultTheme.lightMore.textSecondary != DefaultTheme.light.textSecondary)
        // What more contrast does not change is the mode's own.
        assertEquals(DefaultTheme.light.backgroundBase, DefaultTheme.lightMore.backgroundBase)
    }

    @Test
    fun cardRendersHeaderWhenOnlyDescriptionIsProvided() {
        var emptyHeight = 0
        var withDescriptionHeight = 0
        render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true).onSizeChanged { emptyHeight = it.height }) {
                    Card {}
                }
            }
        }.close()
        render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true).onSizeChanged { withDescriptionHeight = it.height }) {
                    Card(description = "Description without title or actions") {}
                }
            }
        }.close()
        assertTrue(withDescriptionHeight > emptyHeight, "Expected Card with description ($withDescriptionHeight) to be taller than empty Card ($emptyHeight)")
    }

    @Test
    fun nestedAcmeThemePreservesEnclosingNonDefaultTextStyle() {
        var innerStyle: TextStyle? = null
        var expectedDetail: TextStyle? = null
        render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                expectedDetail = Typography.detail
                CompositionLocalProvider(LocalTextStyle provides Typography.detail) {
                    AcmeTheme(mode = Mode.Dark) {
                        innerStyle = LocalTextStyle.current
                    }
                }
            }
        }.close()
        assertEquals(expectedDetail, innerStyle)
    }

    @Test
    fun segmentedControlTabsAndTabBarGrowWithLargeFontScale() {
        val large = Density(density = 1f, fontScale = 3f)
        var segmentedHeight = 0
        var tabsHeight = 0
        var tabBarHeight = 0
        val pointerSizes = DefaultTheme.sizes(Input.Pointer)
        val touchSizes = DefaultTheme.sizes(Input.Touch)

        render(density = large) {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true).onSizeChanged { segmentedHeight = it.height }) {
                    SegmentedControl(
                        options = listOf("a" to "Alpha", "b" to "Beta"),
                        selected = "a",
                        onSelect = {},
                        label = "View mode",
                    )
                }
            }
        }.close()
        assertTrue(
            segmentedHeight > pointerSizes.controlMd.value,
            "SegmentedControl ($segmentedHeight) should grow past ${pointerSizes.controlMd} at 3x font scale",
        )

        render(density = large) {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true).onSizeChanged { tabsHeight = it.height }) {
                    Tabs(
                        items = listOf(TabsItem("a", "Overview"), TabsItem("b", "Details")),
                        value = "a",
                        onValueChange = {},
                        label = "Sections",
                    )
                }
            }
        }.close()
        assertTrue(
            tabsHeight > pointerSizes.tab.value,
            "Tabs ($tabsHeight) should grow past ${pointerSizes.tab} at 3x font scale",
        )

        render(density = large) {
            AcmeTheme(Mode.Light, Input.Touch) {
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true).onSizeChanged { tabBarHeight = it.height }) {
                    TabBar(
                        items = listOf(
                            TabItem("home", "Home") { Icon(IconName.House, size = IconSize.Md) },
                            TabItem("settings", "Settings") { Icon(IconName.Settings, size = IconSize.Md) },
                        ),
                        selected = "home",
                        onSelect = {},
                        label = "Main navigation",
                    )
                }
            }
        }.close()
        assertTrue(
            tabBarHeight > touchSizes.bar.value + DefaultTheme.space.s1.value * 2,
            "TabBar ($tabBarHeight) should grow past bar + inset at 3x font scale",
        )
    }

    @Test
    fun reducedMotionSkeletonDoesNotRunIdleAnimationTicker() {
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                CompositionLocalProvider(LocalReducedMotion provides true) {
                    Skeleton(shape = SkeletonShape.Rect, width = DefaultTheme.space.s12, height = DefaultTheme.space.s4)
                }
            }
        }
        try {
            scene.render(nanoTime = 16_000_000L).close()
            assertFalse(scene.hasInvalidations(), "Skeleton with reduced motion should not keep invalidating frames")
        } finally {
            scene.close()
        }
    }

    @Test
    fun disabledComponentsAndUpdatedSignaturesComposeCleanly() {
        var enabled by mutableStateOf(true)
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                androidx.compose.foundation.layout.Column {
                    TopBar(title = "Details", onBack = {}, backLabel = "Go back")
                    Button(
                        label = "Saved",
                        onClick = {},
                        variant = ButtonVariant.Secondary,
                        iconStart = IconName.Heart,
                        selected = true,
                        enabled = false,
                    )
                    IconButton(
                        icon = IconName.Heart,
                        label = "Like",
                        onClick = {},
                        variant = ButtonVariant.Ghost,
                        selected = true,
                        enabled = false,
                    )
                    ListRow(
                        title = "Disabled item",
                        description = "Unavailable",
                        chevron = true,
                        onClick = {},
                        enabled = false,
                    )
                    Select(
                        label = "Country",
                        options = listOf(
                            SelectOption("kr", "Korea"),
                            SelectOption("jp", "Japan", enabled = false),
                        ),
                        value = "kr",
                        onValueChange = {},
                        enabled = enabled,
                        initiallyOpen = true,
                        modifier = Modifier,
                        placeholder = null,
                        description = null,
                        error = null,
                    )
                    BottomSheet(
                        open = false,
                        onDismiss = {},
                        title = "Options",
                        modifier = Modifier,
                    ) {
                        Text("Body")
                    }
                    BottomSheet(
                        open = false,
                        onDismiss = {},
                        surface = Surface.Solid,
                        title = "Options",
                        modifier = Modifier,
                    ) {
                        Text("Body")
                    }
                }
            }
        }
        try {
            enabled = false
            scene.render(nanoTime = 16_000_000L).close()
        } finally {
            scene.close()
        }
    }
    @Test
    fun aThemeFamilyReachesEveryTypeRoleAndNestedThemes() {
        val family = androidx.compose.ui.text.font.FontFamily.Serif
        var outer: TextStyle? = null
        var nested: TextStyle? = null
        var plain: TextStyle? = null
        render {
            AcmeTheme(Mode.Light, Input.Pointer, fontFamily = family) {
                outer = Typography.title
                // A theme of its own inside keeps the family of the one around it.
                AcmeTheme(theme = DefaultTheme) { nested = Typography.body }
            }
            AcmeTheme(Mode.Light, Input.Pointer) { plain = Typography.body }
        }.close()
        assertEquals(family, outer?.fontFamily)
        assertEquals(family, nested?.fontFamily)
        assertEquals(null, plain?.fontFamily)
    }

    @Test
    fun linkOpensItsAddressAndADisabledOneDoesNothing() {
        val opened = mutableListOf<String>()
        val handler = object : UriHandler {
            override fun openUri(uri: String) {
                opened += uri
            }
        }
        var clicks = 0
        var enabled by mutableStateOf(true)
        var size = IntSize.Zero
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                CompositionLocalProvider(LocalUriHandler provides handler) {
                    Box(Modifier.onSizeChanged { size = it }) {
                        Link("example.com", href = "https://example.com", onClick = { clicks++ }, external = true, enabled = enabled)
                    }
                }
            }
        }
        fun click() {
            val center = Offset(size.width / 2f, size.height / 2f)
            scene.sendPointerEvent(PointerEventType.Press, center)
            scene.sendPointerEvent(PointerEventType.Release, center)
            scene.render().close()
        }
        try {
            assertTrue(size.width > 0 && size.height > 0, "Link has no size: $size")
            click()
            assertEquals(listOf("https://example.com"), opened)
            assertEquals(1, clicks)

            enabled = false
            scene.render().close()
            click()
            assertEquals(listOf("https://example.com"), opened, "A disabled link opened its address")
            assertEquals(1, clicks, "A disabled link was pressed")
        } finally {
            scene.close()
        }
    }

    @Test
    fun aPopoverOpensOnTheSideItAsksForAndOnTheOtherWhenThereIsNoRoom() {
        val window = IntSize(800, 600)
        val surface = IntSize(300, 200)
        val trigger = IntRect(100, 250, 180, 290)
        val below = PopoverPosition(PopoverPlacement.Bottom, 4)
        val above = PopoverPosition(PopoverPlacement.Top, 4)
        assertEquals(IntOffset(100, 294), below.calculatePosition(trigger, window, LayoutDirection.Ltr, surface))
        assertEquals(IntOffset(100, 46), above.calculatePosition(trigger, window, LayoutDirection.Ltr, surface))
        // Lined up with the trigger's end edge in a right-to-left layout, and kept on the window.
        assertEquals(IntOffset(0, 294), below.calculatePosition(trigger, window, LayoutDirection.Rtl, surface))
        // No room below a trigger near the bottom, nor above one near the top.
        val low = IntRect(100, 500, 180, 540)
        assertEquals(296, below.calculatePosition(low, window, LayoutDirection.Ltr, surface).y)
        val high = IntRect(100, 20, 180, 60)
        assertEquals(64, above.calculatePosition(high, window, LayoutDirection.Ltr, surface).y)
    }

    @Test
    fun aPopoversTriggerOpensItAndTellsTheApp() {
        var open by mutableStateOf(false)
        val changes = mutableListOf<Boolean>()
        var size = IntSize.Zero
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.onSizeChanged { size = it }) {
                    Popover(
                        title = "Share the report",
                        open = open,
                        onOpenChange = {
                            changes += it
                            open = it
                        },
                        trigger = { openPopover -> Button("Share", onClick = openPopover) },
                    ) {
                        Text("Everyone with the link can read it.")
                    }
                }
            }
        }
        try {
            val point = Offset(size.width / 2f, size.height / 2f)
            scene.sendPointerEvent(PointerEventType.Press, point)
            scene.sendPointerEvent(PointerEventType.Release, point)
            scene.render().close()
            assertEquals(listOf(true), changes)
            assertTrue(open)
        } finally {
            scene.close()
        }
    }

    @Test
    fun aBreadcrumbOpensThePlacesAboveTheCurrentOneAndNotTheCurrentOne() {
        val opened = mutableListOf<String>()
        val handler = object : UriHandler {
            override fun openUri(uri: String) {
                opened += uri
            }
        }
        var pressed = 0
        var size = IntSize.Zero
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                CompositionLocalProvider(LocalUriHandler provides handler) {
                    Box(Modifier.onSizeChanged { size = it }) {
                        Breadcrumb(
                            listOf(
                                BreadcrumbItem("Home", href = "https://example.com"),
                                BreadcrumbItem("Projects", onClick = { pressed++ }),
                                BreadcrumbItem("Website redesign", onClick = { pressed++ }),
                            ),
                        )
                    }
                }
            }
        }
        fun click(x: Float) {
            val point = Offset(x, size.height / 2f)
            scene.sendPointerEvent(PointerEventType.Press, point)
            scene.sendPointerEvent(PointerEventType.Release, point)
            scene.render().close()
        }
        try {
            assertTrue(size.width > 0 && size.height > 0, "Breadcrumb has no size: $size")
            // The first place starts the trail, and the current one ends it.
            click(4f)
            assertEquals(listOf("https://example.com"), opened)
            click(size.width - 4f)
            assertEquals(0, pressed, "The current place was pressed as a link")
        } finally {
            scene.close()
        }
    }

    @Test
    fun aPaginationShowsFivePagesAtMostAndNoGapForOnePage() {
        assertEquals(listOf(1, 2, 3, 4, 5), paginationEntries(3, 5).map { (it as PaginationEntry.Page).number })
        assertEquals(
            listOf(PaginationEntry.Page(1), PaginationEntry.Gap, PaginationEntry.Page(4), PaginationEntry.Gap, PaginationEntry.Page(12)),
            paginationEntries(4, 12),
        )
        for (count in 1..30) {
            for (page in 1..count) {
                val entries = paginationEntries(page, count)
                assertTrue(entries.size <= 5)
                assertTrue(PaginationEntry.Page(page) in entries)
                entries.windowed(3).forEach { (before, gap, after) ->
                    if (gap == PaginationEntry.Gap) {
                        val distance = (after as PaginationEntry.Page).number - (before as PaginationEntry.Page).number
                        assertTrue(distance > 2, "$page of $count: $entries")
                    }
                }
            }
        }
        assertEquals(12, clampPage(40, 12))
    }

    @Test
    fun aPaginationStepsOnAndDoesNothingPastTheLastPage() {
        var value by mutableStateOf(11)
        var size = IntSize.Zero
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.onSizeChanged { size = it }) {
                    Pagination(count = 12, value = value, onValueChange = { value = it })
                }
            }
        }
        fun clickEnd() {
            // The step on ends the row.
            val point = Offset(size.width - 4f, size.height / 2f)
            scene.sendPointerEvent(PointerEventType.Press, point)
            scene.sendPointerEvent(PointerEventType.Release, point)
            scene.render().close()
        }
        try {
            assertTrue(size.width > 0 && size.height > 0, "Pagination has no size: $size")
            clickEnd()
            assertEquals(12, value)
            clickEnd()
            assertEquals(12, value, "The step on went past the last page")
        } finally {
            scene.close()
        }
    }

    @Test
    fun aToastQueueShowsItsToastsOneAtATimeInOrder() {
        var toasts by mutableStateOf(listOf(QueuedToast(1, "Archived", duration = 100), QueuedToast(2, "Moved", duration = 100)))
        val closed = mutableListOf<Any>()
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                ToastQueue(toasts = toasts, onClose = { id ->
                    closed += id
                    toasts = toasts.filter { it.id != id }
                })
            }
        }
        // The queue waits on the wall clock and the scene recomposes only when it draws, so the
        // test draws a frame every 10 ms.
        fun advance(ms: Long, from: Long) {
            var now = from
            while (now < from + ms * 1_000_000) {
                now += 10_000_000
                scene.render(now).close()
                Thread.sleep(10)
            }
        }
        try {
            advance(1500, 0)
            assertEquals(listOf<Any>(1, 2), closed, "The toasts did not each show and close, in order")
        } finally {
            scene.close()
        }
    }

    // Compose Multiplatform makes a key event from a key only through an internal constructor.
    @OptIn(androidx.compose.ui.InternalComposeUiApi::class)
    @Test
    fun aComboboxNarrowsItsOptionsToWhatWasTypedAndEnterChoosesTheHighlightedOne() {
        val cities = listOf("Busan", "Lisbon", "Osaka", "São Paulo").map { SelectOption(it.lowercase(), it) }
        var city by mutableStateOf<String?>("lisbon")
        var size = IntSize.Zero
        // Drawn twice, with "sa" typed: São Paulo starts with it, without its accent; Busan and
        // Osaka only hold it, and come after.
        var take by mutableStateOf(0)
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.onSizeChanged { size = it }) {
                    androidx.compose.runtime.key(take) {
                        Combobox(
                            "City", cities, city, { city = it }, Modifier, null, null, null, true, "No matches",
                            initialQuery = "sa",
                        )
                    }
                }
            }
        }
        fun press(key: androidx.compose.ui.input.key.Key) {
            scene.sendKeyEvent(androidx.compose.ui.input.key.KeyEvent(key, androidx.compose.ui.input.key.KeyEventType.KeyDown))
            scene.sendKeyEvent(androidx.compose.ui.input.key.KeyEvent(key, androidx.compose.ui.input.key.KeyEventType.KeyUp))
            scene.render().close()
        }
        fun focusField() {
            // Into the box, under the label.
            val field = Offset(size.width / 2f, size.height * 0.7f)
            scene.sendPointerEvent(PointerEventType.Press, field)
            scene.sendPointerEvent(PointerEventType.Release, field)
            scene.render().close()
        }
        try {
            focusField()
            press(androidx.compose.ui.input.key.Key.Enter)
            assertEquals("são paulo", city)
            take++
            scene.render().close()
            focusField()
            press(androidx.compose.ui.input.key.Key.DirectionDown)
            press(androidx.compose.ui.input.key.Key.Enter)
            assertEquals("busan", city)
        } finally {
            scene.close()
        }
    }

    @Test
    fun anIndeterminateCheckboxReportsAPressAsChecked() {
        val changes = mutableListOf<Boolean>()
        var size = IntSize.Zero
        val scene = render {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Box(Modifier.onSizeChanged { size = it }) {
                    Checkbox(false, { changes += it }, label = "All", indeterminate = true)
                }
            }
        }
        try {
            val center = Offset(size.width / 2f, size.height / 2f)
            scene.sendPointerEvent(PointerEventType.Press, center)
            scene.sendPointerEvent(PointerEventType.Release, center)
            scene.render().close()
            assertEquals(listOf(true), changes)
        } finally {
            scene.close()
        }
    }
}
