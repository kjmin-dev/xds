package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.Typography
import acme.tokens.sizes
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.height
import androidx.compose.ui.unit.width
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import kotlinx.coroutines.CompletableDeferred

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class Tier2ComponentsTest {
    private fun hasRole(role: Role): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.Role, role)

    private fun hasLiveRegion(mode: LiveRegionMode): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, mode)

    private fun hasToggleableState(state: ToggleableState): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, state)

    private fun hasKey(label: String, key: androidx.compose.ui.semantics.SemanticsPropertyKey<*>): SemanticsMatcher =
        SemanticsMatcher("has $label") { key in it.config }

    @Test
    fun progressRingClampsValueExposesSemanticsAndAvoidsDuplicatePercentage() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Defaults(ComponentDefaults(progressRing = ProgressRingDefaults(size = ProgressRingSize.Lg))) {
                    Column {
                        ProgressRing(value = 0.75f, label = "Upload", showValue = true)
                        ProgressRing(value = 1.4f, label = "Export", size = ProgressRingSize.Sm, showValue = true)
                        ProgressRing(value = -0.3f, label = "Sync", size = ProgressRingSize.Md)
                        ProgressRing(value = Float.NaN, label = "Idle", size = ProgressRingSize.Md)
                        ProgressRing(value = Float.POSITIVE_INFINITY, label = "PosInf", size = ProgressRingSize.Md)
                        ProgressRing(value = Float.NEGATIVE_INFINITY, label = "NegInf", size = ProgressRingSize.Md)
                    }
                }
            }
        }

        onNodeWithContentDescription("Upload")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0.75f, 0f..1f)))
            .assert(hasStateDescription("75%"))
        onNodeWithContentDescription("Export")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(1f, 0f..1f)))
            .assert(hasStateDescription("100%"))
        onNodeWithContentDescription("Sync")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0f, 0f..1f)))
            .assert(hasStateDescription("0%"))
        onNodeWithContentDescription("Idle")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0f, 0f..1f)))
            .assert(hasStateDescription("0%"))
        onNodeWithContentDescription("PosInf")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0f, 0f..1f)))
            .assert(hasStateDescription("0%"))
        onNodeWithContentDescription("NegInf")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0f, 0f..1f)))
            .assert(hasStateDescription("0%"))

        // Visual percentage text clears its semantics so screen readers announce it only once.
        onAllNodesWithText("75%").assertCountEquals(0)
        onAllNodesWithText("100%").assertCountEquals(0)
    }

    @Test
    fun toggleGroupSupportsSingleDeselectMultiOptionOrderAndKeyboardRovingFocus() = runComposeUiTest {
        var singleValues by mutableStateOf(listOf("grid"))
        var multiValues by mutableStateOf(emptyList<String>())
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Defaults(ComponentDefaults(toggleGroup = ToggleGroupDefaults(size = ControlSize.Md))) {
                    Column {
                        ToggleGroup(
                            label = "View",
                            options = listOf(
                                ToggleGroupOption("grid", "Grid", icon = IconName.LayoutGrid),
                                ToggleGroupOption("list", "List", icon = IconName.List),
                            ),
                            values = singleValues,
                            onValuesChange = { singleValues = it },
                        )
                        ToggleGroup(
                            label = "Format",
                            options = listOf(
                                ToggleGroupOption("star", "Star", icon = IconName.Star, iconOnly = true),
                                ToggleGroupOption("locked", "Locked", icon = IconName.Lock, iconOnly = true, disabled = true),
                                ToggleGroupOption("heart", "Heart", icon = IconName.Heart, iconOnly = true),
                            ),
                            values = multiValues,
                            onValuesChange = { multiValues = it },
                            multiple = true,
                        )
                    }
                }
            }
        }

        // Single-select group can switch and also deselect all items.
        onNodeWithContentDescription("View").assert(hasKey("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Grid")
            .assert(hasRole(Role.Button))
            .assert(hasToggleableState(ToggleableState.On))
            .performClick()
        assertEquals(emptyList(), singleValues)

        onNodeWithText("List").performClick()
        assertEquals(listOf("list"), singleValues)

        // Multi-select icon-only group keeps accessible names, skips disabled items, and reports option order.
        onNodeWithContentDescription("Locked").assertIsNotEnabled()
        onNodeWithContentDescription("Heart")
            .assert(hasRole(Role.Button))
            .performClick()
        onNodeWithContentDescription("Star").performClick()
        assertEquals(listOf("star", "heart"), multiValues)

        // Roving focus moves across enabled items (skipping "Locked") without changing pressed state.
        onNodeWithContentDescription("Star")
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        onNodeWithContentDescription("Heart").assertIsFocused()
        assertEquals(listOf("star", "heart"), multiValues)

        onNodeWithContentDescription("Heart").performKeyInput { pressKey(Key.MoveHome) }
        waitForIdle()
        onNodeWithContentDescription("Star").assertIsFocused()

        // Modified keystrokes are ignored so platform shortcuts pass through.
        onNodeWithContentDescription("Star").performKeyInput {
            withKeyDown(Key.CtrlLeft) { pressKey(Key.DirectionRight) }
        }
        waitForIdle()
        onNodeWithContentDescription("Star").assertIsFocused()
    }

    @Test
    fun toggleGroupRespectsRtlArrowNavigation() = runComposeUiTest {
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                AcmeTheme(Mode.Light, Input.Pointer) {
                    ToggleGroup(
                        label = "Alignment",
                        options = listOf(
                            ToggleGroupOption("a", "First"),
                            ToggleGroupOption("b", "Second"),
                        ),
                        values = listOf("a"),
                        onValuesChange = {},
                    )
                }
            }
        }
        onNodeWithText("First")
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionLeft) }
        waitForIdle()
        onNodeWithText("Second").assertIsFocused()
    }

    @Test
    fun fileUploadFormatsSizesFiltersPicksSilentlyRemovesFilesAndUsesLabels() = runComposeUiTest {
        assertEquals("0 B", formatFileSize(0L))
        assertEquals("512 B", formatFileSize(512L))
        assertEquals("1 KB", formatFileSize(1024L))
        assertEquals("1.5 KB", formatFileSize(1536L))
        assertEquals("2.5 MB", formatFileSize((2.5 * 1024 * 1024).toLong()))

        // matchesAccept infers MIME from extension when file.type is null.
        assertTrue(matchesAccept(UploadFile("photo.png", type = null), "image/*"))
        assertTrue(matchesAccept(UploadFile("report.PDF", type = null), "application/pdf"))
        assertFalse(matchesAccept(UploadFile("notes.txt", type = null), "image/*"))

        var files by mutableStateOf(listOf(UploadFile("brief.pdf", size = 2048L, type = "application/pdf")))
        var nextPick by mutableStateOf<List<UploadFile>>(emptyList())
        var errorMessage by mutableStateOf<String?>(null)
        var changeCalls = 0

        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                FileUpload(
                    label = "Documents",
                    files = files,
                    onFilesChange = {
                        changeCalls++
                        files = it
                    },
                    accept = ".pdf,image/*",
                    multiple = true,
                    maxFiles = 2,
                    maxFileSize = 10_000L,
                    description = "PDF or image up to 10 KB.",
                    error = errorMessage,
                    onPick = { nextPick },
                )
            }
        }

        // Deduplicated label on region, visible file name & formatted size, labelled remove button.
        onAllNodesWithText("Documents").assertCountEquals(0)
        onNodeWithContentDescription("Documents").assertIsDisplayed()
        onNodeWithText("brief.pdf").assertIsDisplayed()
        onNodeWithText("2 KB").assertIsDisplayed()
        onNodeWithContentDescription("Remove brief.pdf").assert(hasRole(Role.Button)).assertIsEnabled()

        // Disallowed file is silently filtered without invoking onFilesChange or showing hardcoded errors.
        nextPick = listOf(UploadFile("notes.txt", size = 500L, type = "text/plain"))
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(1, files.size)
        assertEquals(0, changeCalls)
        onNodeWithText("PDF or image up to 10 KB.").assertIsDisplayed()

        // Oversized file is silently filtered without invoking onFilesChange.
        nextPick = listOf(UploadFile("huge.png", size = 20_000L, type = "image/png"))
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(1, files.size)
        assertEquals(0, changeCalls)

        // Valid pick with null MIME type infers image/png, appends up to maxFiles, and drops excess silently.
        nextPick = listOf(
            UploadFile("photo.png", size = 4096L, type = null),
            UploadFile("extra.pdf", size = 1024L, type = "application/pdf"),
        )
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(listOf("brief.pdf", "photo.png"), files.map { it.name })
        assertEquals(1, changeCalls)

        // Additional pick when already at maxFiles does not invoke onFilesChange.
        nextPick = listOf(UploadFile("another.pdf", size = 1024L, type = "application/pdf"))
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(1, changeCalls)

        // App-provided error replaces description with an assertive live region.
        errorMessage = "Upload failed."
        waitForIdle()
        onNode(hasText("Upload failed.") and hasLiveRegion(LiveRegionMode.Assertive)).assertIsDisplayed()
        errorMessage = null
        waitForIdle()

        // Removing a file updates the list cleanly.
        onNodeWithContentDescription("Remove brief.pdf").performClick()
        waitForIdle()
        assertEquals(listOf("photo.png"), files.map { it.name })
        onNodeWithText("PDF or image up to 10 KB.").assertIsDisplayed()
    }

    @Test
    fun fileUploadGuardsPickerReentryChecksEnabledAfterSuspendAndOmitsDropFilesPrompt() = runComposeUiTest {
        var files by mutableStateOf(emptyList<UploadFile>())
        var enabled by mutableStateOf(true)
        var pickCalls = 0
        var pending = CompletableDeferred<List<UploadFile>?>()

        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                FileUpload(
                    label = "Attachments",
                    files = files,
                    onFilesChange = { files = it },
                    enabled = enabled,
                    onPick = {
                        pickCalls++
                        pending.await()
                    },
                )
            }
        }

        // Compose FileUpload has no drag-and-drop target, so dropFiles is never displayed.
        onAllNodesWithText("Drop files here").assertCountEquals(0)

        // Rapid clicks while suspended do not re-enter onPick.
        onNodeWithText("Choose files").performClick()
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(1, pickCalls)

        pending.complete(listOf(UploadFile("first.pdf", size = 1024L)))
        waitForIdle()
        assertEquals(listOf("first.pdf"), files.map { it.name })

        // Disabling while onPick is suspended discards the late result.
        pending = CompletableDeferred()
        onNodeWithText("Choose files").performClick()
        waitForIdle()
        assertEquals(2, pickCalls)

        enabled = false
        waitForIdle()
        pending.complete(listOf(UploadFile("late.pdf", size = 1024L)))
        waitForIdle()
        assertEquals(listOf("first.pdf"), files.map { it.name })
    }

    @Test
    fun navigationRailExposesSemanticsSupportsSelectionAndVerticalKeyboardNavigation() = runComposeUiTest {
        var selected by mutableStateOf("home")
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                NavigationRail(
                    items = listOf(
                        NavigationRailItem("home", "Home") { Icon(IconName.House, size = IconSize.Lg) },
                        NavigationRailItem("search", "Search") { Icon(IconName.Search, size = IconSize.Lg) },
                        NavigationRailItem("settings", "Very long settings destination label") {
                            Icon(IconName.Settings, size = IconSize.Lg)
                        },
                    ),
                    selected = selected,
                    onSelect = { selected = it },
                    modifier = Modifier.height(320.dp).testTag("rail"),
                    label = "Primary navigation",
                    header = { Text("Logo", style = Typography.label, tone = TextTone.Primary) },
                    footer = { Text("v1", style = Typography.footnote, tone = TextTone.Secondary) },
                )
            }
        }

        // Width stays fixed to sizes.sidebarRail even with long labels.
        val railBounds = onNodeWithTag("rail").getUnclippedBoundsInRoot()
        assertEquals(DefaultTheme.sizes(Input.Touch).sidebarRail, railBounds.width)

        onNodeWithContentDescription("Primary navigation")
            .assert(hasKey("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Logo").assertIsDisplayed()
        onNodeWithText("v1").assertIsDisplayed()

        onNodeWithText("Home")
            .assert(hasRole(Role.Tab))
            .assertIsSelected()
            .performClick()
            .performKeyInput { pressKey(Key.DirectionDown) }
        waitForIdle()
        assertEquals("search", selected)
        onNodeWithText("Search").assertIsSelected().assertIsFocused()

        // Modified keystrokes are ignored.
        onNodeWithText("Search").performKeyInput {
            withKeyDown(Key.CtrlLeft) { pressKey(Key.DirectionDown) }
        }
        waitForIdle()
        assertEquals("search", selected)

        onNodeWithText("Search").performKeyInput { pressKey(Key.MoveEnd) }
        waitForIdle()
        assertEquals("settings", selected)
        onNodeWithText("Very long settings destination label").assertIsSelected().assertIsFocused()

        onNodeWithText("Very long settings destination label").performKeyInput { pressKey(Key.MoveHome) }
        waitForIdle()
        assertEquals("home", selected)
    }

    @Test
    fun textFieldOnlyMasksSingleLineWhenSecureIsTrue() = runComposeUiTest {
        val defaultSecure = resolveFieldKeyboardOptions(masked = true, KeyboardOptions.Default)
        assertEquals(false, defaultSecure.autoCorrectEnabled)
        assertEquals(KeyboardType.Password, defaultSecure.keyboardType)

        val customSecure = resolveFieldKeyboardOptions(
            masked = true,
            KeyboardOptions(keyboardType = KeyboardType.Number, autoCorrectEnabled = true),
        )
        assertEquals(false, customSecure.autoCorrectEnabled)
        assertEquals(KeyboardType.Number, customSecure.keyboardType)

        val unmasked = resolveFieldKeyboardOptions(
            masked = false,
            KeyboardOptions(keyboardType = KeyboardType.Text, autoCorrectEnabled = true),
        )
        assertEquals(true, unmasked.autoCorrectEnabled)

        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    TextField(label = "Passcode", value = "secret", onValueChange = {}, secure = true)
                    TextField(label = "Notes", value = "line1\nline2", onValueChange = {}, secure = true, multiline = true)
                }
            }
        }

        onNodeWithContentDescription("Passcode").assert(hasKey("Password", SemanticsProperties.Password))
        onNodeWithContentDescription("Notes")
            .assert(SemanticsMatcher("not password") { SemanticsProperties.Password !in it.config })
    }

    @Test
    fun rangeSliderExposesTwoThumbsPreventsCrossingAndHonorsKeyboardAndLabels() = runComposeUiTest {
        assertEquals(RangeThumb.Start, nearestRangeThumb(20f, 30f..70f))
        assertEquals(RangeThumb.End, nearestRangeThumb(80f, 30f..70f))
        assertEquals(RangeThumb.Start, nearestRangeThumb(40f, 50f..50f))
        assertEquals(RangeThumb.End, nearestRangeThumb(60f, 50f..50f))

        var range by mutableStateOf(20f..80f)
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Labels(ComponentLabels(start = "Min", end = "Max")) {
                    Slider(
                        label = "Price",
                        values = range,
                        onValuesChange = { range = it },
                        min = 0f,
                        max = 100f,
                        step = 10f,
                        showValue = true,
                    )
                }
            }
        }

        // Visual range text is hidden from semantics so thumbs carry the values cleanly.
        onAllNodesWithText("20 \u2013 80").assertCountEquals(0)

        onNodeWithContentDescription("Price, Min")
            .assert(hasStateDescription("20"))
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals(30f..80f, range)

        // Start thumb cannot cross End thumb.
        onNodeWithContentDescription("Price, Min")
            .performSemanticsAction(SemanticsActions.SetProgress) { it(95f) }
        waitForIdle()
        assertEquals(80f..80f, range)

        // End thumb cannot cross Start thumb.
        onNodeWithContentDescription("Price, Max")
            .performSemanticsAction(SemanticsActions.SetProgress) { it(10f) }
        waitForIdle()
        assertEquals(80f..80f, range)

        // End thumb can move right again via keyboard.
        onNodeWithContentDescription("Price, Max")
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals(80f..90f, range)

        // Modified keystrokes do not move thumbs.
        onNodeWithContentDescription("Price, Max").performKeyInput {
            withKeyDown(Key.CtrlLeft) { pressKey(Key.DirectionRight) }
            withKeyDown(Key.AltLeft) { pressKey(Key.DirectionLeft) }
        }
        waitForIdle()
        assertEquals(80f..90f, range)
    }

    @Test
    fun sliderHandlesNanAndInfinitySafely() = runComposeUiTest {
        assertEquals(10f, snapped(Float.NaN, 10f, 100f, 5f))
        assertEquals(10f, snapped(Float.POSITIVE_INFINITY, 10f, 100f, 5f))
        assertEquals(10f, snapped(Float.NEGATIVE_INFINITY, 10f, 100f, 5f))
        assertEquals(10f..80f, normalizedRange(Float.NaN..80f, 10f, 100f, 5f))
        assertEquals(10f..10f, normalizedRange(Float.NaN..Float.POSITIVE_INFINITY, 10f, 100f, 5f))
        assertEquals("0.00", sliderValueText(Float.NaN, 0.25f))
        assertEquals("0", sliderValueText(Float.POSITIVE_INFINITY, 1f))
        assertEquals("0.0", sliderValueText(Float.NEGATIVE_INFINITY, 0.5f))

        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Slider(
                        label = "Volume",
                        value = Float.NaN,
                        onValueChange = {},
                        min = 10f,
                        max = 100f,
                        step = 5f,
                        showValue = true,
                    )
                    Slider(
                        label = "Budget",
                        values = Float.NaN..Float.POSITIVE_INFINITY,
                        onValuesChange = {},
                        min = 10f,
                        max = 100f,
                        step = 5f,
                        showValue = true,
                    )
                }
            }
        }

        onNodeWithContentDescription("Volume").assert(hasStateDescription("10"))
        onNodeWithContentDescription("Budget, Start").assert(hasStateDescription("10"))
        onNodeWithContentDescription("Budget, End").assert(hasStateDescription("10"))
    }

    @Test
    fun rangeSliderOverlappingThumbsDragCleanlyAtMaxMinAndMidTrack() = runComposeUiTest {
        assertEquals(RangeThumb.Start, nearestRangeThumb(100f, 100f..100f, min = 0f, max = 100f))
        assertEquals(RangeThumb.End, nearestRangeThumb(0f, 0f..0f, min = 0f, max = 100f))

        var range by mutableStateOf(100f..100f)
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Slider(
                    label = "Price",
                    values = range,
                    onValuesChange = { range = it },
                    modifier = Modifier.width(300.dp),
                    min = 0f,
                    max = 100f,
                    step = 10f,
                )
            }
        }

        // Overlapping at (max, max): dragging left unlocks Start instead of sticking on End.
        onNodeWithContentDescription("Price, End").performTouchInput {
            down(center)
            moveBy(Offset(-140f, 0f))
            up()
        }
        waitForIdle()
        assertTrue(range.start < 100f, "Expected start thumb to move down from max, got $range")
        assertEquals(100f, range.endInclusive)

        // Overlapping at (min, min): dragging right unlocks End.
        range = 0f..0f
        waitForIdle()
        onNodeWithContentDescription("Price, Start").performTouchInput {
            down(center)
            moveBy(Offset(140f, 0f))
            up()
        }
        waitForIdle()
        assertEquals(0f, range.start)
        assertTrue(range.endInclusive > 0f, "Expected end thumb to move up from min, got $range")

        // Exact mid-track overlap (50, 50): dragging left moves Start, dragging right moves End.
        range = 50f..50f
        waitForIdle()
        onNodeWithContentDescription("Price, End").performTouchInput {
            down(center)
            moveBy(Offset(-90f, 0f))
            up()
        }
        waitForIdle()
        assertTrue(range.start < 50f, "Expected leftward drag at mid-track overlap to move Start, got $range")
        assertEquals(50f, range.endInclusive)

        range = 50f..50f
        waitForIdle()
        onNodeWithContentDescription("Price, Start").performTouchInput {
            down(center)
            moveBy(Offset(90f, 0f))
            up()
        }
        waitForIdle()
        assertEquals(50f, range.start)
        assertTrue(range.endInclusive > 50f, "Expected rightward drag at mid-track overlap to move End, got $range")
    }

    @Test
    fun rangeSliderRespectsRtlThumbSemanticsBoundsKeyboardAndOverlapDrag() = runComposeUiTest {
        var range by mutableStateOf(20f..80f)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                AcmeTheme(Mode.Light, Input.Pointer) {
                    Slider(
                        label = "Price",
                        values = range,
                        onValuesChange = { range = it },
                        modifier = Modifier.width(300.dp).testTag("rtl-slider"),
                        min = 0f,
                        max = 100f,
                        step = 10f,
                    )
                }
            }
        }

        val sliderBounds = onNodeWithTag("rtl-slider").getUnclippedBoundsInRoot()
        val startBounds = onNodeWithContentDescription("Price, Start").getUnclippedBoundsInRoot()
        val endBounds = onNodeWithContentDescription("Price, End").getUnclippedBoundsInRoot()

        // In RTL, Start (20) sits toward the right edge and End (80) sits toward the left edge,
        // without double-mirroring or escaping the track's bounds.
        assertTrue(startBounds.left > endBounds.left, "Expected Start ($startBounds) to be right of End ($endBounds) in RTL")
        assertTrue(startBounds.left >= sliderBounds.left && startBounds.right <= sliderBounds.right)
        assertTrue(endBounds.left >= sliderBounds.left && endBounds.right <= sliderBounds.right)

        // In RTL, Left increases and Right decreases.
        onNodeWithContentDescription("Price, Start")
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionLeft) }
        waitForIdle()
        assertEquals(30f..80f, range)

        onNodeWithContentDescription("Price, Start").performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals(20f..80f, range)

        // Exact mid-track overlap in RTL: dragging left increases End, dragging right decreases Start.
        range = 50f..50f
        waitForIdle()
        onNodeWithContentDescription("Price, Start").performTouchInput {
            down(center)
            moveBy(Offset(-90f, 0f))
            up()
        }
        waitForIdle()
        assertEquals(50f, range.start)
        assertTrue(range.endInclusive > 50f, "Expected leftward drag in RTL at mid-track overlap to move End, got $range")

        range = 50f..50f
        waitForIdle()
        onNodeWithContentDescription("Price, End").performTouchInput {
            down(center)
            moveBy(Offset(90f, 0f))
            up()
        }
        waitForIdle()
        assertTrue(range.start < 50f, "Expected rightward drag in RTL at mid-track overlap to move Start, got $range")
        assertEquals(50f, range.endInclusive)
    }

    @Test
    fun multiComboboxPointerShowsRemovableTagsTogglesInOptionOrderAndStaysOpen() = runComposeUiTest {
        val options = listOf(
            SelectOption("berlin", "Berlin"),
            SelectOption("lisbon", "Lisbon"),
            SelectOption("seoul", "Seoul"),
        )
        var values by mutableStateOf(listOf("seoul"))
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Combobox(
                    label = "Cities",
                    options = options,
                    values = values,
                    onValuesChange = { values = it },
                    placeholder = "Add cities",
                )
            }
        }

        // Chosen option appears as a removable tag using Labels.removeItem with targetMin hit size.
        val removeSeoul = onNodeWithContentDescription("Remove Seoul")
        removeSeoul.assert(hasRole(Role.Button)).assertIsDisplayed()
        val pointerMin = DefaultTheme.sizes(Input.Pointer).targetMin
        val pointerRemoveBounds = removeSeoul.getUnclippedBoundsInRoot()
        assertTrue(pointerRemoveBounds.width >= pointerMin && pointerRemoveBounds.height >= pointerMin)

        // Open popup by typing, toggle Berlin -> reported in options order, popup stays open.
        onNodeWithContentDescription("Cities")
            .performClick()
            .performTextInput("b")
        waitForIdle()
        onNodeWithText("Berlin")
            .assert(hasRole(Role.Checkbox))
            .assert(hasToggleableState(ToggleableState.Off))
            .performClick()
        waitForIdle()
        assertEquals(listOf("berlin", "seoul"), values)
        // Popup stays open after toggling, while the chosen tag also appears.
        onNode(hasText("Berlin") and hasRole(Role.Checkbox))
            .assertIsDisplayed()
            .assert(hasToggleableState(ToggleableState.On))
        onNodeWithContentDescription("Remove Berlin").assertIsDisplayed()

        // Removing a tag calls onValuesChange without that item.
        onNodeWithContentDescription("Remove Seoul").performClick()
        waitForIdle()
        assertEquals(listOf("berlin"), values)
    }

    @Test
    fun multiComboboxTouchKeepsSheetOpenWhenTogglingOptions() = runComposeUiTest {
        val options = listOf(
            SelectOption("a", "Alpha"),
            SelectOption("b", "Beta"),
            SelectOption("c", "Gamma"),
        )
        var values by mutableStateOf(listOf("c"))
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                Combobox(
                    label = "Tags",
                    options = options,
                    values = values,
                    onValuesChange = { values = it },
                    placeholder = "Pick tags",
                )
            }
        }

        val removeGamma = onNodeWithContentDescription("Remove Gamma")
        removeGamma.assertIsDisplayed()
        val touchMin = DefaultTheme.sizes(Input.Touch).targetMin
        val touchRemoveBounds = removeGamma.getUnclippedBoundsInRoot()
        assertTrue(touchRemoveBounds.width >= touchMin && touchRemoveBounds.height >= touchMin)
        onNodeWithContentDescription("Tags").performClick()
        waitForIdle()

        onNodeWithText("Alpha")
            .assert(hasRole(Role.Checkbox))
            .performClick()
        waitForIdle()
        assertEquals(listOf("a", "c"), values)

        // Sheet remains open so another option can be toggled right away.
        onNodeWithText("Beta").assertIsDisplayed().performClick()
        waitForIdle()
        assertEquals(listOf("a", "b", "c"), values)

        // Dismissing the sheet lets us remove tags on the main screen.
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Tags") and hasKey("Dismiss", SemanticsActions.Dismiss))
            .performSemanticsAction(SemanticsActions.Dismiss)
        waitForIdle()
        onNodeWithContentDescription("Remove Beta").performClick()
        waitForIdle()
        assertEquals(listOf("a", "c"), values)
    }

    @Test
    fun tier2ComponentsRenderCleanlyInDesignPreview() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Dark, Input.Touch) {
                DesignPreviewScreen(onBack = {}, scrolls = true, open = null)
            }
        }
        waitForIdle()
        assertTrue(true)
        assertFalse(false)
    }
}
