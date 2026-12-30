package acme.ui

import acme.tokens.Mode
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.Clipboard
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.NativeClipboard
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.Transferable
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class CodeBlockTest {
    // behavior: CodeBlock.highlightsCode
    @Test
    fun the_parts_of_code_are_found_as_in_the_cases_every_client_is_held_to() {
        val cases = Json.parseToJsonElement(File("../../design/language-cases.json").readText())
            .jsonObject.getValue("cases").jsonArray
        for (case in cases.map { it.jsonObject }) {
            val code = case.getValue("code").jsonPrimitive.content
            val language = case.getValue("language").jsonPrimitive.content
            val expected = case.getValue("tokens").jsonArray.map { token ->
                token.jsonArray.map { it.jsonPrimitive.content }
            }
            val found = codeTokens(code, language).map {
                listOf(it.kind.name.lowercase(), code.substring(it.start, it.end))
            }
            assertEquals(expected, found, "$language: $code")
        }
    }

    private class Copied : Clipboard {
        var text: String? = null
        override suspend fun getClipEntry(): ClipEntry? = null
        override suspend fun setClipEntry(clipEntry: ClipEntry?) {
            text = (clipEntry?.nativeClipEntry as? Transferable)?.getTransferData(DataFlavor.stringFlavor) as String?
        }
        override val nativeClipboard: NativeClipboard get() = error("unused")
    }

    /** What is copied after the pointer is dragged from the start of [text] to its end. */
    private fun ComposeUiTest.selected(text: String, content: @Composable () -> Unit): String? {
        val copied = Copied()
        setContent {
            AcmeTheme(Mode.Light) {
                androidx.compose.runtime.CompositionLocalProvider(LocalClipboard provides copied) {
                    Box(Modifier.width(360.dp)) { content() }
                }
            }
        }
        onNodeWithText(text).performMouseInput {
            moveTo(Offset(1f, 4f))
            press()
            moveTo(Offset(width / 2f, height / 2f))
            moveTo(Offset(width - 1f, height - 4f))
            release()
        }
        val copy = if (System.getProperty("os.name").startsWith("Mac")) Key.MetaLeft else Key.CtrlLeft
        onRoot().performKeyInput { withKeyDown(copy) { pressKey(Key.C) } }
        waitForIdle()
        return copied.text
    }

    // behavior: CodeBlock.selectsText
    @Test
    fun the_code_is_selected_over_its_lines_without_their_numbers() = runComposeUiTest {
        val code = "let a = 1\nlet b = 2"
        assertEquals(code, selected(code) { CodeBlock(code, language = "js", showLineNumbers = true) })
    }

    // behavior: Message.selectsText
    @Test
    fun the_text_of_a_message_is_selected() = runComposeUiTest {
        val text = "Two of the checks failed."
        assertEquals(text, selected(text) { Message(MessageRole.Assistant, text) })
    }
}
