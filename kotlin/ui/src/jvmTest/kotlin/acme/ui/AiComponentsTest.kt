package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.MotionPreference
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

@OptIn(ExperimentalTestApi::class)
class AiComponentsTest {
    private fun ComposeUiTest.show(
        input: Input = Input.Touch,
        motion: MotionPreference = MotionPreference.Reduced,
        direction: LayoutDirection = LayoutDirection.Ltr,
        content: @Composable () -> Unit,
    ) = setContent {
        AcmeTheme(Mode.Light, input, motion = motion) {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.width(360.dp)) { content() }
            }
        }
    }

    /** A feed whose messages the test adds to, as an app does. */
    private class Feed(count: Int = 1000) {
        var count by mutableIntStateOf(count)
        var atBottom by mutableStateOf<Boolean?>(null)

        /** How much the newest message has grown. */
        var grown by mutableIntStateOf(0)
        val reported = mutableListOf<Boolean>()
        val composed = mutableSetOf<Int>()
        var jumps = 0
    }

    private fun ComposeUiTest.showFeed(feed: Feed, input: Input = Input.Touch) = show(input) {
        Conversation(
            "Chat",
            Modifier.height(400.dp).testTag("feed"),
            atBottom = feed.atBottom,
            onAtBottomChange = { feed.reported += it },
            onJumpToLatest = { feed.jumps++ },
            count = feed.count,
            itemKey = { "m$it" },
            renderItem = { index ->
                feed.composed += index
                val height = 40 + index * 37 % 90 + if (index == feed.count - 1) feed.grown else 0
                Box(Modifier.fillMaxWidth().height(height.dp)) { Text("Message $index") }
            },
        )
    }

    private fun ComposeUiTest.topOf(text: String) = onNodeWithText(text).getUnclippedBoundsInRoot().top.value

    private fun ComposeUiTest.scrollBack(by: Float = 200f) {
        onNodeWithTag("feed").performTouchInput { swipeDown(startY = 100f, endY = 100f + by, durationMillis = 400) }
        waitForIdle()
    }

    // behavior: Conversation.sticksToBottom
    @Test
    fun atTheBottomNewAndGrowingMessagesKeepTheEndInView() = runComposeUiTest {
        val feed = Feed(100)
        showFeed(feed)
        onNodeWithText("Message 99").assertExists()
        val gap = topOf("Message 99")

        feed.count++
        waitForIdle()
        onNodeWithText("Message 100").assertExists()
        assertTrue(topOf("Message 99") < gap)

        val before = topOf("Message 100")
        feed.grown = 120
        waitForIdle()
        assertEquals(before - 120, topOf("Message 100"), 1f)
        onAllNodesWithText("Jump to latest").fetchSemanticsNodes().let { assertTrue(it.isEmpty()) }
    }

    // behavior: Conversation.releasesOnScrollUp
    @Test
    fun scrollingUpLetsGoAndWhatArrivesDoesNotMoveTheReader() = runComposeUiTest {
        val feed = Feed(100)
        showFeed(feed)
        scrollBack(by = 60f)
        assertEquals(listOf(false), feed.reported)
        onNodeWithText("Message 99").assertExists()
        val read = topOf("Message 97")

        // The newest message, still partly in view, grows, and others come.
        feed.grown = 80
        waitForIdle()
        assertEquals(read, topOf("Message 97"), 1f)
        feed.count += 3
        waitForIdle()
        assertEquals(read, topOf("Message 97"), 1f)
        assertEquals(listOf(false), feed.reported)
    }

    // behavior: Conversation.jumpsToLatest
    @Test
    fun aControlLeadsBackToTheNewestMessage() = runComposeUiTest {
        val feed = Feed()
        showFeed(feed, Input.Pointer)
        onNodeWithText("Jump to latest").assertDoesNotExist()
        scrollBack()
        scrollBack()
        onNodeWithText("Message 999").assertDoesNotExist()

        onNodeWithText("Jump to latest").performSemanticsAction(SemanticsActions.RequestFocus)
        onNodeWithText("Jump to latest").performClick()
        waitForIdle()
        onNodeWithText("Message 999").assertExists()
        onNodeWithText("Jump to latest").assertDoesNotExist()
        assertEquals(1, feed.jumps)
        assertEquals(listOf(false, true), feed.reported)
        // The control that had the focus is gone; the feed it led through has it.
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.Focused, true)).assertExists()

        // It follows again.
        feed.count++
        waitForIdle()
        onNodeWithText("Message 1000").assertExists()
    }

    // behavior: Conversation.windowsLongFeed
    @Test
    fun aLongFeedComposesOnlyTheMessagesNearThoseInView() = runComposeUiTest {
        val feed = Feed(10_000)
        showFeed(feed)
        assertTrue(9_999 in feed.composed)
        assertTrue(feed.composed.size < 40, "composed ${feed.composed.size}")
        scrollBack()
        assertTrue(feed.composed.size < 60, "composed ${feed.composed.size}")
    }

    @Test
    fun theAppCanHaveTheFeedFollowOrNot() = runComposeUiTest {
        val feed = Feed(100).apply { atBottom = false }
        showFeed(feed)
        onNodeWithText("Jump to latest").assertExists()
        val read = topOf("Message 99")
        feed.count++
        waitForIdle()
        assertEquals(read, topOf("Message 99"), 1f)

        feed.atBottom = true
        waitForIdle()
        onNodeWithText("Message 100").assertExists()
        onNodeWithText("Jump to latest").assertDoesNotExist()
    }

    @Test
    fun onlyAMessageThatArrivesIsAnnounced() = runComposeUiTest {
        var texts by mutableStateOf(listOf("Hello"))
        var streaming by mutableStateOf(false)
        show {
            Conversation("Chat", Modifier.height(300.dp)) {
                texts.forEachIndexed { index, text ->
                    Message(MessageRole.Assistant, text, streaming = streaming && index == texts.lastIndex)
                }
            }
        }
        val announced = SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite)
        waitForIdle()
        onNode(announced).assertDoesNotExist()
        streaming = true
        texts = texts + "Sure"
        waitForIdle()
        onNode(announced).assertDoesNotExist()
        streaming = false
        waitForIdle()
        onNode(announced).assertExists()
    }

    // behavior: Message.animatesStreaming
    @Test
    fun aCursorPulsesAtTheEndOfAMessageThatIsStillComing() = runComposeUiTest {
        var streaming by mutableStateOf(true)
        // The test's clock would otherwise stop what never ends.
        mainClock.autoAdvance = false
        show(motion = MotionPreference.Standard) {
            Box(Modifier.testTag("message")) { Message(MessageRole.Assistant, "Working", streaming = streaming) }
        }
        fun shot() = onNodeWithTag("message").captureToImage().toPixelMap().buffer.toList()
        mainClock.advanceTimeByFrame()
        mainClock.advanceTimeByFrame()
        val bright = shot()
        mainClock.advanceTimeBy(DefaultTheme.motion.durationPulse / 2L)
        val dimmer = shot()
        assertNotEquals(bright, dimmer)

        // No part of the text, and gone with the last word.
        onNodeWithText("Working").assertExists()
        streaming = false
        mainClock.advanceTimeByFrame()
        mainClock.advanceTimeByFrame()
        val whole = shot()
        assertNotEquals(dimmer, whole)
        mainClock.advanceTimeBy(300)
        assertEquals(whole, shot())
    }

    @Test
    fun theCursorIsStillWhenLessMotionIsAskedFor() = runComposeUiTest {
        mainClock.autoAdvance = false
        show { Box(Modifier.testTag("message")) { Message(MessageRole.Assistant, "Working", streaming = true) } }
        fun shot() = onNodeWithTag("message").captureToImage().toPixelMap().buffer.toList()
        mainClock.advanceTimeByFrame()
        mainClock.advanceTimeByFrame()
        val first = shot()
        mainClock.advanceTimeBy(700)
        assertEquals(first, shot())
    }

    private class Prompt {
        var value by mutableStateOf("")
        val triggers = mutableListOf<Pair<String, String>>()
        val sent = mutableListOf<String>()
    }

    private fun ComposeUiTest.showPrompt(prompt: Prompt, input: Input) = show(input) {
        PromptInput(
            label = "Prompt",
            value = prompt.value,
            onValueChange = { prompt.value = it },
            onSubmit = { prompt.sent += it },
            onTrigger = { trigger, query -> prompt.triggers += trigger to query },
        )
    }

    // behavior: PromptInput.entersText
    @Test
    fun enterSubmitsWithAPointerAndStartsALineWithShiftOrOnTouch() {
        runComposeUiTest {
            val prompt = Prompt()
            showPrompt(prompt, Input.Pointer)
            val field = onNode(hasSetTextAction())
            field.performTextInput("Hi")
            field.performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.Enter) } }
            assertEquals("Hi\n", prompt.value)
            assertTrue(prompt.sent.isEmpty())
            field.performKeyInput { pressKey(Key.Enter) }
            assertEquals(listOf("Hi\n"), prompt.sent)
            assertEquals("Hi\n", prompt.value)
        }
        runComposeUiTest {
            val prompt = Prompt()
            showPrompt(prompt, Input.Touch)
            val field = onNode(hasSetTextAction())
            field.performTextInput("Hi")
            field.performKeyInput { pressKey(Key.Enter) }
            assertEquals("Hi\n", prompt.value)
            assertTrue(prompt.sent.isEmpty())
        }
    }

    @Test
    fun theEnterThatEndsACompositionSubmitsNothing() = runComposeUiTest {
        val keyboard = InputMethod()
        val prompt = Prompt()
        show(Input.Pointer) {
            keyboard.Host {
                PromptInput("Prompt", prompt.value, onValueChange = { prompt.value = it }, onSubmit = { prompt.sent += it })
            }
        }
        val field = onNode(hasSetTextAction())
        field.performClick()
        runOnIdle { keyboard.compose("한글") }
        field.performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals("한글", prompt.value)
        assertTrue(prompt.sent.isEmpty())
        // The composition ends with the text it had, and the next Enter is the prompt's.
        runOnIdle { keyboard.finish() }
        field.performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals(listOf("한글"), prompt.sent)
    }

    // behavior: PromptInput.growsWithText
    @Test
    fun theFieldGrowsWithItsTextAndThenScrolls() = runComposeUiTest {
        val prompt = Prompt()
        showPrompt(prompt, Input.Pointer)
        fun height() = onNode(hasSetTextAction()).getUnclippedBoundsInRoot().let { (it.bottom - it.top).value }
        val empty = height()
        prompt.value = "1\n2\n3\n4\n5"
        waitForIdle()
        val five = height()
        assertTrue(five > empty * 1.5f, "$empty to $five")
        prompt.value = List(8) { "$it" }.joinToString("\n")
        waitForIdle()
        val eight = height()
        assertTrue(eight > five)
        prompt.value = List(40) { "$it" }.joinToString("\n")
        waitForIdle()
        assertEquals(eight, height(), 1f)
    }

    @Test
    fun theButtonIsAtTheEndEdgeAndTheModelHasTheWidthLeft() = runComposeUiTest {
        var models by mutableStateOf(emptyList<PromptOption>())
        show {
            PromptInput("Prompt", "Hi", models = models, model = "m", onModelChange = {}, onSubmit = {})
        }
        val alone = onNodeWithText("Send").getUnclippedBoundsInRoot()
        models = listOf(PromptOption("m", "Model"))
        waitForIdle()
        assertEquals(alone, onNodeWithText("Send").getUnclippedBoundsInRoot())

        val long = "A model with a name " + "that goes on ".repeat(10)
        models = listOf(PromptOption("m", long))
        waitForIdle()
        assertEquals(alone, onNodeWithText("Send").getUnclippedBoundsInRoot())
        assertTrue(alone.left - onNodeWithText(long).getUnclippedBoundsInRoot().right < 24.dp)
    }

    // behavior: PromptInput.reportsTriggers
    @Test
    fun aTriggerAtTheStartOfTheWordBeforeTheCaretIsReported() = runComposeUiTest {
        val prompt = Prompt()
        showPrompt(prompt, Input.Pointer)
        val field = onNode(hasSetTextAction())
        field.performTextInput("mail me@home ")
        assertTrue(prompt.triggers.isEmpty())
        field.performTextInput("@")
        field.performTextInput("a")
        field.performTextInput("n")
        assertEquals(listOf("@" to "", "@" to "a", "@" to "an"), prompt.triggers)
        prompt.triggers.clear()
        // The word the caret is in, not the last one of the text.
        field.performTextInput(" x")
        field.performKeyInput { pressKey(Key.MoveHome) }
        field.performTextInput("/")
        assertEquals(listOf("/" to ""), prompt.triggers)
    }

    // behavior: Reasoning.countsElapsed
    @Test
    fun theSecondsAreCountedWhileItReasonsAndKeptAfter() = runComposeUiTest {
        var streaming by mutableStateOf(true)
        var duration by mutableStateOf<Long?>(null)
        show { Reasoning(steps = emptyList(), streaming = streaming, durationMs = duration) }
        mainClock.autoAdvance = false
        mainClock.advanceTimeBy(3_100)
        onNodeWithText("3s", substring = true, useUnmergedTree = true).assertExists()
        streaming = false
        mainClock.advanceTimeBy(5_000)
        onNodeWithText("3s", substring = true, useUnmergedTree = true).assertExists()
        // What the app measured itself wins.
        duration = 1200
        mainClock.advanceTimeBy(100)
        onNodeWithText("3s", useUnmergedTree = true).assertDoesNotExist()
        onNodeWithText(formatDurationMs(1200), useUnmergedTree = true).assertExists()
    }

    private val source = SourceItem("s", "Compose layouts", domain = "example.com", snippet = "How a layout is measured.")
    private val citation = "1, Compose layouts, example.com"

    // behavior: Sources.previewsCitation
    @Test
    fun aCitationShowsItsSourceOnHoverFocusAndLongPress() {
        runComposeUiTest {
            var selected = 0
            show(Input.Pointer) { Sources("Sources", listOf(source), onSelect = { selected++ }) }
            onNodeWithText("How a layout is measured.").assertDoesNotExist()
            onNodeWithContentDescription(citation).performMouseInput { moveTo(center) }
            mainClock.advanceTimeBy(DefaultTheme.motion.durationTooltipDelay + 100L)
            onNodeWithText("How a layout is measured.").assertExists()
            onNodeWithContentDescription(citation).performMouseInput { moveTo(center.copy(y = 600f)) }
            mainClock.advanceTimeBy(DefaultTheme.motion.durationTooltipDelay + 100L)
            onNodeWithText("How a layout is measured.").assertDoesNotExist()

            onNodeWithContentDescription(citation).performSemanticsAction(SemanticsActions.RequestFocus)
            waitForIdle()
            onNodeWithText("How a layout is measured.").assertExists()
            onNodeWithContentDescription(citation).performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            onNodeWithText("How a layout is measured.").assertDoesNotExist()
            assertEquals(0, selected)
        }
        runComposeUiTest {
            var selected = 0
            show(Input.Touch) { Sources("Sources", listOf(source), onSelect = { selected++ }) }
            onNodeWithContentDescription(citation).performTouchInput { longClick() }
            waitForIdle()
            onNodeWithText("How a layout is measured.").assertExists()
            assertEquals(0, selected)
        }
        runComposeUiTest {
            var selected = 0
            show(Input.Touch) { Sources("Sources", listOf(source), onSelect = { selected++ }) }
            onNodeWithContentDescription(citation).performClick()
            waitForIdle()
            assertEquals(1, selected)
            onNodeWithText("How a layout is measured.").assertDoesNotExist()
        }
    }

    @Test
    fun aToolCallAndAnApprovalSayTheirStatusInTheAppsLanguage() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch, motion = MotionPreference.Reduced) {
                Labels(ComponentLabels(approved = "승인됨", riskHigh = "높은 위험")) {
                    Box { AgentApproval("Send", status = AgentApprovalStatus.Approved, tone = AgentApprovalTone.High) }
                }
            }
        }
        onNodeWithText("승인됨").assertExists()
        onNodeWithText("높은 위험").assertExists()
    }
}
