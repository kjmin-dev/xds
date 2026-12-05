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
            val next =
                text
                    .filter {
                        it in '0'..'9' ||
                            type == PinInputType.Alphanumeric && (it in 'a'..'z' || it in 'A'..'Z')
                    }
                    .take(length)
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
                keyboardType =
                    if (type == PinInputType.Numeric) KeyboardType.NumberPassword
                    else KeyboardType.Ascii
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
