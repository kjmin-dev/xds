package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.platform.InterceptPlatformTextInput
import androidx.compose.ui.platform.PlatformTextInputMethodRequest
import androidx.compose.ui.text.input.FinishComposingTextCommand
import androidx.compose.ui.text.input.SetComposingTextCommand

/**
 * Types in the field that has the focus as an input method does, whose text is not settled until
 * its composition ends. The test API types settled text alone.
 */
@OptIn(ExperimentalComposeUiApi::class)
internal class InputMethod {
    private lateinit var field: PlatformTextInputMethodRequest

    @Composable
    fun Host(content: @Composable () -> Unit) = InterceptPlatformTextInput(
        { request, next ->
            field = request
            next.startInputMethod(request)
        },
        content,
    )

    fun compose(text: String) = field.onEditCommand(listOf(SetComposingTextCommand(text, 1)))

    fun finish() = field.onEditCommand(listOf(FinishComposingTextCommand()))
}
