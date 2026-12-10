package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import kotlinx.coroutines.delay

enum class CopyButtonVariant { Secondary, Ghost }
enum class CopyButtonSize { Sm, Md }

@Composable
fun CopyButton(
    value: String,
    label: String = LocalLabels.current.copy,
    copiedLabel: String = LocalLabels.current.copied,
    variant: CopyButtonVariant = LocalComponentDefaults.current.copyButton.variant ?: CopyButtonVariant.Secondary,
    size: CopyButtonSize = LocalComponentDefaults.current.copyButton.size ?: CopyButtonSize.Md,
    enabled: Boolean = true,
    copiedDuration: Long = 2000L,
    onCopy: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(copied, copiedDuration) {
        if (copied) {
            delay(copiedDuration)
            copied = false
        }
    }

    Button(
        label = if (copied) copiedLabel else label,
        variant = if (variant == CopyButtonVariant.Ghost) ButtonVariant.Ghost else ButtonVariant.Secondary,
        size = if (size == CopyButtonSize.Sm) ControlSize.Sm else ControlSize.Md,
        enabled = enabled,
        iconStart = if (copied) IconName.Check else IconName.Copy,
        onClick = {
            if (enabled) {
                clipboard.setText(AnnotatedString(value))
                copied = true
                onCopy?.invoke(value)
            }
        },
        modifier = modifier,
    )
}
