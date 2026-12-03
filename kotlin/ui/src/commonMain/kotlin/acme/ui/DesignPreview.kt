// The design preview: every token and every component in every variant and state. The home
// screen links here; the web app has the same page at `/design`, and the GPUI desktop app opens
// it with `acme --design`.

package acme.ui

import acme.tokens.IconName
import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.LocalTheme
import acme.tokens.Mode
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Sizes
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.FlowRowScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.DrawStyle
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.datetime.LocalDate

/**
 * The first word of every component color group. Those colors are shown by the components that
 * use them, so the color list leaves them out.
 */
private val ComponentColorGroups = setOf(
    "button", "field", "badge", "banner", "card", "switch", "checkbox", "radio", "segmented",
    "chip", "tabs", "menu", "dialog", "toast", "tooltip", "skeleton", "thumbnail", "sidebar",
    "empty", "accordion", "avatar", "progress", "slider", "list", "top", "tab", "sheet", "scrim",
    "date", "link", "breadcrumb", "pagination", "popover", "table",
)

// The preview has to work without a network, so the picture it shows is part of the code: a
// 64-pixel PNG as a data URI, which Coil decodes like a downloaded one.
private const val SamplePicture = "data:image/png;base64," +
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAC+klEQVR42u2ZLZOrMBSG+TlXVlYikcjIyMgjIyOPPDIS" +
    "iURGRiKRSCQSGde7HbY7vbvLZ9KG3unM4zrlvA85CSEkFytfmuQtEFvAWfnSvAUOIKBemrdAEGpybek6c+mtayvXFFsE" +
    "jIqJxUtvL679ydXELl8hGYyKhWv0ZWh+Tf9JXzuL8xeJJuBqWkh/cxhmHaIJXIZ6Of2tlw4n4JpiZfqRweDBBDqzScA1" +
    "xbEE1vfPYheFF+gqpSUIxk9n9ud05XRmgnEtoatuAlvSXwV6OynQVyogCPCV+yenM0OAvlKr1p9/RsBMVQwm0JUqy/hU" +
    "9HuyjA+t3TaJm3JGAP3pSjVz438ZipQP/YZBGCxNlQ4jsPLe35MzWNs/nZ0pHUAAAbamHyHSywJD0xt6rMCm5vnWSIvp" +
    "h7qYr+4rUCi5L/1IqSd3RK5veqMXA/gKABc+AsBFX9FQl66zo4nrG9fZoS5XBki6Cn1gOfcRYDn3DJB0JfqQpl4Caco9" +
    "A/gK7FhAvz3UIgsEaKG4AlKAj4AUEFmgQuUjUKGKLOAzj/1n8FWgLcmT3c+yQkn/6gEE2pLE9seZ4CJI6aQtKAib1tMs" +
    "46HqBhNoCwIO67YPELBoSIG2oBJVnk+208dPJaqwFQMLjBhEBMmZyPMrnAkEaRAfUeshAs8kaQp6ad4C/5lArUlLJYUU" +
    "DMYZPCIYSCG1VLUOLqDJH0MohVx/sCWFNIRBSvsKlApnFv6Fo6FcfPzdX0DvwxCx3OuN/vZOIwzR7hg7BQjU7uOgXw99" +
    "CdROgVrrrXAGoaLfwxnsCLNNwBJ5vsUvzu+PEo8SeHT6fQ5J9M7x7KWkJr0GJeRz0o8oIVcGWyVQKnpm+s9zX0XBBPJM" +
    "PF8gz8QqAUt6HgT1/PQjCGox3rLAOeWxBM4p9xUgwFjpPz9DAXoJBNnteO6UFgWKKQzquOlHDOqZkHMC0fvnrotmBLCY" +
    "Arg8ggBwORMyMVhMkWXiCAJZJmZCzglEXEC/LaY7BY6Q/jaPJ0P+BUIkpe4e8D4dAAAAAElFTkSuQmCC"

// A source that never loads: it is a data URI as well, but what it holds is not a picture.
private const val BrokenPicture = "data:image/png;base64,bm90IGEgcGljdHVyZQ=="

private val SamplePeople = listOf(
    AvatarPerson("Kim Minjun", SamplePicture),
    AvatarPerson("Lee Seoyeon"),
    AvatarPerson("Park Jihoon", SamplePicture),
    AvatarPerson("Choi Yuna"),
    AvatarPerson("Jung Doyun"),
    AvatarPerson("Han Jiwoo"),
    AvatarPerson("Yoon Seojun"),
)

/**
 * The semantic colors by group, in token order. A group is the first word of the token name:
 * `text-on-accent` is in `text`.
 */
internal fun <T> semanticColorGroups(entries: List<Pair<String, T>>): Map<String, List<Pair<String, T>>> =
    entries
        .groupBy { (name, _) -> name.substringBefore('-') }
        .filterKeys { it !in ComponentColorGroups }

@Composable
private fun textRoles() = listOf(
    "display" to Typography.display,
    "title" to Typography.title,
    "heading" to Typography.heading,
    "body" to Typography.body,
    "body-strong" to Typography.bodyStrong,
    "label" to Typography.label,
    "detail" to Typography.detail,
    "footnote" to Typography.footnote,
)

// The generated tokens list the colors but not these, so they are written out here.
@Composable
private fun spaces() = listOf(
    "0.5" to Space.s0_5, "1" to Space.s1, "1.5" to Space.s1_5, "2" to Space.s2, "2.5" to Space.s2_5,
    "3" to Space.s3, "4" to Space.s4, "5" to Space.s5, "6" to Space.s6, "8" to Space.s8,
    "10" to Space.s10, "12" to Space.s12, "16" to Space.s16,
)
@Composable
private fun radii() = listOf(
    "sm" to Radius.sm, "md" to Radius.md, "lg" to Radius.lg, "xl" to Radius.xl, "full" to Radius.full,
)

/** Shows every token and every component. [onBack] is called by the back mark in its top bar. */
@Composable
fun DesignPreview(onBack: () -> Unit) = DesignPreview(null, null, false, onBack = onBack)

@Composable
fun DesignPreview(
    section: String?,
    glass: String?,
    autoscroll: Boolean,
    sheet: Boolean = false,
    onBack: () -> Unit,
) {
    DesignPreviewScreen(
        onBack = onBack,
        scrolls = true,
        open = if (sheet) PreviewOverlay.Sheet else null,
        from = section,
        glass = glass,
        autoscroll = autoscroll,
    )
}

/** What the preview can start with open, so that it can be drawn into an image open. */
enum class PreviewOverlay { Sheet, Menu, Popover, Select, DatePicker, DateRange, Dialog, Toast }

