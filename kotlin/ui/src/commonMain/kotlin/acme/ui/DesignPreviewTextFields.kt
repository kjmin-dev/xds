package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun TextFieldsSection() {
    Section("Text fields") {
        var email by remember { mutableStateOf("") }
        TextField(
            label = "Email",
            value = email,
            onValueChange = { email = it },
            placeholder = "name@example.com",
            description = "We send the sign-in code to this address.",
        )
        TextField(
            label = "Sign-in code",
            value = "12345",
            onValueChange = {},
            error = "That code is wrong or has expired.",
        )
        TextField(label = "Organization", value = "Acme Inc.", onValueChange = {}, enabled = false)
        TextField(
            label = "Workspace ID",
            value = "ws-7f3a9",
            onValueChange = {},
            description = "Read-only, to select and copy.",
            readOnly = true,
        )

        var query by remember { mutableStateOf("") }
        TextField(
            label = "Search",
            value = query,
            onValueChange = { query = it },
            placeholder = "People and reports",
            leading = { Icon(IconName.Search) },
        )
        var weight by remember { mutableStateOf("72") }
        TextField(
            label = "Weight",
            value = weight,
            onValueChange = { weight = it },
            trailing = { Text("kg", tone = TextTone.Inherit) },
        )
        var password by remember { mutableStateOf("correct horse") }
        var revealed by remember { mutableStateOf(false) }
        TextField(
            label = "Password",
            value = password,
            onValueChange = { password = it },
            secure = !revealed,
            leading = { Icon(IconName.Lock) },
            trailing = {
                Button(
                    label = if (revealed) "Hide" else "Show",
                    onClick = { revealed = !revealed },
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                )
            },
        )

        var about by remember { mutableStateOf("Keeps the design tokens in order, and the weekly report on time.") }
        TextField(
            label = "About you",
            value = about,
            onValueChange = { about = it },
            description = "Shown on your profile.",
            multiline = true,
            maxLength = 80,
        )
        var note by remember { mutableStateOf("") }
        TextField(
            label = "Note",
            value = note,
            onValueChange = { note = it },
            placeholder = "What should the team know?",
            leading = { Icon(IconName.Pencil) },
            multiline = true,
            rows = 2,
        )
        var handle by remember { mutableStateOf("minjun.kim.design") }
        TextField(
            label = "Handle",
            value = handle,
            onValueChange = { handle = it },
            error = "Handles have letters and numbers only.",
            maxLength = 20,
        )

        // Empty, with a value and its clear control, and disabled.
        var people by remember { mutableStateOf("") }
        SearchField(label = "Search people", value = people, onValueChange = { people = it }, placeholder = "Search people")
        var files by remember { mutableStateOf("Quarterly report") }
        SearchField(label = "Search files", value = files, onValueChange = { files = it }, onSubmit = {})
        SearchField(
            label = "Search the archive",
            value = "",
            onValueChange = {},
            placeholder = "Unavailable offline",
            enabled = false,
        )
    }
}
