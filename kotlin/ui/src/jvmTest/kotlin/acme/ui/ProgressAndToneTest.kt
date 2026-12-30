package acme.ui

import acme.tokens.Colors
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.MotionPreference
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** What says how far something is, or what it reports: a bar, the files of an upload, a toast. */
@OptIn(ExperimentalTestApi::class)
class ProgressAndToneTest {
    private lateinit var colors: Colors

    private fun ComposeUiTest.show(motion: MotionPreference? = null, content: @Composable () -> Unit) = setContent {
        AcmeTheme(Mode.Light, Input.Pointer, motion = motion) {
            colors = LocalColors.current
            content()
        }
    }

    /** Where [color] is in the picture of a node. */
    private fun SemanticsNodeInteraction.pixels(color: Color): Set<IntOffset> = captureToImage().toPixelMap().let { map ->
        buildSet {
            for (y in 0 until map.height) for (x in 0 until map.width) if (map[x, y] == color) add(IntOffset(x, y))
        }
    }

    private fun hasProgress(value: Float?) = SemanticsMatcher.expectValue(
        SemanticsProperties.ProgressBarRangeInfo,
        if (value == null) ProgressBarRangeInfo.Indeterminate else ProgressBarRangeInfo(value, 0f..1f),
    )

    /** From where to where the fill of the "Search" bar is, at each of [frames] frames. */
    private fun ComposeUiTest.passes(frames: Int): List<IntRange> = (1..frames).mapNotNull {
        mainClock.advanceTimeBy(64)
        val columns = onNodeWithContentDescription("Search").pixels(colors.progressFill).map { it.x }
        if (columns.isEmpty()) null else columns.min()..columns.max()
    }

    // behavior: ProgressBar.showsUnknownLength
    @Test
    fun aBarWithoutAValueHasAPartThatGoesAcrossItAndSaysNoPercentage() = runComposeUiTest {
        mainClock.autoAdvance = false
        show { ProgressBar(label = "Search", modifier = Modifier.width(200.dp)) }
        mainClock.advanceTimeByFrame()
        onNodeWithContentDescription("Search").assert(hasProgress(null))
        // Within one pass of `motion.duration.pulse` it goes one way, and is never wider than its part.
        val toTheEnd = passes(16)
        assertTrue(toTheEnd.size > 5, "The part is in sight: $toTheEnd")
        assertTrue(toTheEnd.all { it.last - it.first < 80 }, "$toTheEnd")
        assertEquals(toTheEnd.sortedBy { it.last }, toTheEnd)
        assertTrue(toTheEnd.first().first < 40 && toTheEnd.last().last > 160, "$toTheEnd")
    }

