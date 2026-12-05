package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun PinInputSection() {
    Section("PinInput") {
        var value by remember { mutableStateOf("") }
        PinInput(
            "Verification code",
            value,
            { value = it },
            description = "Enter the six-digit code.",
        )
        PinInput("Private code", "0123", {}, length = 4, mask = true, otp = false)
        PinInput(
            "Recovery code",
            "A0B1",
            {},
            length = 4,
            type = PinInputType.Alphanumeric,
            error = "This code has expired.",
        )
        PinInput("Locked code", "123456", {}, enabled = false)
    }
}