/**
 * The design preview in the form that draws it into an image, as the library's external check
 * and `./gradlew :ui:renderPreview` do. An app shows [DesignPreview] instead.
 *
 * @param scrolls False lays the whole page out at its full height, for drawing it into one image.
 * @param open The sample overlay to start with open, for the same reason.
 * @param from The section to start at, by the key React Native's preview gives it in `?section=`.
 *   The sections above it are left out, so that one can be drawn at the top of a phone's screen.
 */
@Composable
fun DesignPreviewScreen(onBack: () -> Unit, scrolls: Boolean, open: PreviewOverlay?, from: String? = null, glass: String? = null, autoscroll: Boolean = false) {
    val ambient = LocalMode.current
    // The switch in the top bar pins a mode for this screen only. Until it is used, the screen
    // follows the theme around it.
    var pinned by remember { mutableStateOf<Mode?>(null) }
    val mode = pinned ?: ambient

    AcmeTheme(mode = mode) {
        val colors = LocalColors.current
        Column(
            Modifier
                .fillMaxSize()
                .background(colors.backgroundBase)
                .windowInsetsPadding(WindowInsets.safeDrawing),
        ) {
            TopBar(
                title = "Design system",
                onBack = onBack,
                trailing = {
                    Button(
                        label = if (mode == Mode.Dark) "Switch to light" else "Switch to dark",
                        onClick = { pinned = if (mode == Mode.Dark) Mode.Light else Mode.Dark },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                    )
                },
            )
            if (from == "glass") {
                GlassPreview(glass, autoscroll, open == PreviewOverlay.Sheet, Modifier.weight(1f).fillMaxWidth())
                return@Column
            }
            Column(
                modifier = (if (scrolls) Modifier.weight(1f).verticalScroll(rememberScrollState()) else Modifier)
                    .padding(Space.s4),
                verticalArrangement = Arrangement.spacedBy(Space.s8),
            ) {
                val sections = listOf<Pair<String, @Composable () -> Unit>>(
                    "colors" to { ColorsSection(colors) },
                    "text" to { TypographySection() },
                    "sizes" to { SizesSection(colors) },
                    "icons" to { IconsSection() },
                    "buttons" to { ButtonsSection() },
                    "fields" to { TextFieldsSection() },
                    "selection" to { SelectionSection() },
                    "controls" to {
                        ControlsSection(
                            selectOpen = open == PreviewOverlay.Select,
                            datePickerOpen = open == PreviewOverlay.DatePicker,
                            dateRangeOpen = open == PreviewOverlay.DateRange,
                        )
                    },
                    "chips" to { ChipsSection() },
                    "tabs" to { TabsSection() },
                    "badges" to { BadgesSection(colors) },
                    "banners" to { BannersSection() },
                    "card" to { CardSection(colors) },
                    "media" to { MediaSection() },
                    "list" to { ListSection() },
                    "accordion" to { AccordionSection() },
                    "empty" to { EmptyStateSection() },
                    "navigation" to { NavigationSection(colors, sheetOpen = open == PreviewOverlay.Sheet) },
                    "menu" to { MenuSection(open = open == PreviewOverlay.Menu, popoverOpen = open == PreviewOverlay.Popover) },
                    "dialog" to { DialogSection(open = open == PreviewOverlay.Dialog) },
                    "toast" to { ToastSection(open = open == PreviewOverlay.Toast) },
                    "skeleton" to { SkeletonSection() },
                    "glass" to { Section("Glass") { GlassPreview(null, false, false) } },
                )
                for ((name, section) in sections.dropWhile { from != null && it.first != from }) {
                    key(name) { section() }
                }
            }
        }
    }
}

@Composable
private fun Section(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
        Text(title, style = Typography.title, heading = true)
        content()
    }
}

/** Samples side by side, wrapping onto the next line when the screen is narrow. */
@Composable
private fun Samples(gap: Dp = Space.s2, content: @Composable FlowRowScope.() -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(gap),
        verticalArrangement = Arrangement.spacedBy(Space.s2),
        itemVerticalAlignment = Alignment.CenterVertically,
        content = content,
    )
}