    @Test
    fun fromRightToLeftThePartOfABarGoesTheOtherWay() = runComposeUiTest {
        mainClock.autoAdvance = false
        show {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                ProgressBar(label = "Search", modifier = Modifier.width(200.dp))
            }
        }
        mainClock.advanceTimeByFrame()
        val passes = passes(16)
        assertTrue(passes.size > 5, "The part is in sight: $passes")
        assertEquals(passes.sortedByDescending { it.first }, passes)
    }

    @Test
    fun withLessMotionTheWholeBarHasAPalerFill() = runComposeUiTest {
        show(MotionPreference.Reduced) { ProgressBar(label = "Search", modifier = Modifier.width(200.dp)) }
        val bar = onNodeWithContentDescription("Search").assert(hasProgress(null))
        assertEquals(emptySet(), bar.pixels(colors.progressFill))
        assertEquals(1, bar.captureToImage().toPixelMap().let { map -> (10 until 190).map { map[it, map.height / 2] }.toSet() }.size)
        assertEquals(emptySet(), bar.pixels(colors.progressTrack))
    }

    // behavior: FileUpload.showsUploads
    @Test
    fun eachFileShowsHowFarItsUploadIsThatItIsThereOrWhatWentWrong() = runComposeUiTest {
        var files by mutableStateOf(
            listOf(
                UploadFile("report.pdf", 120, status = UploadStatus.Uploading),
                UploadFile("chart.png", 60, status = UploadStatus.Uploading, progress = 0.4f),
            ),
        )
        mainClock.autoAdvance = false
        show { FileUpload("Documents", files, { files = it }, multiple = true) }
        fun goOn(vararg next: UploadFile) {
            files = next.toList()
            mainClock.advanceTimeByFrame()
        }
        mainClock.advanceTimeByFrame()
        fun bar(name: String) = onNode(hasContentDescription(name) and SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo))
        bar("report.pdf").assert(hasProgress(null))
        bar("chart.png").assert(hasProgress(0.4f))

        // The focus stays in the row while its file goes on.
        val remove = onNodeWithContentDescription("Remove report.pdf")
        remove.performSemanticsAction(SemanticsActions.RequestFocus)
        goOn(
            UploadFile("report.pdf", 120, status = UploadStatus.Uploading, progress = 0.25f),
            UploadFile("chart.png", 60, status = UploadStatus.Failed, error = "The server is full."),
        )
        bar("report.pdf").assert(hasProgress(0.25f))
        remove.assertIsFocused()
        bar("chart.png").assertDoesNotExist()
        onNodeWithText("The server is full.")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))

        goOn(
            UploadFile("report.pdf", 120, status = UploadStatus.Uploaded),
            UploadFile("chart.png", 60, status = UploadStatus.Failed),
        )
        bar("report.pdf").assertDoesNotExist()
        remove.assertIsFocused()
        onNodeWithContentDescription("Success").assertExists()
        onNodeWithText("Error").assertExists()
        // The person takes the file out as any other.
        onNodeWithContentDescription("Remove chart.png").performClick()
        assertEquals(listOf("report.pdf"), files.map { it.name })
    }

    // behavior: Toast.marksTone
    @Test
    fun eachToneOfAToastPutsAMarkOfItsOwnBeforeTheMessage() = runComposeUiTest {
        var tone by mutableStateOf(ToastTone.Neutral)
        show { Toast(open = true, onClose = {}, message = "The draft was deleted.", duration = 0, tone = tone) }
        val toast = onNode(hasText("The draft was deleted."))
        fun marked() = listOf(colors.toastInfo, colors.toastSuccess, colors.toastWarning, colors.toastDanger).map { toast.pixels(it) }
        assertTrue(marked().all { it.isEmpty() }, "A neutral toast has no mark")
        val shapes = ToastTone.entries.drop(1).mapIndexed { index, each ->
            tone = each
            waitForIdle()
            val marks = marked()
            assertEquals(listOf(index), marks.indices.filter { marks[it].isNotEmpty() }, "$each")
            // The text starts after the mark, and a screen reader reads the text alone.
            assertTrue(marks[index].maxOf { it.x } < toast.pixels(colors.toastText).minOf { it.x })
            toast.assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ContentDescription))
            marks[index]
        }
        assertEquals(4, shapes.toSet().size)
    }

    @Test
    fun aQueuedToastHasItsOwnToneAndNotTheOneAppsGiveToasts() = runComposeUiTest {
        var toasts by mutableStateOf(listOf(QueuedToast(1, "Saved", duration = 0, tone = ToastTone.Danger)))
        show {
            Defaults(ComponentDefaults(toast = ToastDefaults(ToastTone.Info))) {
                ToastQueue(toasts, onClose = {})
            }
        }
        waitUntil { onAllNodes(hasText("Saved")).fetchSemanticsNodes().isNotEmpty() }
        waitForIdle()
        assertTrue(onNodeWithText("Saved").pixels(colors.toastDanger).isNotEmpty())
        toasts = listOf(QueuedToast(2, "Moved", duration = 0))
        waitUntil { onAllNodes(hasText("Moved")).fetchSemanticsNodes().isNotEmpty() }
        waitForIdle()
        assertEquals(emptySet(), onNodeWithText("Moved").pixels(colors.toastInfo))
    }
}
