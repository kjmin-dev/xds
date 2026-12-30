package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.Mode
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.Clipboard
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.NativeClipboard
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performFirstLinkClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.Transferable
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

private const val Markdown = """## What failed

Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

3. `build`, on ~~Tuesday~~ today
4. `test`
   - in Safari

> Try it again.

```sh
pnpm test
```

| Check | Time |
| --- | --: |
| build | 12 |

---

<img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))"""

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class MessageMarkdownTest {
    private fun json(vararg fields: Pair<String, JsonElement?>) =
        JsonObject(fields.mapNotNull { (key, value) -> value?.let { key to it } }.toMap())

    private fun json(text: String) = JsonPrimitive(text)

    private fun json(runs: List<MarkdownRun>) = JsonArray(
        runs.map { run ->
            fun on(value: Boolean) = if (value) JsonPrimitive(true) else null
            json(
                "text" to json(run.text),
                "bold" to on(run.bold),
                "italic" to on(run.italic),
                "strike" to on(run.strike),
                "code" to on(run.code),
                "href" to run.href?.let(::json),
            )
        },
    )

    /** The blocks as `design/markdown-cases.json` writes them. */
    private fun written(blocks: List<MarkdownBlock>): JsonArray = JsonArray(
        blocks.map { block ->
            fun texts(all: List<String>) = JsonArray(all.map(::json))
            when (block) {
                is MarkdownBlock.Paragraph -> json("type" to json("paragraph"), "runs" to json(block.runs))
                is MarkdownBlock.Heading -> json(
                    "type" to json("heading"),
                    "level" to JsonPrimitive(block.level),
                    "runs" to json(block.runs),
                )
                is MarkdownBlock.Code -> json(
                    "type" to json("code"),
                    "language" to block.language?.let(::json),
                    "text" to json(block.text),
                )
                is MarkdownBlock.Quote -> json("type" to json("quote"), "blocks" to written(block.blocks))
                is MarkdownBlock.Items -> json(
                    "type" to json("list"),
                    "start" to block.start?.let(::JsonPrimitive),
                    "items" to JsonArray(block.items.map(::written)),
                )
                MarkdownBlock.Rule -> json("type" to json("rule"))
                is MarkdownBlock.Grid -> json(
                    "type" to json("table"),
                    "align" to texts(block.ends.map { if (it) "end" else "start" }),
                    "header" to texts(block.header),
                    "rows" to JsonArray(block.rows.map(::texts)),
                )
            }
        },
    )

    // behavior: Message.drawsMarkdown
    @Test
    fun the_blocks_of_a_message_are_those_of_the_cases_every_client_is_held_to() {
        val cases = Json.parseToJsonElement(File("../../design/markdown-cases.json").readText())
            .jsonObject.getValue("cases").jsonArray
        for (case in cases.map { it.jsonObject }) {
            val name = case.getValue("name").jsonPrimitive.content
            val blocks = markdownBlocks(case.getValue("markdown").jsonPrimitive.content)
            assertEquals(case.getValue("blocks").jsonArray, written(blocks), name)
            assertEquals(case.getValue("text").jsonPrimitive.content, markdownText(blocks), name)
        }
    }

    // behavior: Message.opensSafeLinks
    @Test
    fun no_address_runs_a_script_whatever_it_is_written_as() {
        for (
        text in listOf(
            "[a](javascript:alert(1))", "[a](JavaScript:alert)", "[a](\tjavascript:alert)", "[a](data:text/html,x)",
            "[a](file:///etc/passwd)", "[a](//evil.example)", "[a](/admin)", "<javascript:alert(1)>",
            "![a](data:image/png;base64,x)",
        )
        ) {
            val (runs) = markdownBlocks(text).single() as MarkdownBlock.Paragraph
            assertTrue(runs.all { it.href == null }, text)
        }
    }

    private fun depth(blocks: List<MarkdownBlock>): Int = blocks.maxOfOrNull { block ->
        when (block) {
            is MarkdownBlock.Quote -> 1 + depth(block.blocks)
            is MarkdownBlock.Items -> 1 + block.items.maxOf(::depth)
            else -> 0
        }
    } ?: 0

    @Test
    fun what_no_person_writes_is_read_in_no_time_and_no_deeper_than_it_can_be_drawn() {
        val took = measureTime {
            for (piece in listOf("*a ", "`a ``b ", "[", ">", "**__", "- ", "|-", "# ", "[a](", "~~a ", "1. ")) {
                assertTrue(depth(markdownBlocks(piece.repeat(20_000))) <= 8, piece)
            }
            fun many(piece: String) = piece.repeat(20_000)
            for (
            text in listOf(
                "```${many("a")}`", "```${many(" ")}`", "${many("~")}a`", "` ${many("a")}`", "|\n-${many(" ")}x",
                "${many("|a")}\n${many("|-")}\n${many("|\n")}",
            )
            ) {
                assertTrue(markdownBlocks(text).isNotEmpty())
            }
        }
        assertTrue(took < 3.seconds, "it took $took")
    }

    private fun ComposeUiTest.show(content: @Composable () -> Unit) = setContent {
        AcmeTheme(Mode.Light) { Box(Modifier.width(360.dp).testTag("root")) { content() } }
    }

    private fun ComposeUiTest.shown(text: String): AnnotatedString =
        onNodeWithText(text).fetchSemanticsNode().config[SemanticsProperties.Text].single()

    private fun AnnotatedString.look(piece: String): SpanStyle {
        val start = text.indexOf(piece)
        return spanStyles.filter { it.start <= start && start + piece.length <= it.end }
            .fold(SpanStyle()) { all, one -> all.merge(one.item) }
    }

    private fun AnnotatedString.links() = getLinkAnnotations(0, length).map { link ->
        text.substring(link.start, link.end) to (link.item as LinkAnnotation.Url).url
    }

    // behavior: Message.drawsMarkdown
    @Test
    fun in_markdown_each_block_and_mark_is_drawn_as_what_it_stands_for() = runComposeUiTest {
        show { Message(MessageRole.Assistant, Markdown, markdown = true) }
        val headings = onAllNodes(isHeading()).fetchSemanticsNodes().map { it.config[SemanticsProperties.Text].single().text }
        // The author, the message's own and the columns of its table.
        assertEquals(listOf("Assistant", "What failed", "Check", "Time"), headings)
        // The pieces of a paragraph are one text.
        val line = shown("Two checks failed in the web suite:")
        assertEquals(DefaultTheme.typography.bodyStrong.fontWeight, line.look("failed").fontWeight)
        assertEquals(FontStyle.Italic, line.look("web").fontStyle)
        val item = shown("build, on Tuesday today")
        assertEquals(FontFamily.Monospace, item.look("build").fontFamily)
        assertEquals(TextDecoration.LineThrough, item.look("Tuesday").textDecoration)
        for (text in listOf("3.", "4.", "in Safari", "Try it again.", "SH", "pnpm test", "12", "<img src=x> A chart no")) {
            onNodeWithText(text).assertExists()
        }
        // A list in a list is further in, and the dot before it says nothing.
        fun left(text: String) = onNodeWithText(text).fetchSemanticsNode().boundsInRoot.left
        assertTrue(left("in Safari") > left("test"))
        onAllNodesWithText("•").assertCountEquals(0)
        onNodeWithContentDescription("Check, Time").assertExists()
    }

    @Test
    fun without_it_the_marks_are_drawn_as_they_are_written() = runComposeUiTest {
        show { Message(MessageRole.User, "**as** written") }
        onNodeWithText("**as** written").assertExists()
    }

    private class Opened : UriHandler {
        val all = mutableListOf<String>()
        override fun openUri(uri: String) {
            all += uri
            // As Android does where no app takes the address.
            throw IllegalArgumentException("Can't open $uri.")
        }
    }

    // behavior: Message.opensSafeLinks
    @Test
    fun a_link_opens_a_safe_address_alone_in_the_app_where_it_asks_for_it() = runComposeUiTest {
        val system = Opened()
        val pressed = mutableListOf<String>()
        var asks by mutableStateOf(true)
        show {
            CompositionLocalProvider(LocalUriHandler provides system) {
                Message(
                    MessageRole.Assistant,
                    Markdown,
                    markdown = true,
                    onLinkPress = if (asks) { href -> pressed += href } else null,
                )
            }
        }
        val paragraph = "Two checks failed in the web suite:"
        assertEquals(listOf("the web suite" to "https://xds.dev/runs/1"), shown(paragraph).links())
        val last = "<img src=x> A chart no"
        assertEquals(listOf("A chart" to "https://xds.dev/chart.png"), shown(last).links())
        onNodeWithText(paragraph).performFirstLinkClick()
        assertEquals(listOf("https://xds.dev/runs/1"), pressed)
        assertEquals(emptyList(), system.all)
        asks = false
        waitForIdle()
        onNodeWithText(last).performFirstLinkClick()
        assertEquals(listOf("https://xds.dev/runs/1"), pressed)
        assertEquals(listOf("https://xds.dev/chart.png"), system.all)
        // The keys reach it too, after what holds the selection, and a ring says so.
        fun shot() = onNodeWithText(paragraph).captureToImage().toPixelMap().buffer.toList()
        val before = shot()
        onRoot().performKeyInput {
            pressKey(Key.Tab)
            pressKey(Key.Tab)
        }
        waitForIdle()
        assertNotEquals(before, shot())
        onRoot().performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals("https://xds.dev/runs/1", system.all.last())
    }

    // behavior: Message.drawsMarkdown
    @Test
    fun a_message_in_markdown_streams_in_with_its_cursor_at_the_end() = runComposeUiTest {
        var content by mutableStateOf("# Plan\n\n- Read the **first")
        var streaming by mutableStateOf(true)
        mainClock.autoAdvance = false
        show { Message(MessageRole.Assistant, content, markdown = true, streaming = streaming) }
        fun height(): Float {
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            return onNodeWithTag("root").fetchSemanticsNode().size.height.toFloat()
        }
        // A mark that is still open is text, and the cursor takes no line of its own after it.
        val arriving = height()
        onNodeWithText("Read the **first").assertExists()
        streaming = false
        assertEquals(arriving, height())
        // After code it has one.
        content = "# Plan\n\n```ts\nconst"
        val whole = height()
        streaming = true
        assertTrue(height() > whole)
    }

    private class Copied : Clipboard {
        var text: String? = null
        override suspend fun getClipEntry(): ClipEntry? = null
        override suspend fun setClipEntry(clipEntry: ClipEntry?) {
            text = (clipEntry?.nativeClipEntry as? Transferable)?.getTransferData(DataFlavor.stringFlavor) as String?
        }
        override val nativeClipboard: NativeClipboard get() = error("unused")
    }

    // behavior: Message.selectsText
    @Test
    fun a_selection_goes_over_its_blocks_without_the_marks_of_a_list() = runComposeUiTest {
        val copied = Copied()
        show {
            CompositionLocalProvider(LocalClipboard provides copied) {
                Message(MessageRole.Assistant, "# Plan\n\nRead **it**.\n\n1. Then\n2. Done", markdown = true)
            }
        }
        val first = onNodeWithText("Plan").fetchSemanticsNode().boundsInRoot
        val last = onNodeWithText("Done").fetchSemanticsNode().boundsInRoot
        onRoot().performMouseInput {
            moveTo(first.topLeft + Offset(1f, 4f))
            press()
            moveTo(first.center)
            moveTo(last.bottomRight - Offset(1f, 4f))
            release()
        }
        val copy = if (System.getProperty("os.name").startsWith("Mac")) Key.MetaLeft else Key.CtrlLeft
        onRoot().performKeyInput { withKeyDown(copy) { pressKey(Key.C) } }
        waitForIdle()
        assertEquals("Plan\nRead it.\nThen\nDone", copied.text)
    }
}