@Composable
private fun ColorsSection(colors: Colors) {
    Section("Colors") {
        // Read from the generated tokens, so a new color appears here without touching this file.
        for ((group, entries) in semanticColorGroups(colors.entries())) {
            Text(group, style = Typography.label, tone = TextTone.Secondary)
            BoxWithConstraints {
                // Two columns on a phone, more where there is room.
                val columns = (maxWidth / 200.dp).toInt().coerceIn(2, 4)
                Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                    for (line in entries.chunked(columns)) {
                        Row {
                            for ((name, color) in line) {
                                Row(
                                    modifier = Modifier.weight(1f),
                                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    val chip = RoundedCornerShape(Radius.sm)
                                    Box(
                                        Modifier
                                            .size(28.dp)
                                            .background(color, chip)
                                            .border(Border.widthThin, colors.borderDefault, chip),
                                    )
                                    Text(name, Modifier.weight(1f), Typography.footnote, TextTone.Secondary)
                                }
                            }
                            // Keeps the cells of a short last line as wide as the others.
                            repeat(columns - line.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TypographySection() {
    Section("Typography") {
        for ((name, style) in textRoles()) {
            Text("$name · 다람쥐 헌 쳇바퀴 Quick fox 123", style = style)
        }
        // After the type roles, since a link takes the type of the text around it.
        var followed by remember { mutableStateOf("Nothing followed yet.") }
        Samples(gap = Space.s4) {
            Link("Go to the buttons", onClick = { followed = "Followed the link." })
            Link("example.com", href = "https://example.com", external = true)
            Link("Not available yet", onClick = {}, enabled = false)
        }
        // A link cannot sit inside a run of Compose text, so the sentence is laid out as a row of
        // its pieces, which wraps between them and not inside them.
        FlowRow(itemVerticalAlignment = Alignment.CenterVertically) {
            Text("By signing up you agree to the ")
            Link("terms of service", onClick = { followed = "Opened the terms." })
            Text(" and the ")
            Link("privacy policy", href = "https://example.com/privacy", external = true)
            Text(".")
        }
        Text(followed, style = Typography.detail, tone = TextTone.Secondary)
    }
}

@Composable
private fun SizesSection(colors: Colors) {
    Section("Space, radius, size") {
        Samples {
            for ((name, length) in spaces()) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.size(length).background(colors.accentDefault))
                    Text(name, style = Typography.footnote, tone = TextTone.Secondary)
                }
            }
        }
        Samples {
            for ((name, radius) in radii()) {
                Box(
                    Modifier.size(48.dp).border(Border.widthThin, colors.borderStrong, RoundedCornerShape(radius)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(name, style = Typography.footnote, tone = TextTone.Secondary)
                }
            }
        }
        val used = LocalInput.current.name.lowercase()
        val theme = LocalTheme.current
        Text(
            "Body ${Typography.body.fontSize.value.toInt()}/${Typography.body.lineHeight.value.toInt()}. " +
                "Control heights: touch ${heights(theme.touch)}, pointer ${heights(theme.pointer)}. " +
                "This screen uses the $used sizes.",
            style = Typography.detail,
            tone = TextTone.Secondary,
        )
    }
}

private fun heights(sizes: Sizes): String =
    listOf(sizes.controlSm, sizes.controlMd, sizes.controlLg).joinToString("/") { it.value.toInt().toString() }

@Composable
private fun IconsSection() {
    Section("Icons") {
        Samples(gap = Space.s4) {
            for (name in IconName.entries) Icon(name, label = name.name)
        }
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(Space.s3),
            itemVerticalAlignment = Alignment.Bottom,
        ) {
            for (size in IconSize.entries) Icon(IconName.House, size = size, label = "House, ${size.name}")
        }
        Samples(gap = Space.s3) {
            // Icons made of closed shapes, which is what `filled` is for.
            for (name in FillableIcons) {
                Row(horizontalArrangement = Arrangement.spacedBy(Space.s1)) {
                    Icon(name)
                    Icon(name, filled = true, label = "${name.name}, filled")
                }
            }
        }
    }
}

private val FillableIcons =
    listOf(IconName.Heart, IconName.Star, IconName.Bookmark, IconName.ThumbsUp, IconName.Bell)

@Composable
private fun ButtonsSection() {
    Section("Buttons") {
        for (variant in ButtonVariant.entries) {
            Samples {
                for (size in ControlSize.entries) {
                    Button("Save", onClick = {}, variant = variant, size = size)
                }
                Button("Off", onClick = {}, variant = variant, enabled = false)
                Button("Saving", onClick = {}, variant = variant, loading = true)
            }
        }
        Button("Full width", onClick = {}, variant = ButtonVariant.Primary, fullWidth = true)

        Samples {
            Button("Add", onClick = {}, variant = ButtonVariant.Primary, iconStart = IconName.Plus)
            Button("Next", onClick = {}, iconEnd = IconName.ArrowRight)
            Button("Share", onClick = {}, variant = ButtonVariant.Ghost, size = ControlSize.Sm, iconStart = IconName.Share2)
            Button("Download", onClick = {}, size = ControlSize.Lg, iconStart = IconName.Download)
            // The spinner stands where the icon was, so this one is as wide as when it is idle.
            Button("Download", onClick = {}, size = ControlSize.Lg, iconStart = IconName.Download, loading = true)
        }

        var liked by remember { mutableStateOf(true) }
        var saved by remember { mutableStateOf(true) }
        // Each toggle next to one that is off, for the difference.
        Samples {
            Button("Like", { liked = !liked }, iconStart = IconName.Heart, selected = liked)
            Button("Like", onClick = {}, iconStart = IconName.Heart, selected = false)
            Button("Saved", { saved = !saved }, variant = ButtonVariant.Ghost, iconStart = IconName.Bookmark, selected = saved)
            Button("Save", onClick = {}, variant = ButtonVariant.Ghost, iconStart = IconName.Bookmark, selected = false)
        }
        Samples {
            // A primary button reports the state and keeps its look; a disabled one looks disabled.
            Button("Following", onClick = {}, variant = ButtonVariant.Primary, iconStart = IconName.UserCheck, selected = true)
            Button("Like", onClick = {}, enabled = false, iconStart = IconName.Heart, selected = true)
        }

        // The same variants and sizes, holding only an icon.
        for (variant in ButtonVariant.entries) {
            Samples {
                for (size in ControlSize.entries) {
                    IconButton(IconName.Pencil, "Edit, ${size.name.lowercase()}", onClick = {}, variant = variant, size = size)
                }
                IconButton(IconName.Pencil, "Edit, disabled", onClick = {}, variant = variant, enabled = false)
                IconButton(IconName.Pencil, "Saving", onClick = {}, variant = variant, loading = true)
            }
        }
        var muted by remember { mutableStateOf(true) }
        var starred by remember { mutableStateOf(true) }
        // Each toggle next to one that is off, as above.
        Samples {
            // Icons of closed shapes, which a selected icon button fills.
            IconButton(IconName.Bell, "Mute notifications", { muted = !muted }, selected = muted)
            IconButton(IconName.Bell, "Mute notifications", onClick = {}, selected = false)
            IconButton(IconName.Star, "Star", { starred = !starred }, variant = ButtonVariant.Secondary, selected = starred)
            IconButton(IconName.Star, "Star", onClick = {}, variant = ButtonVariant.Secondary, selected = false)
            IconButton(IconName.Bookmark, "Saved", onClick = {}, enabled = false, selected = true)
        }
    }
}

@Composable
private fun TextFieldsSection() {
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

@Composable
private fun SelectionSection() {
    Section("Selection") {
        var notify by remember { mutableStateOf(true) }
        var quiet by remember { mutableStateOf(false) }
        // Wider apart than other samples: each one ends in a label, and the next must not read
        // as part of it.
        Samples(gap = Space.s6) {
            Switch(notify, { notify = it }, label = "Notifications")
            Switch(quiet, { quiet = it }, label = "Quiet hours")
        }
        Samples(gap = Space.s6) {
            Switch(true, {}, label = "On, disabled", enabled = false)
            Switch(false, {}, label = "Off, disabled", enabled = false)
        }

        var remember by remember { mutableStateOf(true) }
        var updates by remember { mutableStateOf(false) }
        Samples(gap = Space.s6) {
            Checkbox(remember, { remember = it }, label = "Remember me")
            Checkbox(updates, { updates = it }, label = "Send me updates")
            Checkbox(false, {}, label = "Some selected", indeterminate = true)
        }
        Samples(gap = Space.s6) {
            Checkbox(true, {}, label = "On, disabled", enabled = false)
            Checkbox(false, {}, label = "Off, disabled", enabled = false)
        }

        var delivery by remember { mutableStateOf<String?>("standard") }
        RadioGroup(
            label = "Delivery",
            options = listOf(
                RadioOption("standard", "Standard", description = "3 to 5 days, free"),
                RadioOption("express", "Express", description = "The next day, 5,000 won"),
                RadioOption("pickup", "Pick up at the store"),
            ),
            value = delivery,
            onValueChange = { delivery = it },
        )
        // Nothing is chosen yet, which is what the error is about: choosing clears it.
        var billing by remember { mutableStateOf<String?>(null) }
        RadioGroup(
            label = "Billing",
            options = listOf(RadioOption("monthly", "Monthly"), RadioOption("yearly", "Yearly")),
            value = billing,
            onValueChange = { billing = it },
            error = if (billing == null) "Choose how often to be billed." else null,
        )
        RadioGroup(
            label = "Region",
            options = listOf(
                RadioOption("kr", "Korea", description = "Set by your organization"),
                RadioOption("jp", "Japan"),
            ),
            value = "kr",
            onValueChange = {},
            enabled = false,
        )

        val periods = listOf("day" to "Day", "week" to "Week", "month" to "Month")
        var period by remember { mutableStateOf("week") }
        SegmentedControl(periods, period, { period = it })
        SegmentedControl(periods, period, { period = it }, fullWidth = true)
    }
}

private val Countries = listOf(
    SelectOption("kr", "Korea"),
    SelectOption("jp", "Japan"),
    SelectOption("tw", "Taiwan"),
    SelectOption("sg", "Singapore"),
    SelectOption("us", "United States"),
)

// With a second line, which the list shows under each label.
private val Languages = listOf(
    SelectOption("ko", "한국어", description = "Korean"),
    SelectOption("en", "English"),
    SelectOption("ja", "日本語", description = "Japanese"),
    SelectOption("zh", "中文", description = "Chinese, simplified"),
)

/**
 * @param selectOpen Starts with the list of the select that has a value open.
 * @param datePickerOpen Starts with the calendar of the first date picker open.
 * @param dateRangeOpen Starts with the calendar of the first date range picker open.
 */
@Composable
private fun ControlsSection(selectOpen: Boolean, datePickerOpen: Boolean, dateRangeOpen: Boolean) {
    Section("Controls") {
        // Empty, chosen, with an error, and disabled.
        var country by remember { mutableStateOf<String?>(null) }
        Select(
            label = "Country",
            options = Countries,
            value = country,
            onValueChange = { country = it },
            placeholder = "Choose a country",
            description = "Where the order is sent.",
        )
        var language by remember { mutableStateOf<String?>("ko") }
        Select(
            label = "Language",
            options = Languages,
            value = language,
            onValueChange = { language = it },
            modifier = Modifier,
            placeholder = null,
            description = null,
            error = null,
            enabled = true,
            initiallyOpen = selectOpen,
        )
        var zone by remember { mutableStateOf<String?>(null) }
        Select(
            label = "Time zone",
            options = listOf(SelectOption("seoul", "Seoul"), SelectOption("tokyo", "Tokyo")),
            value = zone,
            onValueChange = { zone = it },
            placeholder = "Choose a time zone",
            error = if (zone == null) "Choose a time zone to see the right times." else null,
        )
        var reminderDays by remember { mutableStateOf(setOf("mon", "thu")) }
        Select(
            label = "Reminder days",
            options = Weekdays,
            values = reminderDays,
            onValuesChange = { reminderDays = it },
            placeholder = "Choose days",
            description = "Choose as many as you like.",
        )
        var city by remember { mutableStateOf<String?>("lisbon") }
        Combobox(
            label = "City",
            options = Cities,
            value = city,
            onValueChange = { city = it },
            placeholder = "Search cities",
            description = "Type a few letters to find it.",
        )
        Select(
            label = "Currency",
            options = listOf(SelectOption("krw", "Korean won")),
            value = "krw",
            onValueChange = {},
            enabled = false,
        )

        // With a range, empty with an error, and disabled. Fixed days in March 2026, so the
        // images of the open calendar do not change with the day they are drawn on.
        var due by remember { mutableStateOf<LocalDate?>(LocalDate(2026, 3, 10)) }
        DatePicker(
            label = "Due date",
            value = due,
            onValueChange = { due = it },
            modifier = Modifier,
            min = LocalDate(2026, 3, 5),
            max = LocalDate(2026, 4, 20),
            placeholder = null,
            description = "Within the current sprint.",
            error = null,
            enabled = true,
            previousLabel = "Previous month",
            nextLabel = "Next month",
            initiallyOpen = datePickerOpen,
        )
        var start by remember { mutableStateOf<LocalDate?>(null) }
        DatePicker(
            label = "Start date",
            value = start,
            onValueChange = { start = it },
            placeholder = "Choose a day",
            error = if (start == null) "Choose when the project starts." else null,
        )
        DatePicker(label = "Locked", value = LocalDate(2026, 3, 10), onValueChange = {}, enabled = false)

        // A stay of two nights at least inside March and April, a leave with no bounds and no
        // minimum, where the same day twice is a range of one day, and a locked range.
        var stay by remember { mutableStateOf<DateRange?>(DateRange(LocalDate(2026, 3, 10), LocalDate(2026, 3, 14))) }
        DateRangePicker(
            label = "Stay",
            value = stay,
            onValueChange = { stay = it },
            modifier = Modifier,
            min = LocalDate(2026, 3, 5),
            max = LocalDate(2026, 4, 20),
            minLength = 2,
            maxLength = 14,
            placeholder = null,
            description = "Two nights at least.",
            error = null,
            enabled = true,
            startLabel = "Check-in",
            endLabel = "Check-out",
            previousLabel = "Previous month",
            nextLabel = "Next month",
            doneLabel = "Done",
            initiallyOpen = dateRangeOpen,
        )
        var leave by remember { mutableStateOf<DateRange?>(null) }
        DateRangePicker(
            label = "Leave",
            value = leave,
            onValueChange = { leave = it },
            placeholder = "Choose the days",
            error = if (leave == null) "Choose the days of your leave." else null,
        )
        DateRangePicker(
            label = "Locked range",
            value = DateRange(LocalDate(2026, 3, 10), LocalDate(2026, 3, 14)),
            onValueChange = {},
            enabled = false,
        )

        // The times of the working day, half an hour apart; any quarter of an hour, empty with
        // an error; and a locked one.
        var reminderTime by remember { mutableStateOf<String?>("09:30") }
        TimePicker(
            label = "Reminder time",
            value = reminderTime,
            onValueChange = { reminderTime = it },
            min = "08:00",
            max = "20:00",
            description = "Every half hour, through the working day.",
        )
        var meetingTime by remember { mutableStateOf<String?>(null) }
        TimePicker(
            label = "Meeting time",
            value = meetingTime,
            onValueChange = { meetingTime = it },
            step = 15,
            placeholder = "Choose a time",
            error = if (meetingTime == null) "Choose when the meeting starts." else null,
        )
        TimePicker(label = "Locked time", value = "09:00", onValueChange = {}, enabled = false)

        var volume by remember { mutableStateOf(40f) }
        Slider(label = "Volume", value = volume, onValueChange = { volume = it }, showValue = true)
        var opacity by remember { mutableStateOf(0.75f) }
        Slider(
            label = "Opacity",
            value = opacity,
            onValueChange = { opacity = it },
            min = 0f,
            max = 1f,
            step = 0.05f,
            showValue = true,
        )
        Slider(label = "Brightness", value = 70f, onValueChange = {}, enabled = false)
    }
}

// More than fit across a desktop window, so the bar scrolls there as well as on a phone.
private val FileKinds = listOf(
    Triple("docs", "Documents", IconName.FileText),
    Triple("sheets", "Spreadsheets", IconName.ChartColumn),
    Triple("images", "Images", IconName.Image),
    Triple("video", "Videos", IconName.Video),
    Triple("audio", "Audio", IconName.Music),
    Triple("links", "Links", IconName.Link),
    Triple("shared", "Shared with me", IconName.Users),
    Triple("starred", "Starred", IconName.Star),
    Triple("archived", "Archived", null),
    Triple("trash", "In the trash", null),
)

@Composable
private fun ChipsSection() {
    Section("Chips") {
        Samples {
            Chip("Unselected", onClick = {})
            Chip("Selected", onClick = {}, selected = true)
            Chip("With icon", onClick = {}, iconStart = IconName.Flag)
            Chip("Selected", onClick = {}, selected = true, iconStart = IconName.Flag)
            Chip("Off", onClick = {}, enabled = false)
            Chip("Off", onClick = {}, selected = true, enabled = false)
        }
        // Press them: the bar holds no state, the screen does.
        var kinds by remember { mutableStateOf(setOf("docs", "images")) }
        ChipBar(label = "Kind of file") {
            for ((key, label, icon) in FileKinds) {
                val on = key in kinds
                Chip(label, onClick = { kinds = if (on) kinds - key else kinds + key }, selected = on, iconStart = icon)
            }
        }
    }
}

private val Pages = listOf(
    TabsItem("overview", "Overview", IconName.LayoutGrid),
    TabsItem("activity", "Activity", IconName.History),
    TabsItem("members", "Members", IconName.Users),
    TabsItem("files", "Files", IconName.FileText),
    TabsItem("settings", "Settings", IconName.Settings),
)

@Composable
private fun TabsSection() {
    Section("Tabs") {
        var page by remember { mutableStateOf("overview") }
        Tabs(Pages.map { TabsItem(it.value, it.label) }, page, { page = it }, label = "Project pages")
        // With icons the row is wider than a phone, and scrolls.
        Tabs(Pages, page, { page = it }, label = "Project pages")
        Tabs(Pages.take(3).map { TabsItem(it.value, it.label) }, page, { page = it }, label = "Project pages", fullWidth = true)
    }
}

@Composable
private fun BadgesSection(colors: Colors) {
    Section("Badges") {
        Samples {
            // The overlay tone is for pictures: it is shown on blocks below.
            for (tone in BadgeTone.entries - BadgeTone.Overlay) Badge(tone.name.lowercase(), tone = tone)
        }
        Samples {
            Badge("Online", tone = BadgeTone.Success, dot = true)
            Badge("Connecting", tone = BadgeTone.Warning, dot = true)
            Badge("Offline", tone = BadgeTone.Danger, dot = true)
        }
        Samples {
            Badge("New", tone = BadgeTone.Accent, icon = IconName.Sparkles)
            Badge("Verified", tone = BadgeTone.Success, icon = IconName.Check)
            Badge("Live", tone = BadgeTone.Danger, dot = true, icon = IconName.Radio)
            Badge("Draft", icon = IconName.Pencil)
        }
        Samples {
            // One of the two is dark and the other light in either mode, as pictures are.
            for (block in listOf(colors.backgroundInverse, colors.backgroundSurface)) {
                val shape = RoundedCornerShape(Radius.md)
                Box(
                    modifier = Modifier
                        .size(width = 144.dp, height = 81.dp)
                        .background(block, shape)
                        .border(Border.widthThin, colors.borderDefault, shape)
                        .padding(Space.s2),
                    contentAlignment = Alignment.BottomEnd,
                ) {
                    Badge("12:04", tone = BadgeTone.Overlay, icon = IconName.Play)
                }
            }
        }
        // Wider apart than other samples: the badges hang over the corner of what they count.
        Samples(gap = Space.s6) {
            CountBadge(3)
            CountBadge(120)
            CountBadge(3, label = "3 unread notifications") { Icon(IconName.Bell, size = IconSize.Lg) }
            CountBadge(120, label = "More than 99 unread messages") { Icon(IconName.Mail, size = IconSize.Lg) }
            CountBadge(7, label = "7 messages from Kim Minjun") { Avatar("Kim Minjun", size = AvatarSize.Lg) }
            CountBadge(2, label = "2 items in the cart") {
                Button("Cart", onClick = {}, iconStart = IconName.ShoppingCart)
            }
            // Nothing to count, so no badge.
            CountBadge(0) { Icon(IconName.Bell, size = IconSize.Lg) }
        }
    }
}

@Composable
private fun BannersSection() {
    Section("Banners") {
        for (tone in BannerTone.entries) {
            Banner("Your changes are saved on this device.", tone = tone, title = tone.name.lowercase())
        }

        var dismissed by remember { mutableStateOf(false) }
        if (dismissed) {
            Button("Show the banner again", onClick = { dismissed = false })
        } else {
            Banner(
                message = "Restart the app to finish installing it.",
                title = "A new version is ready",
                action = BannerAction("Restart now") {},
                onDismiss = { dismissed = true },
            )
        }
        Banner(
            message = "The report could not be sent. Check the connection and try again.",
            tone = BannerTone.Danger,
            action = BannerAction("Try again") {},
        )
        Banner("Your changes are saved.", tone = BannerTone.Success, onDismiss = {}, dismissLabel = "Close")
    }
}

@Composable
private fun CardSection(colors: Colors) {
    Section("Card") {
        Card(
            title = "Weekly report",
            description = "Updated a few minutes ago.",
            actions = { Badge("Online", tone = BadgeTone.Success, dot = true) },
        ) {
            Text("A card groups related content.", tone = TextTone.Secondary)
            Divider()
            Samples {
                Avatar("Kim Minjun", size = AvatarSize.Sm)
                Avatar("Kim Minjun")
                Avatar("Kim Minjun", size = AvatarSize.Lg)
                Avatar("Kim Minjun", size = AvatarSize.Xl)
                Avatar("다람쥐")
            }
            Samples {
                for (size in AvatarSize.entries) Avatar("Kim Minjun", size = size, src = SamplePicture)
                // The picture cannot be loaded, so the initials stay.
                Avatar("Lee Seoyeon", size = AvatarSize.Xl, src = BrokenPicture)
            }
            Samples(gap = Space.s6) {
                AvatarStack(SamplePeople.take(3))
                AvatarStack(SamplePeople)
                AvatarStack(SamplePeople, max = 2, size = AvatarSize.Sm, label = "7 members")
                AvatarStack(SamplePeople, max = 3, size = AvatarSize.Lg)
                AvatarStack(SamplePeople, max = 2, size = AvatarSize.Xl)
            }
            ProgressBar(0.6f, label = "Report progress")
            Samples {
                Spinner(size = SpinnerSize.Sm)
                Spinner(label = "Loading")
            }
        }

        Card(
            title = "Hallasan at dawn",
            description = "24 photos from the trip.",
            media = {
                // Stands for a picture, which the preview does not download.
                Box(
                    modifier = Modifier.fillMaxWidth().height(144.dp).background(colors.accentSubtle).padding(Space.s3),
                    contentAlignment = Alignment.BottomEnd,
                ) {
                    Icon(IconName.Image, Modifier.align(Alignment.Center), size = IconSize.Xl, color = colors.accentDefault)
                    Badge("24", tone = BadgeTone.Overlay, icon = IconName.Image)
                }
            },
        ) {
            Text("Media runs from edge to edge, above the padding.", tone = TextTone.Secondary)
        }

        // Pressable cards as a choice of one: the whole card is the button.
        var plan by remember { mutableStateOf("team") }
        Card(
            title = "Personal",
            description = "For one person. Pressing the card chooses it.",
            onClick = { plan = "personal" },
            selected = plan == "personal",
        )
        Card(
            title = "Team",
            description = "For up to ten people.",
            onClick = { plan = "team" },
            selected = plan == "team",
        )
        Card(title = "Selected", description = "A card that is not pressable can be selected too.", selected = true)
    }
}

/** A file of the files table: the text of its cells, beside the values its rows are sorted by. */
private class SampleFile(
    val id: String,
    val name: String,
    val owner: String,
    val bytes: Long,
    val size: String,
    val day: String,
    val modified: String,
)

// The same as the web preview's.
private val SampleFiles = listOf(
    SampleFile("brief", "Project brief.pdf", "Ada Lovelace", 2_400_000, "2.4 MB", "2026-03-10", "Mar 10, 2026"),
    SampleFile("budget", "Budget 2026.xlsx", "Grace Hopper", 860_000, "860 KB", "2026-03-12", "Mar 12, 2026"),
    SampleFile("logo", "Logo.svg", "Ada Lovelace", 48_000, "48 KB", "2026-02-27", "Feb 27, 2026"),
    SampleFile("notes", "Meeting notes.md", "Alan Turing", 12_000, "12 KB", "2026-03-14", "Mar 14, 2026"),
)

private fun fileColumns(sortable: Boolean) = listOf(
    TableColumn("name", "Name", sortable = sortable),
    TableColumn("owner", "Owner"),
    TableColumn("size", "Size", end = true, sortable = sortable),
    TableColumn("modified", "Modified", sortable = sortable),
)

/** The files in the order the sort asks for, which the app keeps: the table does not sort. */
private fun fileRows(sort: TableSort): List<TableRow> {
    val sorted = when (sort.column) {
        "size" -> SampleFiles.sortedBy { it.bytes }
        "modified" -> SampleFiles.sortedBy { it.day }
        else -> SampleFiles.sortedBy { it.name }
    }
    return (if (sort.direction == SortDirection.Descending) sorted.reversed() else sorted)
        .map { TableRow(it.id, listOf(it.name, it.owner, it.size, it.modified)) }
}

@Composable
private fun ListSection() {
    Section("List") {
        var fileSort by remember { mutableStateOf(TableSort("modified", SortDirection.Descending)) }
        Table(
            label = "Files",
            columns = fileColumns(sortable = true),
            rows = fileRows(fileSort),
            sort = fileSort,
            onSortChange = { fileSort = it },
        )
        Table(
            label = "Shared files",
            columns = fileColumns(sortable = false),
            rows = emptyList(),
            empty = "Nothing has been shared with you yet.",
        )
        var notify by remember { mutableStateOf(true) }
        // Flush, so the rows and the dividers run from edge to edge of the card.
        Card(flush = true) {
            ListRow(
                title = "Notifications",
                description = "Sign-in codes and weekly reports.",
                trailing = { Switch(notify, { notify = it }) },
            )
            Divider()
            ListRow(
                title = "Kim Minjun",
                description = "name@example.com",
                leading = { Avatar("Kim Minjun") },
                chevron = true,
                onClick = {},
            )
            Divider()
            ListRow(
                title = "Version",
                trailing = { Text("1.0.0", tone = TextTone.Secondary) },
            )
        }

        var folder by remember { mutableStateOf("inbox") }
        Card(flush = true) {
            ListRow(
                title = "Inbox",
                description = "3 unread",
                leading = { Icon(IconName.Mail) },
                trailing = { CountBadge(3, label = "3 unread messages") },
                onClick = { folder = "inbox" },
                selected = folder == "inbox",
            )
            Divider()
            ListRow(
                title = "Drafts",
                description = "Nothing waiting",
                leading = { Icon(IconName.FileText) },
                onClick = { folder = "drafts" },
                selected = folder == "drafts",
            )
        }

        // Compact rows, as in a sidebar or a menu.
        val pages = listOf(
            Triple("overview", "Overview", IconName.LayoutGrid),
            Triple("reports", "Reports", IconName.ChartColumn),
            Triple("members", "Members", IconName.Users),
        )
        var page by remember { mutableStateOf("reports") }
        Card(flush = true) {
            for ((key, title, icon) in pages) {
                ListRow(
                    title = title,
                    leading = { Icon(icon, size = IconSize.Sm) },
                    onClick = { page = key },
                    selected = page == key,
                    compact = true,
                )
            }
            Divider()
            ListRow(
                title = "Settings",
                description = "Notifications and sign-in",
                leading = { Icon(IconName.Settings, size = IconSize.Sm) },
                chevron = true,
                onClick = {},
                compact = true,
            )
        }
    }
}

@Composable
private fun MediaSection() {
    Section("Media") {
        SectionHeader(
            title = "Continue watching",
            description = "Pick up where you left off.",
            action = SectionHeaderAction("See all") {},
        )
        // Every ratio at the same width, so the heights show the shapes.
        Samples(gap = Space.s3) {
            for (ratio in ThumbnailRatio.entries) {
                Thumbnail(SamplePicture, "A portrait at sunset", Modifier.width(120.dp), ratio = ratio)
            }
        }
        // The picture cannot be loaded, there is none, a badge, a bar, and both.
        Samples(gap = Space.s3) {
            val wide = Modifier.width(160.dp)
            Thumbnail(BrokenPicture, "Hallasan at dawn", wide)
            Thumbnail(null, "", wide)
            Thumbnail(SamplePicture, "A portrait at sunset", wide, badge = "12:04")
            Thumbnail(SamplePicture, "A portrait at sunset", wide, progress = 0.4f)
            Thumbnail(SamplePicture, "A portrait at sunset", wide, badge = "1:02:45", progress = 0.75f)
        }

        BoxWithConstraints {
            // Two across where there is room, as in a feed, their tops in line.
            val across = if (maxWidth >= 640.dp) 2 else 1
            val width = (maxWidth - Space.s4 * (across - 1)) / across
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Space.s4),
                verticalArrangement = Arrangement.spacedBy(Space.s4),
            ) {
                MediaCard(
                    title = "Designing tokens that last: a talk from the Seoul design meetup",
                    modifier = Modifier.width(width),
                    src = SamplePicture,
                    alt = "A portrait at sunset",
                    badge = "24:10",
                    progress = 0.35f,
                    meta = listOf("Kim Minjun", "12K views · 3 days ago"),
                    leading = { Avatar("Kim Minjun", src = SamplePicture) },
                    action = { VideoMenu() },
                    onClick = {},
                )
                MediaCard(
                    title = "Hallasan at dawn",
                    modifier = Modifier.width(width),
                    src = BrokenPicture,
                    alt = "Hallasan at dawn",
                    badge = "8:31",
                    meta = listOf("Lee Seoyeon", "2 weeks ago"),
                    leading = { Avatar("Lee Seoyeon") },
                    action = { VideoMenu() },
                    onClick = {},
                )
            }
        }
        // As wide as a list beside a video would be, rather than the whole window.
        val listWidth = Modifier.widthIn(max = 560.dp)
        MediaCard(
            title = "A short guide to color contrast, and why 4.5 to 1 is the number",
            modifier = listWidth,
            layout = MediaCardLayout.Horizontal,
            src = SamplePicture,
            alt = "A portrait at sunset",
            badge = "6:12",
            meta = listOf("Park Jihoon", "3.4K views"),
            action = { VideoMenu() },
            onClick = {},
        )
        MediaCard(
            title = "Not pressable: the card has no fill and no padding of its own",
            modifier = listWidth,
            layout = MediaCardLayout.Horizontal,
            src = SamplePicture,
            alt = "A portrait at sunset",
            ratio = ThumbnailRatio.Ratio1x1,
            meta = listOf("Choi Yuna"),
        )

        // On its own, not over a group of content.
        SectionHeader(
            title = "Recommended for you",
            description = "Based on what you watched this week.",
            icon = IconName.Sparkles,
            level = 3,
        )
    }
}

/** The menu a media card's action opens. */
@Composable
private fun VideoMenu() {
    Menu(
        label = "Video",
        items = listOf(
            MenuItem.Action("Save to a list", onSelect = {}, icon = IconName.ListPlus),
            MenuItem.Action("Share", onSelect = {}, icon = IconName.Share2),
            MenuItem.Separator,
            MenuItem.Action("Not interested", onSelect = {}, icon = IconName.Ban),
        ),
        align = MenuAlign.End,
    ) { open ->
        IconButton(IconName.EllipsisVertical, "More actions", onClick = open, size = ControlSize.Sm)
    }
}

// Plain text in a body takes the body's look; the second body holds a control as well.
private val Questions = listOf(
    AccordionItem("tokens", "Where do the colors come from?") {
        Text("From the design tokens. Every component reads them, so a change to a token changes every client at once.")
    },
    AccordionItem("themes", "Can I change the accent color?", description = "Themes and ramps") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            Text("Make a theme with a new hue. Its ramps are generated, and the contrast of every pairing is checked on build.")
            Button("Make a theme", onClick = {}, size = ControlSize.Sm, iconStart = IconName.Palette)
        }
    },
    AccordionItem("fonts", "Why does the text look different on each platform?") {
        Text("The font files are not bundled, so each platform draws text in its own default font.")
    },
)

@Composable
private fun AccordionSection() {
    Section("Accordion") {
        // One open at a time.
        var single by remember { mutableStateOf(setOf("tokens")) }
        Accordion(Questions, single, { single = it })
        // Several open at once.
        var several by remember { mutableStateOf(setOf("tokens", "themes")) }
        Accordion(Questions, several, { several = it }, multiple = true)
    }
}

@Composable
private fun EmptyStateSection() {
    Section("Empty state") {
        Card {
            EmptyState(
                icon = IconName.Search,
                title = "No results for “tokens”",
                description = "Check the spelling, or search all files instead of this folder.",
                action = { Button("Search all files", onClick = {}) },
            )
        }
        EmptyState(
            icon = IconName.BellOff,
            title = "No notifications",
            description = "When someone mentions you, it shows up here.",
        )
    }
}

@Composable
private fun NavigationSection(colors: Colors, sheetOpen: Boolean) {
    Section("Navigation") {
        // Each bar is drawn in a frame that stands for the screen's edges. The frame does not
        // clip, so the tab bar's shadow is whole.
        val framed = Modifier.border(Border.widthThin, colors.borderDefault, RoundedCornerShape(Radius.lg))
        Box(framed) {
            TopBar(
                title = "Settings",
                onBack = {},
                trailing = { Button("Edit", onClick = {}, variant = ButtonVariant.Ghost, size = ControlSize.Sm) },
            )
        }

        var tab by remember { mutableStateOf("home") }
        Box(framed) {
            TabBar(
                items = listOf(
                    TabItem("home", "Home") { Icon(IconName.House, size = IconSize.Lg) },
                    TabItem("search", "Search") { Icon(IconName.Search, size = IconSize.Lg) },
                    TabItem("profile", "Profile") { Icon(IconName.User, size = IconSize.Lg) },
                ),
                selected = tab,
                onSelect = { tab = it },
                // The margins an app gives the bar: at the sides and below it. The one above
                // stands in for the content it floats over.
                modifier = Modifier.padding(Space.s4),
            )
        }

        Breadcrumb(
            listOf(
                BreadcrumbItem("Home", onClick = {}),
                BreadcrumbItem("Projects", onClick = {}),
                BreadcrumbItem("Website redesign"),
            ),
        )
        // Narrower than the trail, so it wraps between places.
        Breadcrumb(
            listOf(
                BreadcrumbItem("Home", onClick = {}),
                BreadcrumbItem("Settings", onClick = {}),
                BreadcrumbItem("Notifications", onClick = {}),
                BreadcrumbItem("Email and messages"),
            ),
            Modifier.widthIn(max = 224.dp),
        )
        var results by remember { mutableStateOf(4) }
        Pagination(count = 12, value = results, onValueChange = { results = it })
        Pagination(count = 12, value = 11, onValueChange = {})
        Pagination(count = 3, value = 1, onValueChange = {})

        var open by remember { mutableStateOf(sheetOpen) }
        Button("Open the sheet", onClick = { open = true })
        BottomSheet(open = open, onDismiss = { open = false }, title = "Share the report") {
            Text("Anyone with the link can read it.", tone = TextTone.Secondary)
            Button("Copy the link", onClick = { open = false }, variant = ButtonVariant.Primary, fullWidth = true)
            Button("Cancel", onClick = { open = false }, variant = ButtonVariant.Ghost, fullWidth = true)
        }
    }
}

/** @param open Starts with the first menu open. */
@Composable
private fun MenuSection(open: Boolean, popoverOpen: Boolean) {
    Section("Menu") {
        var pinned by remember { mutableStateOf(true) }
        var sort by remember { mutableStateOf("name") }
        // A popup with a pointer, a sheet of rows on touch.
        Samples {
            Menu(
                label = "Report",
                items = listOf(
                    MenuItem.Action("Rename", onSelect = {}, icon = IconName.Pencil),
                    MenuItem.Action("Duplicate", onSelect = {}, icon = IconName.Copy),
                    MenuItem.Action("Pinned", onSelect = { pinned = !pinned }, icon = IconName.Pin, selected = pinned),
                    MenuItem.Separator,
                    MenuItem.Action("Share", onSelect = {}, icon = IconName.Share2, enabled = false),
                    MenuItem.Action("Delete", onSelect = {}, icon = IconName.Trash, danger = true),
                ),
                modifier = Modifier,
                align = MenuAlign.Start,
                initiallyOpen = open,
            ) { openMenu ->
                Button("Actions", onClick = openMenu, iconEnd = IconName.ChevronDown)
            }
            Menu(
                label = "Sort by",
                items = listOf("name" to "Name", "date" to "Date", "size" to "Size").map { (key, label) ->
                    MenuItem.Action(label, onSelect = { sort = key }, selected = sort == key)
                },
                align = MenuAlign.End,
            ) { openMenu ->
                IconButton(IconName.Ellipsis, "Sort by", onClick = openMenu)
            }
        }
        // A surface beside its trigger with a pointer, a sheet on touch.
        Samples {
            var sharing by remember { mutableStateOf(popoverOpen) }
            var explaining by remember { mutableStateOf(false) }
            Popover(
                title = "Share the report",
                open = sharing,
                onOpenChange = { sharing = it },
                trigger = { openPopover -> Button("Share", onClick = openPopover, iconStart = IconName.Share2) },
            ) {
                Text(
                    "Everyone with the link can read the report. No one can change it.",
                    style = Typography.detail,
                    tone = TextTone.Secondary,
                )
                Button("Copy the link", onClick = { sharing = false }, variant = ButtonVariant.Primary)
            }
            Popover(
                title = "Due dates",
                open = explaining,
                onOpenChange = { explaining = it },
                placement = PopoverPlacement.Top,
                trigger = { openPopover ->
                    IconButton(IconName.Info, "About due dates", onClick = openPopover, variant = ButtonVariant.Secondary)
                },
            ) {
                Text("A report is due at the end of the Friday it is for.", style = Typography.detail, tone = TextTone.Secondary)
            }
        }
    }
}

/** @param open Starts with the dialog open. */
@Composable
private fun DialogSection(open: Boolean) {
    Section("Dialog") {
        var shown by remember { mutableStateOf(open) }
        Samples {
            Button("Delete the report", onClick = { shown = true }, variant = ButtonVariant.Danger)
        }
        Dialog(
            open = shown,
            onClose = { shown = false },
            title = "Delete the report?",
            description = "The report and its comments are removed for everyone. This cannot be undone.",
            actions = {
                Button("Cancel", onClick = { shown = false })
                Button("Delete", onClick = { shown = false }, variant = ButtonVariant.Danger)
            },
        )
    }
}

/** @param open Starts with the toast open, and keeps it until it is drawn. */
@Composable
private fun ToastSection(open: Boolean) {
    Section("Toast") {
        var shown by remember { mutableStateOf(open) }
        Samples {
            Button("Archive the report", onClick = { shown = true })
        }
        Toast(
            open = shown,
            onClose = { shown = false },
            message = "The report was archived.",
            action = ToastAction("Undo") {},
            duration = if (open) 0 else Motion.durationToast,
        )
        var queued by remember { mutableStateOf(emptyList<QueuedToast>()) }
        var archived by remember { mutableStateOf(0) }
        Samples {
            Button(
                "Archive three reports",
                variant = ButtonVariant.Secondary,
                onClick = {
                    queued = Reports.foldIndexed(queued) { index, next, report ->
                        queueToast(next, QueuedToast(archived + index, "The $report report is archived."))
                    }
                    archived += Reports.size
                },
            )
            Text(
                if (queued.isEmpty()) "Nothing to show." else "${queued.size} to show, one at a time.",
                style = Typography.detail,
                tone = TextTone.Secondary,
            )
        }
        ToastQueue(toasts = queued, onClose = { id -> queued = queued.filter { it.id != id } })
    }
}

/** The days the select of several chooses reminders on. */
/** The cities the combobox finds by typing; one has an accent that typing can leave out. */
private val Cities = listOf(
    SelectOption("berlin", "Berlin"),
    SelectOption("busan", "Busan"),
    SelectOption("lisbon", "Lisbon"),
    SelectOption("melbourne", "Melbourne"),
    SelectOption("osaka", "Osaka"),
    SelectOption("sao-paulo", "São Paulo"),
    SelectOption("seoul", "Seoul"),
    SelectOption("toronto", "Toronto"),
)

private val Weekdays = listOf(
    SelectOption("mon", "Monday"),
    SelectOption("tue", "Tuesday"),
    SelectOption("wed", "Wednesday"),
    SelectOption("thu", "Thursday"),
    SelectOption("fri", "Friday"),
)

/** The reports the Toast section's queue archives at once, one toast each. */
private val Reports = listOf("weekly", "monthly", "yearly")

@Composable
private fun SkeletonSection() {
    Section("Skeleton") {
        // The card says that it is loading; the shapes are hidden from a screen reader.
        Card(modifier = Modifier.semantics(mergeDescendants = true) { contentDescription = "Loading" }) {
            Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(Space.s3),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Skeleton(shape = SkeletonShape.Circle, height = LocalSizes.current.avatarLg)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                        Skeleton(Modifier.fillMaxWidth(0.6f))
                        Skeleton(Modifier.fillMaxWidth(0.4f))
                    }
                }
                Skeleton(shape = SkeletonShape.Rect, height = Space.s16 * 2)
                Skeleton()
                Skeleton()
                Skeleton(Modifier.fillMaxWidth(0.7f))
            }
        }
    }
}

