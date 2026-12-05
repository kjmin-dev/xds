package acme.ui

import acme.tokens.Radius
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType

/** Codes stay strings so a leading zero survives both typing and autofill. */
@Composable
fun PinInput(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    onComplete: ((String) -> Unit)? = null,
    length: Int = 6,
    type: PinInputType = PinInputType.Numeric,
    mask: Boolean = false,
    otp: Boolean = true,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
) {
    require(length in 1..32)
    FieldFrame(
        label,
        value,
        { text ->
            val filtered =
                text.filter {
                    it in '0'..'9' ||
                        type == PinInputType.Alphanumeric && (it in 'a'..'z' || it in 'A'..'Z')
                }
            // Drop single-character insertions into an already-full code instead of truncating the end.
            if (value.length == length && isSingleCharInsert(value, filtered)) return@FieldFrame
            val next = filtered.take(length)
            if (next != value) {
                onValueChange(next)
                if (next.length == length) onComplete?.invoke(next)
            }
        },
        modifier,
        labelShown = true,
        shape = RoundedCornerShape(Radius.md),
        description = description,
        error = error,
        placeholder = null,
        enabled = enabled,
        secure = mask,
        keyboardOptions =
            KeyboardOptions(
                autoCorrectEnabled = false,
                keyboardType =
                    when {
                        type == PinInputType.Numeric && mask -> KeyboardType.NumberPassword
                        type == PinInputType.Numeric -> KeyboardType.Number
                        mask -> KeyboardType.Password
                        else -> KeyboardType.Ascii
                    },
            ),
        onSubmit = null,
        leading = null,
        trailing = null,
        multiline = false,
        rows = 1,
        maxLength = null,
        inputModifier =
            if (otp) Modifier.semantics { contentType = ContentType.SmsOtpCode } else Modifier,
    )
}

enum class PinInputType {
    Numeric,
    Alphanumeric,
}

private fun isSingleCharInsert(previous: String, next: String): Boolean {
    if (next.length != previous.length + 1) return false
    var i = 0
    while (i < previous.length && previous[i] == next[i]) i++
    while (i < previous.length && previous[i] == next[i + 1]) i++
    return i == previous.length
}
